"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const { publicRevisionMonitor } = require("./lib/miner-version-monitor");
const { historicalSweepDetail } = require("./lib/historical-sweep-detail");
const { evaluateEvidence } = require("./lib/evidence-events");
const { buildDistributorBehavior } = require("./lib/distributor-behavior");
const { buildMiningIntelligence } = require("./lib/mining-intelligence");
async function read(file, fallback) {
  try { return JSON.parse(await fs.readFile(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return fallback; throw error; }
}
async function run({ dataDir = path.join(__dirname, "..", "public", "data"), now = Date.now(), chainOnly = false } = {}) {
  const [chain, latest, previous, ledger, recipients, infraReport, historicalArchive] = await Promise.all([
    read(path.join(dataDir, "chain-intelligence.json"), {}), read(path.join(dataDir, "latest.json"), {}),
    read(path.join(dataDir, "evidence-state.json"), {}), read(path.join(dataDir, "evidence-ledger.json"), { events: [] }),
    read(path.join(dataDir, "reward-recipients.json"), {}),
    read(path.join(dataDir, "infrastructure-drift.json"), {}),
    chainOnly ? Promise.resolve({}) : read(path.join(dataDir, "historical-evidence-archive.json"), {}).catch(()=>({}))]);
  const infrastructure = {
    schemaVersion: infraReport.schemaVersion || null, checkedAt: infraReport.checkedAt || null, baselineAt: infraReport.baselineAt || null,
    routes: (Array.isArray(infraReport.routes) ? infraReport.routes : []).map(r=>({route:r.route,complete:r.complete,apiEndpoints:Array.isArray(r.apiEndpoints)?r.apiEndpoints:null,socketOrigins:Array.isArray(r.socketOrigins)?r.socketOrigins:null})),
    minerVersionMonitor: publicRevisionMonitor(infraReport.minerVersionMonitor),
    changes: Array.isArray(infraReport.changes) ? infraReport.changes : [],
    miningCoverage: {observatory: infraReport.miningCoverage?.observatory ? {
      generatedAt:infraReport.miningCoverage.observatory.generatedAt,subscriptionConfirmed:infraReport.miningCoverage.observatory.subscriptionConfirmed,
      status:infraReport.miningCoverage.observatory.status,observedMinerSignals:infraReport.miningCoverage.observatory.observedMinerSignals,
    } : null}
  };
  const result = evaluateEvidence({ chain, latest, infrastructure, previous, now, chainOnly });
  await fs.mkdir(path.join(dataDir, "evidence-events"), { recursive: true });
  const write = (name, value) => fs.writeFile(path.join(dataDir, name), JSON.stringify(value, null, 2) + "\n");
  // Archive event records before advancing the cursor. All files are published in one git commit.
  for (const [index, event] of result.events.entries()) {
    const file = path.join(dataDir, "evidence-events", `${event.id}.json`);
    try { await fs.writeFile(file, JSON.stringify(event, null, 2) + "\n", { flag: "wx" }); }
    catch (error) {
      if (error.code !== "EEXIST") throw error;
      const archived = await read(file, null);
      if (!archived || archived.id !== event.id) throw new Error("Evidence archive identity mismatch");
      result.events[index] = archived;
    }
  }
  await fs.mkdir(path.join(dataDir, "evidence-sweeps"), { recursive: true });
  const sweep = { observedAt: result.generatedAt, chainOnly,
    chain: { alertWindow: chain.alertWindow || null, entities: chain.entities || null },
    latest: { id: latest.id || null, generatedAt: latest.generatedAt || null,
      featureActivationEvidence: latest.featureActivationEvidence || null,
      snapshotId: latest.snapshotId || null, portalActivity:latest.portalActivity || null, apiResponseDrift:latest.discovery?.apiResponseDrift || null },
    infrastructure: chainOnly ? null : infrastructure,
    historicalDetail: chainOnly ? null : historicalSweepDetail({latest,archive:historicalArchive,infra:infraReport}) };
  const sweepId = require("node:crypto").createHash("sha256").update(JSON.stringify([
    chain.alertWindow?.endAt || null, chainOnly ? null : latest.generatedAt || null, chainOnly])).digest("hex").slice(0, 24);
  try { await fs.writeFile(path.join(dataDir, "evidence-sweeps", `${sweepId}.json`), JSON.stringify(sweep, null, 2) + "\n", { flag: "wx" }); }
  catch (error) { if (error.code !== "EEXIST") throw error; }
  const events = [...new Map([...result.events, ...(ledger.events || [])].map(event => [event.id, event])).values()]
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt)).slice(0, 200);
  await write("evidence-ledger.json", { version: 1, mode: result.mode, generatedAt: result.generatedAt,
    context: result.context, issues: result.issues, events });
  const distributorIntelligence = buildDistributorBehavior(chain, recipients);
  await write("distributor-intelligence.json", distributorIntelligence);
  await write(
    "mining-intelligence.json",
    buildMiningIntelligence(chain, recipients, distributorIntelligence, new Date(now))
  );
  await write("evidence-state.json", result.state);
  console.log(`Evidence evaluation only: ${result.events.length} new events; ${result.events.filter(event => event.decision.eligible).length} eligible; delivery handled independently`);
  return result;
}
if (require.main === module) run({ chainOnly: process.argv.includes("--chain-only") }).catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { run };
