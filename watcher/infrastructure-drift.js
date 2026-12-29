"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { PUBLIC_ROUTES, summarizeRoute, buildReport, normalizeFlatPeerTraffic } = require("./lib/infrastructure-drift");

const { buildRewardsIntelligence } = require("./lib/rewards-intelligence");
const { normalizeValidProgress } = require("./lib/public-mining-progress");
const { buildRuntimeConvergence } = require("./lib/runtime-convergence");
const { captureBlockengine } = require("./lib/blockengine-capture");
const { createMinerObserver, buildMinerVersionMonitor } = require("./lib/miner-version-monitor");

const TARGET_ORIGIN = "https://www.pond0x.com";
const OBSERVATORY = "https://pond0x-blockchain-graph-three.vercel.app/api/miners";
const CHAIN_PATH = path.join(__dirname, "..", "public", "data", "chain-intelligence.json");
const REPORT_PATH = path.join(__dirname, "..", "public", "data", "infrastructure-drift.json");

async function captureRoute(browser, route, onMinerCapture = () => {}) {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const api = [], sockets = [];
  const minerObserver = route === "/mining" ? createMinerObserver(page) : null;
  // Observe normal public client traffic only; never connect a wallet or invoke hidden endpoints.
  page.on("response", response => {
    if (["fetch", "xhr"].includes(response.request().resourceType()) && api.length < 250) api.push(response.url());
  });
  page.on("websocket", socket => { if (sockets.length < 50) sockets.push(socket.url()); });
  let documentStatus = null, finalRoute = null, version = null, walletGate = false, complete = false;
  try {
    const response = await page.goto(TARGET_ORIGIN + route, { waitUntil: "domcontentloaded", timeout: 12_000 });
    documentStatus = response?.status() ?? null;
    // A short bounded passive observation includes requests made during hydration.
    await page.waitForTimeout(2500);
    const u = new URL(page.url());
    finalRoute = u.origin === TARGET_ORIGIN ? (PUBLIC_ROUTES.includes(u.pathname) ? u.pathname : "OTHER_FIRST_PARTY_ROUTE") : "EXTERNAL_REDIRECT";
    const text = (await page.locator("body").innerText({ timeout: 2000 })).slice(0, 100000);
    version = route === "/mining" ? text.match(/\bxMiner\s+v[\d.]+\b/i)?.[0] || null : null;
    walletGate = /connect (?:your (?:solana )?wallet|wallet) to get started/i.test(text);
    complete = documentStatus !== null && documentStatus >= 200 && documentStatus < 300 && finalRoute !== "EXTERNAL_REDIRECT";
  } catch { /* report incomplete without recording exception strings or URLs */ }
  finally {
    if (minerObserver) {
      try { onMinerCapture(await minerObserver.finish()); } catch { /* independent monitor; leave coverage incomplete */ }
    }
    await ctx.close().catch(() => {});
  }
  return summarizeRoute({ route, documentStatus, finalRoute, version, walletGate, complete, api, sockets });
}

async function observeObservatory() {
  try {
    const res = await fetch(OBSERVATORY, { signal: AbortSignal.timeout(12_000), cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    // Never retain miner rows or identifiers. Reject stale snapshots.
    const age = Date.now() - Date.parse(data.generatedAt || "");
    if (!Number.isFinite(age) || age < -120000 || age > 120000 || typeof data.status !== "string") return null;
    return { status: data.status, subscriptionConfirmed: data.subscriptionConfirmed,
      observedMinerSignals: data.observedMinerSignals, generatedAt: data.generatedAt,
      visibility: typeof data.visibility === "string" ? data.visibility : null,
      flatPeerTraffic: normalizeFlatPeerTraffic(data.diagnostics?.flatPeerTraffic),
      validProgress: normalizeValidProgress(data.diagnostics?.validProgress),
      rewardsIntelligence: buildRewardsIntelligence(data) };
  } catch { return null; }
}

async function main() {
  let previous = null;
  try { previous = JSON.parse(await fs.readFile(REPORT_PATH, "utf8")); } catch {}
  const { chromium } = require("playwright");
  let browser;
  const routes = [];
  let minerCapture = null;
  try {
    browser = await chromium.launch({ headless: true });
    for (let i = 0; i < PUBLIC_ROUTES.length; i += 3) {
      routes.push(...await Promise.all(PUBLIC_ROUTES.slice(i, i + 3).map(route => captureRoute(browser, route, capture => { minerCapture = capture; }))));
    }
  } catch {
    for (const route of PUBLIC_ROUTES.filter(route => !routes.some(r => r.route === route))) {
      routes.push(summarizeRoute({route, documentStatus: null, finalRoute: null, complete: false, api: [], sockets: []}));
    }
  } finally { await browser?.close().catch(() => {}); }
  const observatory = await observeObservatory();
  let chain = null;
  try { chain = JSON.parse(await fs.readFile(CHAIN_PATH, "utf8")); } catch {}
  const report = buildReport({ routes, previous, observatory, chain });
  report.rewardsIntelligence = observatory?.rewardsIntelligence ?? null;
  report.blockengineCapture = await captureBlockengine(previous?.blockengineCapture);
  report.runtimeConvergence = buildRuntimeConvergence(report);
  report.minerVersionMonitor = buildMinerVersionMonitor({route:routes.find(r=>r.route==="/mining"), capture:minerCapture, previous:previous?.minerVersionMonitor, checkedAt:report.checkedAt});
  await fs.mkdir(path.dirname(REPORT_PATH), { recursive: true });
  const temp = REPORT_PATH + ".tmp";
  await fs.writeFile(temp, JSON.stringify(report, null, 2) + "\n");
  await fs.rename(temp, REPORT_PATH);
  console.log("Infrastructure drift:", report.status, "routes:", routes.length, "changes:", report.changes.length,
    "miner coverage:", report.miningCoverage.state, "alert candidates:", report.alertCandidates.length);
}

if (require.main === module) main().catch(() => { console.error("Infrastructure drift monitor failed."); process.exitCode = 1; });
module.exports = { captureRoute, observeObservatory };
