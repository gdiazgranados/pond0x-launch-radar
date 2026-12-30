// Runs against the production build, with a fixed synthetic API response.
// No credentials, live polling, alerts, blockchain operations or Vercel deploys.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { mkdir } from "node:fs/promises"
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
  const pageErrors = []
  page.on("pageerror", error => { pageErrors.push(error.message); console.error("BROWSER ERROR:", error.message) })
  // Deterministic screenshots against the local production build only.
  await mkdir("artifacts/radar-ux", { recursive: true })
  await context.route("**/*", route => {
    const url = new URL(route.request().url())
    return url.origin === base ? route.continue() : route.abort()
  })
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
    await page.screenshot({ path: `artifacts/radar-ux/dashboard-${width}.png`, animations: "disabled" })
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
  // Current synthetic observations: deliberately partial feed, uncredited SOL payments.
  const observedAt = new Date().toISOString()
  const sample = {
    ...latest, generatedAt: observedAt,
    portalActivity: {
      version: 1, snapshotId: latest.id, scoreNeutral: true, uiState: "LOADED", apiState: "OBSERVED",
      asOf: observedAt, retentionHours: 24, maxItems: 2400, partial: true,
      visibleRows: 12, capturedItemCount: 30, rewardsFeedItemCount: 0,
      telemetryHealth: { state: "PARTIAL", consecutiveSweeps: 1, comparableCounts: false },
      categories: [{ kind: "rewards", label: "Rewards", reportedCount: 0, available: false }, { kind: "boosts", label: "Boosts", reportedCount: 121, available: true }],
      categoryDeltas: [{ kind: "boosts", delta: 99 }], newlyObservedCategories: [],
    },
    hashBoostIntelligence: {
      version: 1, scoreNeutral: true, scope: "ONE_OBSERVED_RECIPIENT", status: "PARTIAL",
      recipient: "4ngqDt821wV2CjxoZLCLcTAPZNt6ZqpswoqyQEztsU36", checkedAt: observedAt,
      coverage: { signatureRows: 8, unresolved: 1, pages: 1, memoCandidates: 3, detailRequests: 2, errors: 0, invalid: 0 },
      windows: [{ hours: 1, payments: 0, uniquePayers: 0, sol: 0 }, { hours: 6, payments: 1, uniquePayers: 1, sol: 0.01 }, { hours: 24, payments: 1, uniquePayers: 1, sol: 0.01 }],
    },
  }
  let fixture = {
    latest: sample, history: [sample], heartbeat: { lastSuccessAt: observedAt, scheduleMinutes: 60 },
    readFreshness: { status: "COHERENT", issues: [] },
    infrastructureDrift: {
      checkedAt: observedAt, baselineAt: observedAt, status: "NO_CHANGE", scope: "Synthetic full route sample",
      routes: [{ route: "/solana/leaderboard", documentStatus: 200, complete: true, walletGate: false, version: null, apiEndpoints: ["https://www.pond0x.com/api/solana/rewardpool"], socketOrigins: [] }],
      changes: [], miningCoverage: { state: "UNAVAILABLE", consecutiveSilentSweeps: 0, reasons: [] }, alertCandidates: [],
    },
  }
  await page.unroute("**/api/radar*")
  await page.route("**/api/radar*", route => route.fulfill({ json: fixture }))
  const requests = []
  page.on("request", request => requests.push(request.url()))
  await page.addInitScript(() => {
    window.__passportOpen = []
    window.open = (...args) => { window.__passportOpen.push(args); return null }
  })
  for (const width of [320, 390, 768, 1280, 1812]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(base + "/statistics", { waitUntil: "domcontentloaded" })
    await page.getByRole("heading", { name: "Public Passport" }).waitFor()
    assert.equal(await page.getByRole("link", {name:"Ecosystem Statistics"}).getAttribute("aria-current"), "page")
    assert.equal(await page.getByText("Dependency observed", { exact: true }).count(), 1)
    assert.equal(await page.getByText("99 vs capture", { exact: false }).count(), 0)
    const reward = page.getByText("Rewards feed items", { exact: true }).locator("..")
    assert.match(await reward.innerText(), /—/)
    const hash = page.getByRole("region", { name: "Observed payment windows" })
    assert.match(await hash.getByRole("row").nth(1).innerText(), /—/)
    assert.match(await hash.getByRole("row").nth(2).innerText(), /0\.01/)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), true, `statistics layout at ${width}px`)
    const input = page.getByRole("textbox", { name: "Solana wallet address" })
    const button = page.getByRole("button", { name: "Open on Pond0x" })
    assert.equal(await input.inputValue(), "")
    assert.equal(await button.isEnabled(), false)
    await input.fill("https://malicious.example")
    assert.equal(await button.isEnabled(), false)
    const wallet = "1".repeat(32)
    await input.fill(wallet)
    assert.equal(await button.isEnabled(), true)
    assert.equal(await page.evaluate(() => window.__passportOpen.length), 0)
    assert.equal(requests.some(url => url.includes(wallet)), false)
    await button.click()
    assert.deepEqual(await page.evaluate(() => window.__passportOpen), [["https://www.pond0x.com/account/" + wallet, "_blank", "noopener,noreferrer"]])
    assert.equal(await input.inputValue(), "")
    assert.equal(requests.some(url => url.includes(wallet)), false)
    assert.equal(await page.evaluate(address => JSON.stringify(localStorage).includes(address) || JSON.stringify(sessionStorage).includes(address), wallet), false)
    await page.screenshot({ path: `artifacts/radar-ux/statistics-${width}.png`, animations: "disabled", fullPage: true })
    console.log(`PASS: statistics, partial data, no Passport network/storage at ${width}px`)
  }
  fixture = { ...fixture, readFreshness: { status: "STALE", issues: [] }, latest: { ...sample, hashBoostIntelligence: undefined } }
  await page.reload({ waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { name: "Public Passport" }).waitFor()
  assert.equal(await page.getByText("Unavailable or stale", { exact: true }).count(), 1)
  assert.equal(await page.getByText("Awaiting the first finalized payment observation", { exact: false }).count(), 1)
  await page.getByRole("link", { name: "Dashboard", exact: true }).click()
  await page.getByRole("heading", { name: "Pond0x Launch Radar" }).waitFor()
  assert.equal(await page.getByRole("heading", { name: "Hash Boost Intelligence" }).count(), 0)
  assert.equal(new URL(page.url()).pathname, "/")
  // Synthetic amount evidence: exact integers, conservative partial zero, stale balance suppression.
  const rewardsAt = new Date().toISOString()
  const rewardsClaims = {status:"OBSERVED",scoreNeutral:true,distributor:"AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT",checkedAt:rewardsAt,
    latest:{checkedAt:rewardsAt,startSlot:100,endSlot:110,coverage:"PARTIAL",issues:["UNRESOLVED_INSTRUCTIONS"],reserve:{slot:110,raw:"55944620075000",accountCount:1},deltaRaw:null,counts:{verified:1,outbound:1,external:1,uniqueExternalOwners:1},amounts:{inbound:"0",outbound:"9007199254740993",rewardWallet:"0",external:"9007199254740993",internal:"0"},unresolved:1,decodedReferences:2,flags:["OUTBOUND_OBSERVED"]},history:[],recentTransfers:[],historicalReferences:[],unresolvedReferences:[]}
  fixture = {...fixture,rewardsClaims}
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({width,height:900})
    await page.goto(base,{waitUntil:"domcontentloaded"})
    const panel = page.getByRole("region",{name:"Rewards and Claims Intelligence"})
    await panel.getByText("55,944,620,075",{exact:false}).waitFor()
    assert.match(await panel.getByText("Verified inbound",{exact:true}).locator("..").innerText(),/—/)
    assert.match(await panel.getByText("Verified outbound",{exact:true}).locator("..").innerText(),/9,007,199,254,740\.993/)
    assert.equal(await panel.getByText("Outbound observed",{exact:true}).count(),1)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,`rewards layout at ${width}px`)
    await panel.screenshot({path:`artifacts/radar-ux/rewards-${width}.png`,animations:"disabled"})
  }
  fixture={...fixture,rewardsClaims:{...rewardsClaims,status:"STALE"}}
  await page.reload({waitUntil:"domcontentloaded"})
  const rewardsPanel=page.getByRole("region",{name:"Rewards and Claims Intelligence"})
  await rewardsPanel.getByText("STALE / UNAVAILABLE",{exact:true}).waitFor()
  assert.equal(await rewardsPanel.getByText("55,944,620,075",{exact:false}).count(),0)
  console.log("PASS: exact Rewards and Claims amount, partial and stale semantics, responsive layout")
  // Fixed observational xMiner fixture: no network sample or payment assertion.
  const xminerAt = new Date().toISOString()
  const xminer = {version:1,observedAt:xminerAt,sampleWindowMs:6000,scoreImpact:0,
    mining:{state:"OBSERVED",frames:8,examined:8,malformed:0,overflow:0,identifiedFrames:7,noIdFrames:1,sidGroups:3,sigOnlyGroups:1,groups:4,runningGroups:3,claimingGroups:1,bothGroups:1,valueGroups:4,conflictingGroups:0,boostBuckets:[0,1,1,1,1],rewardBuckets:[1,1,1,1,0],slashFieldGroups:1,positiveSlashGroups:0,explicitDriftGroups:0,explicitSlashGroups:0},
    queue:{state:"OBSERVED",poolEvents:2,malformedPoolEvents:0,emptyPoolEvents:1,overflowEvents:0,latest:{poolSize:3,examinedRows:3,overflowRows:0,reportedClaimed:1,reportedFinalizing:1,reportedCanceled:0,reportedOtherStatus:1,unrecognized:0,txFieldRows:1}}}
  const infra = {...fixture.infrastructureDrift,checkedAt:xminerAt,rewardsIntelligence:xminer}
  fixture={...fixture,infrastructureDrift:infra}
  for(const width of [320,390,1280]){
    await page.setViewportSize({width,height:900})
    await page.goto(base,{waitUntil:"domcontentloaded"})
    const panel=page.getByRole("region",{name:"xMiner Rewards Intelligence"})
    await panel.getByText("Mining · OBSERVED",{exact:true}).waitFor()
    assert.equal(await panel.getByText("Running + reward groups",{exact:true}).count(),1)
    assert.equal(await panel.getByText("Reported claimed",{exact:true}).count(),1)
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+1),true,`xMiner layout at ${width}px`)
  }
  fixture={...fixture,infrastructureDrift:{...infra,rewardsIntelligence:{...xminer,observedAt:new Date(Date.now()-120*60_000).toISOString()}}}
  await page.reload({waitUntil:"domcontentloaded"})
  const xpanel=page.getByRole("region",{name:"xMiner Rewards Intelligence"})
  await xpanel.getByText("Mining · UNAVAILABLE",{exact:true}).waitFor()
  assert.equal(await xpanel.getByText("Reported claimed",{exact:true}).count(),0)
  assert.equal(await xpanel.getByText("Running + reward groups",{exact:true}).count(),0)
  console.log("PASS: xMiner observational buckets, queue states, stale suppression and responsive UI")
  assert.deepEqual(pageErrors, [], "no unhandled browser exceptions")
  console.log("PASS: stale/absent statistics and return to dashboard")

} finally {
  await browser?.close()
  server.kill()
}
