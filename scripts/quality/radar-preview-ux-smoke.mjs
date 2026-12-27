// Experimental Preview smoke test. Never relax the deployed branch's isolation.
// Both servers below are local-only, with no credentials or production endpoints.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { mkdir } from "node:fs/promises"
import { setTimeout as delay } from "node:timers/promises"
import { chromium } from "playwright"

const base = "http://127.0.0.1:3131"
const previewPath = "/rewards-preview"
const heading = "REWARDS · UI contract preview"

async function withServer(mode, check) {
  // Only copy OS basics. Do not inherit Vercel, database, RPC or Telegram secrets.
  const env = Object.fromEntries(["PATH", "HOME", "SYSTEMROOT", "TMPDIR", "TEMP", "TMP"]
    .filter(key => process.env[key] !== undefined).map(key => [key, process.env[key]]))
  Object.assign(env, {
    NODE_ENV: "production", VERCEL_ENV: mode, POND0X_OFFLINE_PREVIEW: "1",
    NEXT_TELEMETRY_DISABLED: "1",
  })
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3131"], { stdio: "inherit", env })
  let startupError
  server.on("error", error => { startupError = error })
  try {
    let ready
    for (let attempt = 0; attempt < 60; attempt++) {
      if (startupError) throw startupError
      if (server.exitCode != null || server.signalCode != null) throw new Error("Local Next process exited: " + (server.exitCode ?? server.signalCode))
      try {
        // A redirect or 404 is a real HTTP response, not a dead process.
        ready = await fetch(base + "/", { redirect: "manual", signal: AbortSignal.timeout(1000) })
        await ready.body?.cancel()
        break
      } catch {
        await delay(500)
      }
    }
    if (!ready) throw new Error("Local Next process returned no HTTP response")
    console.log("Local Next " + mode + " responded: HTTP " + ready.status)
    await check()
  } finally {
    if (server.exitCode == null && server.signalCode == null && server.pid) {
      await new Promise(resolve => {
        server.once("close", resolve)
        server.kill()
      })
    }
  }
}

async function read(path) {
  return fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(5000) })
}

async function assertNotExposed(path, { mustRedirect = false } = {}) {
  const response = await read(path)
  if (!mustRedirect && response.status === 404) {
    await response.body?.cancel()
    return
  }
  assert.ok([307, 308].includes(response.status), path + " unexpectedly exposed: HTTP " + response.status)
  const location = new URL(response.headers.get("location") || "", base)
  assert.equal(location.origin, base, path + " redirect origin")
  assert.equal(location.pathname, previewPath, path + " redirect destination")
  assert.equal(location.search, "", path + " redirect query")
  await response.body?.cancel()
}

// Prove the local production-mode instance cannot serve the Preview. This is
// an actual negative control, not a skip of the route guard.
await withServer("production", async () => {
  await assertNotExposed("/", { mustRedirect: true })
  const denied = await read(previewPath)
  const html = await denied.text()
  assert.equal(denied.status, 404, "Experimental Preview must be denied outside preview")
  assert.ok(!html.includes(heading), "Preview UI must not be exposed outside preview")
  console.log("PASS: non-preview route denied")
})

await withServer("preview", async () => {
  // Verify isolation even when preview is enabled. No live API is called.
  await assertNotExposed("/", { mustRedirect: true })
  for (const path of ["/statistics", "/api/radar", "/private", "/sign-in", "/auth/callback", "/data/clear-intelligence.json"]) {
    await assertNotExposed(path)
  }
  const response = await read(previewPath)
  assert.equal(response.status, 200, "Expected the isolated Preview to be available")
  assert.ok((await response.text()).includes(heading))
  console.log("PASS: dashboard, data, live API and authentication paths stay isolated")

  const browser = await chromium.launch({ headless: true })
  try {
    const context = await browser.newContext({ timezoneId: "Asia/Tokyo", serviceWorkers: "block" })
    const errors = [], unexpected = []
    // Explicitly block any attempted external, analytics or live API request.
    await context.route("**/*", async route => {
      const request = route.request(), url = new URL(request.url())
      const permitted = url.origin === base &&
        (url.pathname === "/" || url.pathname === previewPath || url.pathname.startsWith("/_next/static/") || url.pathname === "/favicon.ico") &&
        !["fetch", "xhr", "websocket", "eventsource"].includes(request.resourceType())
      if (permitted) return route.continue()
      unexpected.push(request.method() + " " + url.origin + url.pathname)
      return route.abort()
    })
    const page = await context.newPage()
    page.on("pageerror", error => errors.push(error.message))
    page.on("websocket", socket => unexpected.push("WebSocket " + new URL(socket.url()).origin))
    await mkdir("artifacts/radar-ux", { recursive: true })
    for (const width of [320, 390, 768, 1280, 1812]) {
      await page.setViewportSize({ width, height: 900 })
      const navigation = await page.goto(base + "/", { waitUntil: "load" })
      assert.equal(navigation?.status(), 200)
      assert.equal(new URL(page.url()).pathname, previewPath)
      await page.getByRole("heading", { name: heading, exact: true }).waitFor()
      assert.equal(await page.getByText("SYNTHETIC TEST FIXTURE ONLY", { exact: false }).count(), 1)
      assert.equal(await page.getByRole("heading", { name: "xMiner REWARDS Intelligence", exact: true }).count(), 2)
      assert.equal(await page.getByRole("heading", { name: "Mining · UNAVAILABLE", exact: true }).count(), 1)
      assert.equal(await page.getByRole("heading", { name: "Queue · UNAVAILABLE", exact: true }).count(), 1)
      const historical = page.getByRole("region", { name: "Historical intelligence replay" })
      await historical.waitFor()
      assert.equal(await historical.getByRole("heading", { name: "Reward Pool Intelligence", exact: true }).count(), 1)
      assert.equal(await historical.getByRole("heading", { name: "Revision Tracking & Semantic Bundle Diff", exact: true }).count(), 1)
      assert.equal(await historical.getByRole("heading", { name: "Event Correlation", exact: true }).count(), 1)
      assert.equal(await historical.locator("article").count(), 2, "Both archived revision events must be displayed")
      assert.equal(await historical.getByText("OFFLINE HISTORICAL FIXTURE", { exact: false }).count(), 1)
      const clear = page.getByRole("region", { name: "Historical pondSOL activity" })
      await clear.waitFor()
      assert.equal(await clear.getByRole("heading", { name: "pondSOL / ClearSCAN · Reactivation evidence", exact: true }).count(), 1)
      assert.equal(await clear.locator("article").count(), 2)
      assert.equal(await clear.getByText("Creation transaction: finalized · queue snapshot: pending · payout: not verified", { exact: true }).count(), 2)
      assert.equal(await clear.getByText("HISTORICAL EVIDENCE ONLY", { exact: false }).count(), 1)
      assert.equal(await clear.getByText("Full signature not verified.", { exact: false }).count(), 1)
      const sourceLinks = clear.getByRole("link", { name: "Solana transaction" })
      assert.equal(await sourceLinks.count(), 2)
      for (const link of await sourceLinks.all()) {
        assert.match(await link.getAttribute("href"), /^https:\/\/solscan\.io\/tx\/[1-9A-HJ-NP-Za-km-z]{64,88}$/)
      }
      const graph = page.getByRole("region", {name:"wPOND distribution graph"})
      await graph.waitFor()
      assert.equal(await graph.getByText("OFFLINE ARCHIVED REPORTS",{exact:false}).count(),1)
      const latestGraph=graph.getByRole("article",{name:"Latest archived 24h sample"})
      const baselineGraph=graph.getByRole("article",{name:"Historical baseline · bounded pages"})
      assert.equal(await latestGraph.getByText("0 transfers",{exact:true}).count(),3)
      for(const n of [36,145,455]) assert.equal(await baselineGraph.getByText(n+" transfers",{exact:true}).count(),1)
      assert.equal(await graph.getByText("Not established",{exact:true}).count(),3)
      assert.equal(await graph.getByRole("link",{name:"Pinned collector report"}).count(),2)
      assert.equal(await graph.getByText("Zero reported outflows does not establish inactivity.",{exact:false}).count(),1)
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, "Preview overflow at " + width + "px")
      await page.screenshot({ path: "artifacts/radar-ux/rewards-preview-" + width + ".png", animations: "disabled", fullPage: true })
      console.log("PASS: Preview fixture, unavailable behavior, historical evidence and layout at " + width + "px")
    }
    // Allow immediate hydration effects to run before verifying no network attempts.
    await delay(500)
    assert.deepEqual(unexpected, [], "Offline Preview attempted unexpected network requests")
    assert.deepEqual(errors, [], "Preview browser errors")
    await context.close()
    console.log("PASS: offline Preview does not request live data")
  } finally {
    await browser.close()
  }
})
