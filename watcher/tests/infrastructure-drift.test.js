const test = require("node:test");
const assert = require("node:assert/strict");
const { endpoint, summarizeRoute, buildReport } = require("../lib/infrastructure-drift");

const mining = overrides => summarizeRoute({ route: "/mining", documentStatus: 200, finalRoute: "/mining",
  version: "xMiner v3.1", walletGate: true, complete: true, api: [], sockets: [], ...overrides });
const idle = { status: "IDLE", subscriptionConfirmed: true, observedMinerSignals: 0 };
const live = { status: "LIVE", subscriptionConfirmed: true, observedMinerSignals: 1 };
const time = "2026-12-18T14:00:00Z";

test("redacts query strings, dynamic IDs, socket paths and rejects credentials", () => {
  assert.equal(endpoint("https://api.example.org/account/abcdefghijklmnopqrstuvwxyz123456?token=secret#abc"), "https://api.example.org/account/:id");
  assert.equal(endpoint("wss://example.org/private/token?apikey=secret", true), "wss://example.org");
  assert.equal(endpoint("https://username:password@example.org"), null);
});
test("connected zero signals must not imply no miners", () => {
  const r = buildReport({ routes: [mining()], observatory: idle, checkedAt: time });
  assert.equal(r.status, "COVERAGE_UNVERIFIED");
  assert.equal(r.miningCoverage.state, "NO_MINER_SIGNAL");
});
test("three consecutive recent quiet sweeps create a warning candidate", () => {
  let previous;
  for (let i = 0; i < 3; i++) {
    previous = buildReport({ routes: [mining()], observatory: idle, previous, checkedAt: new Date(Date.parse(time) + i * 3600000).toISOString() });
  }
  assert.equal(previous.miningCoverage.consecutiveSilentSweeps, 3);
  assert.equal(previous.alertCandidates[0].type, "MINING_VISIBILITY_UNVERIFIED");
  const gap = buildReport({ routes: [mining()], observatory: idle, previous, checkedAt: "2026-12-19T14:00:00Z" });
  assert.equal(gap.miningCoverage.consecutiveSilentSweeps, 1);
});
test("new API or socket host yields structural public change, not migration proof", () => {
  const previous = buildReport({ routes: [mining({ sockets: ["wss://old.example.org/ws"] })], observatory: live, checkedAt: time });
  const next = buildReport({ routes: [mining({ sockets: ["wss://new.example.org/ws"] })], observatory: live, previous, checkedAt: time });
  assert.equal(next.status, "SURFACE_DRIFT");
  assert.deepEqual(next.changes[0].sockets.added, ["wss://new.example.org"]);
  assert.deepEqual(next.changes[0].sockets.removed, ["wss://old.example.org"]);
});
test("failed navigation and different gates cannot prove removal", () => {
  const previous = buildReport({ routes: [mining({api:["https://a.example.org/api/test"]})], observatory: live, checkedAt: time });
  for (const overrides of [{complete:false}, {walletGate:false}]) {
    const next = buildReport({routes:[mining(overrides)],observatory:live,previous,checkedAt:time});
    assert.equal(next.changes.length, 0);
  }
});
test("failed or missing subscription never counts as an observed silent sample", () => {
  const r = buildReport({routes:[mining()],observatory:{status:"UNAVAILABLE",subscriptionConfirmed:false,observedMinerSignals:0},checkedAt:time});
  assert.equal(r.miningCoverage.state,"UNVERIFIED");
  assert.equal(r.miningCoverage.consecutiveSilentSweeps,0);
});
test("on-chain reward transfers are independent context, never proof of miner activity", () => {
  const chain = {generatedAt: time, chainObservability: {status:"HEALTHY"}, activityState:"ACTIVE", alertWindow:{rewardTransfers:2}};
  const report = buildReport({routes:[mining()],observatory:idle,chain,checkedAt:time});
  assert.equal(report.chainContext.rewardTransfersInAlertWindow, 2);
  assert.equal(report.miningCoverage.state, "NO_MINER_SIGNAL");
  assert.match(report.chainContext.relationship,/neither miners/);
});

test("flat peer aggregate is bounded, historical and not miner evidence",()=>{
  const traffic={flatMessages:19,withSignatureField:10,reportedPeersMin:1463,reportedPeersMax:1463,signature:"never-retain"};
  const obs={...idle,generatedAt:time,visibility:"FLAT_PEER_TRAFFIC_ONLY",flatPeerTraffic:traffic};
  const first=buildReport({routes:[mining()],observatory:obs,checkedAt:time});
  assert.equal(first.miningCoverage.state,"NO_MINER_SIGNAL");
  assert.equal(first.peerTrafficHistory[0].reportedPeersMax,1463);
  assert.doesNotMatch(JSON.stringify(first),/never-retain/);
  const nextAt=new Date(Date.parse(time)+3600000).toISOString();
  const next=buildReport({routes:[mining()],observatory:{...obs,generatedAt:nextAt},checkedAt:nextAt,previous:first});
  assert.equal(next.peerTrafficHistory.length,2);
  const duplicate=buildReport({routes:[mining()],observatory:{...obs,generatedAt:nextAt},checkedAt:nextAt,previous:next});
  assert.equal(duplicate.peerTrafficHistory.length,2);
  const unavailable=buildReport({routes:[mining()],observatory:{...obs,subscriptionConfirmed:false},checkedAt:nextAt,previous:next});
  assert.equal(unavailable.miningCoverage.observatory.flatPeerTraffic,null);
  assert.equal(unavailable.peerTrafficHistory.length,2);
});
test("reject inconsistent counters and stale snapshots",()=>{
  const obs={...idle,generatedAt:time,flatPeerTraffic:{flatMessages:1,withSignatureField:2,reportedPeersMin:3,reportedPeersMax:1}};
  assert.equal(buildReport({routes:[mining()],observatory:obs,checkedAt:time}).peerTrafficHistory.length,0);
  const stale={...obs,flatPeerTraffic:{flatMessages:1,withSignatureField:1,reportedPeersMin:3,reportedPeersMax:3}};
  assert.equal(buildReport({routes:[mining()],observatory:stale,checkedAt:"2026-12-18T15:00:00Z"}).peerTrafficHistory.length,0);
});
