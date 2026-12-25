// Runs against the production build, with a fixed synthetic API response.
// No credentials, live polling, alerts, blockchain operations or Vercel deploys.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { setTimeout as delay } from "node:timers/promises"
import { chromium } from "playwright"

const base = "http://127.0.0.1:3131"
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3131"], { stdio: "inherit" })
const generatedAt = "2026-12-25T05:36:22.000Z"
const latest = {
  id: "2026-12-25_053622",
  generatedAt,
  level: "LOW",
  score: 0,
  scorePercent: 0,
  trendDirection: "FLAT",
  observability: {
    status: "HEALTHY",
    navigationOk: true,
    documentCaptured: true,
    firstPartyResponseCount: 80,
    firstPartyApiCount: 7,
  },
}
const history = [latest, ...[4, 3, 2, 1].map(hour => ({
  ...latest,
  id: `2026-12-25_0${hour}0309`,
  generatedAt: `2026-12-25T0${hour}:03:09.000Z`,
}))]
let browser
try {
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode != null) throw new Error("Next server exited before starting")
    try {
      if ((await fetch(base, { signal: AbortSignal.timeout(1000) })).ok) break
    } catch {}
    if (attempt === 59) throw new Error("Next server did not start")
    await delay(500)
  }
  browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ timezoneId: "Asia/Tokyo" })
  const page = await context.newPage()
  await page.route("**/api/radar*", route => route.fulfill({
    json: { latest, history, heartbeat: { lastSuccessAt: generatedAt, scheduleMinutes: 60 } },
  }))
  for (const width of [320, 390, 768, 1280, 1812]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(base, { waitUntil: "domcontentloaded" })
    const stamp = page.locator("header time").first()
    await stamp.waitFor()
    assert.equal(await stamp.getAttribute("datetime"), generatedAt)
    assert.equal(await stamp.locator("span").nth(0).innerText(), "24/12/2026")
    assert.equal(await stamp.locator("span").nth(1).innerText(), "23:36:22")
    assert.equal(await stamp.locator("span").nth(2).innerText(), "CDMX")
    const metrics = await stamp.evaluate(el => {
      const clock = el.querySelectorAll("span")[1]
      const header = el.closest("header")
      return {
        whiteSpace: getComputedStyle(clock).whiteSpace,
        clockFits: clock.scrollWidth <= clock.clientWidth + 1,
        clockInCard: clock.getBoundingClientRect().right <= el.getBoundingClientRect().right + 1,
        headerFits: header.scrollWidth <= header.clientWidth + 1,
        documentFits: document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1,
      }
    })
    assert.deepEqual(metrics, { whiteSpace: "nowrap", clockFits: true, clockInCard: true, headerFits: true, documentFits: true }, `layout at ${width}px`)
    console.log(`PASS: padded timestamp and responsive header at ${width}px`)
  }
  const older = page.locator("header details summary")
  await older.click()
  assert.equal(await page.locator("header details").getAttribute("open"), "")
  assert.equal(await page.locator("header details time").count(), 2, "duplicate LIVE/HIST snapshot removed; older readings retained")
  await page.getByRole("navigation", { name: "Dashboard sections" }).getByRole("link", { name: "Evidence & alerts" }).click()
  assert.equal(new URL(page.url()).hash, "#evidence")
  assert.equal(await page.locator("#evidence").count(), 1)
  console.log("PASS: older readings and section navigation")
} finally {
  await browser?.close()
  server.kill()
}
