"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {compareRanges,peerPattern,distributionEvidence,buildNetworkIntelligence}=require("../lib/network-intelligence");
const at="2026-12-18T15:36:00Z";
const t=i=>new Date(Date.parse(at)+i*3600000).toISOString();
const p=(i,lo,hi=lo)=>({at:t(i),reportedPeersMin:lo,reportedPeersMax:hi});
const chain=(stamp=at,transfers=0)=>({generatedAt:stamp,chainObservability:{status:"HEALTHY",distributorCoverageComplete:true},dataCoverage:{distributor:{coverageComplete:true,horizonMinutes:1440}},
  windows:{"5m":{minutes:5,rewardTransfers:transfers,wpondDistributed:transfers*10},"1h":{minutes:60,rewardTransfers:transfers,wpondDistributed:transfers*10}}});
const obs=(stamp=at,n=0)=>({generatedAt:stamp,status:n?"LIVE":"IDLE",subscriptionConfirmed:true,observedMinerSignals:n});
test("range comparisons avoid false trend for overlapping intervals and long gaps",()=>{
  assert.equal(compareRanges(p(0,10,12),p(1,12,15)).direction,"OVERLAP");
  assert.equal(compareRanges(p(0,10,12),p(1,13,15)).direction,"UP");
  assert.deepEqual([compareRanges(p(0,10,12),p(1,13,15)).lowerDelta,compareRanges(p(0,10,12),p(1,13,15)).upperDelta],[1,5]);
  assert.equal(compareRanges(p(0,10,12),p(1,7,9)).direction,"DOWN");
  assert.equal(compareRanges(p(0,10),p(1,10)).direction,"UNCHANGED");
  assert.equal(compareRanges(p(0,10),p(4,12)),null);
});
test("trend requires at least three comparisons and never asserts cumulative semantics",()=>{
  const hist=[p(0,100),p(1,101),p(2,102),p(3,103)];
  assert.equal(peerPattern(hist.slice(0,3),hist[2]).pattern,"INSUFFICIENT_COMPARISONS");
  assert.equal(peerPattern(hist,hist[3]).pattern,"UPWARD_ONLY_OBSERVED");
  assert.equal(peerPattern([...hist,p(4,100)],p(4,100)).pattern,"BIDIRECTIONAL");
});
test("distributor absence is reported only with fresh, complete coverage",()=>{
  assert.equal(distributionEvidence(chain(),at).state,"TRACKED_DISTRIBUTOR_QUIET_1H");
  assert.equal(distributionEvidence(chain(),t(1)).transfers5m,null);
  const c=chain();c.dataCoverage.distributor.coverageComplete=false;
  assert.equal(distributionEvidence(c,at).state,"COVERAGE_UNVERIFIED");
  const d=chain();d.windows["5m"].rewardTransfers=3;
  assert.equal(distributionEvidence(d,at).state,"INVALID_AGGREGATES");
});
test("aligned independent observations never infer miner activity from distributions",()=>{
  const peer=p(0,1463);
  const r=buildNetworkIntelligence({observatory:obs(),peers:{current:peer,history:[peer]},chain:chain(at,2),checkedAt:at});
  assert.equal(r.transport,"SUBSCRIPTION_CONFIRMED");
  assert.equal(r.mining,"NO_RECOGNIZED_MINER_SIGNALS");
  assert.equal(r.alignment.state,"DISTRIBUTOR_TRANSFERS_WITHOUT_RECOGNIZED_MINER_SIGNALS");
  assert.equal(r.alignedHistory.length,1);
  assert.equal(r.alignedHistory[0].transfers5m,2);
  assert.match(r.alignment.interpretation,/neither proves mining volume/);
});
test("stale or mismatched sources cannot create a joint observation or fake zeros",()=>{
  const peer=p(0,1463);
  const later=new Date(Date.parse(at)+150000).toISOString();
  const r=buildNetworkIntelligence({observatory:obs(),peers:{current:peer,history:[peer]},chain:chain(later),checkedAt:at});
  assert.equal(r.alignment.state,"SOURCES_NOT_ALIGNED");
  assert.equal(r.distribution.transfers5m,null);
  assert.equal(r.alignedHistory.length,0);
  const stale=buildNetworkIntelligence({observatory:obs(t(-1)),peers:{current:peer,history:[peer]},chain:chain(),checkedAt:at});
  assert.equal(stale.recognizedMinerSignals,null);
});
test("history is sanitized, deduplicated and bounded",()=>{
  let prev;
  for(let i=0;i<55;i++){
    const point=p(i,1000+i),at=t(i);
    const r=buildNetworkIntelligence({observatory:obs(at),peers:{current:point,history:[point]},chain:chain(at),previous:prev,checkedAt:at});
    prev={networkIntelligence:r};
  }
  assert.equal(prev.networkIntelligence.alignedHistory.length,48);
  prev.networkIntelligence.alignedHistory[47].secret="never retained";
  const point=p(54,1054),stamp=t(54);
  const next=buildNetworkIntelligence({observatory:obs(stamp),peers:{current:point,history:[point]},chain:chain(stamp),previous:prev,checkedAt:stamp});
  assert.equal(next.alignedHistory.length,48);
  assert.doesNotMatch(JSON.stringify(next),/never retained/);
});
