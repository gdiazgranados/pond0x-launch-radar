const test = require("node:test");
const assert = require("node:assert/strict");
const { endpoint, summarizeRoute, buildReport } = require("../lib/infrastructure-drift");

const mining = overrides => summarizeRoute({ route: "/mining", documentStatus: 200, finalRoute: "/mining",
  version: "xMiner v3.1", walletGate: true, complete: true, api: [], sockets: [], ...overrides });
const time = "2026-12-18T14:00:00Z";
const idle = { generatedAt:time, status: "IDLE", subscriptionConfirmed: true, observedMinerSignals: 0 };
const live = { generatedAt:time, status: "LIVE", subscriptionConfirmed: true, observedMinerSignals: 1 };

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
    previous = buildReport({ routes: [mining()], observatory: {...idle,generatedAt:new Date(Date.parse(time)+i*3600000).toISOString()}, previous, checkedAt: new Date(Date.parse(time) + i * 3600000).toISOString() });
  }
  assert.equal(previous.miningCoverage.consecutiveSilentSweeps, 3);
  assert.equal(previous.alertCandidates[0].type, "MINING_VISIBILITY_UNVERIFIED");
  const gap = buildReport({ routes: [mining()], observatory: {...idle,generatedAt:"2026-12-19T14:00:00Z"}, previous, checkedAt: "2026-12-19T14:00:00Z" });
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

const progress={version:1,examined:4,validFrames:4,malformedValidFrames:0,runningWithReward:4,runningWithoutReward:0,joining:0,joiningWithReward:0,claiming:0,expired:0,otherStatus:0,sidFrames:2,sigFrames:2,bothIdFrames:0,noIdFrames:0,sidGroups:1,sigOnlyGroups:1,sidRunningClaimGroups:0,sigOnlyRunningClaimGroups:0,overflow:0,correlation:{version:1,comparableFrames:4,matchedTuples:2,ambiguousTuples:0,sidOnlyTuples:0,sigOnlyTuples:0,directPairs:0,candidatePairs:1,repeatedMarkerPairs:1,conflictingPairs:0,incomplete:false,secret:"never retain"}};
test("fresh public progress resets legacy silent sweeps without identifying miners",()=>{
 const obs={...idle,generatedAt:time,validProgress:progress};
 const r=buildReport({routes:[mining()],observatory:obs,previous:{checkedAt:time,miningCoverage:{consecutiveSilentSweeps:4}},checkedAt:time});
 assert.equal(r.miningCoverage.state,"PUBLIC_PROGRESS_OBSERVED");assert.equal(r.miningCoverage.consecutiveSilentSweeps,0);assert.equal(r.networkIntelligence.recognizedMinerSignals,0);assert.equal(r.networkIntelligence.publicProgress.runningWithReward,4);assert.equal(r.networkIntelligence.publicProgress.correlation.repeatedMarkerPairs,1);assert.doesNotMatch(JSON.stringify(r),/never retain/);assert.equal(r.alertCandidates.length,0);
});
test("stale or malformed progress is not evidence; direct counts cannot be manufactured",()=>{
 const {normalizeValidProgress}=require("../lib/public-mining-progress");
 assert.equal(normalizeValidProgress({...progress,runningWithReward:5}),null);
 assert.equal(normalizeValidProgress({...progress,correlation:{...progress.correlation,repeatedMarkerPairs:2}}).correlation,null);
 const r=buildReport({routes:[mining()],observatory:{...idle,generatedAt:"2026-12-17T14:00:00Z",validProgress:progress},checkedAt:time});
 assert.equal(r.miningCoverage.state,"UNVERIFIED");assert.equal(r.miningCoverage.consecutiveSilentSweeps,0);assert.equal(r.networkIntelligence.publicProgress,null);
});
