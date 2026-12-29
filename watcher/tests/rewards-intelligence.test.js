"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {normalizeMining,normalizeQueue,buildRewardsIntelligence}=require("../lib/rewards-intelligence");
const p={version:1,examined:4,validFrames:4,malformedValidFrames:0,runningWithReward:2,runningWithoutReward:0,joining:0,joiningWithReward:0,claiming:1,expired:0,otherStatus:1,sidFrames:3,sigFrames:2,bothIdFrames:1,noIdFrames:0,sidGroups:2,sigOnlyGroups:1,sidRunningClaimGroups:1,sigOnlyRunningClaimGroups:0,overflow:0,rewards:{version:1,groups:3,runningGroups:1,claimingGroups:1,bothGroups:1,valueGroups:3,conflictingGroups:0,boostBuckets:[0,1,1,1,0],rewardBuckets:[1,1,1,0,0],slashFieldGroups:1,positiveSlashGroups:0,explicitDriftGroups:1,explicitSlashGroups:0}};
const q={version:1,examined:2,cycles:1,poolEvents:1,malformedPoolEvents:0,emptyPoolEvents:0,overflowEvents:0,latest:{poolSize:2,examinedRows:2,overflowRows:0,orderEthereum:1,orderSolanaLabel:0,orderOther:0,nativeWarped:0,nativeEth:1,nativeOther:0,unrecognized:0,reportedClaimed:1,reportedFinalizing:1,reportedCanceled:0,txFieldRows:1,reportedOtherStatus:0}};
const now=Date.parse("2026-12-26T00:00:00Z");
const data={generatedAt:new Date(now).toISOString(),subscriptionConfirmed:true,status:"IDLE",diagnostics:{joinedTopics:["realtime:peersx","realtime:blockengine"],sampleWindowMs:6000,validProgress:p,blockengineQueue:q}};
test("Mining uses SID-preferred aggregate with no raw identifiers or extra keys",()=>{
 const m=normalizeMining({...p,rewards:{...p.rewards,privateId:"private"}});
 assert.equal(m.groups,3);assert.equal(m.identifiedFrames,4);assert.equal(m.bothGroups,1);assert.equal(m.state,"OBSERVED");assert.doesNotMatch(JSON.stringify(m),/private/);
});
test("malformed histogram, overlapping states, absent version and truncated data",()=>{
 assert.equal(normalizeMining({...p,rewards:{...p.rewards,rewardBuckets:[1,1,1,1,0]}}),null);
 assert.equal(normalizeMining({...p,rewards:{...p.rewards,bothGroups:0}}),null);
 assert.equal(normalizeMining({...p,rewards:undefined}),null);
 assert.equal(normalizeMining({...p,overflow:8}).state,"TRUNCATED");
});
test("Queue distinguishes observed, empty, silence, malformed and truncated",()=>{
 assert.equal(normalizeQueue(q).latest.reportedClaimed,1);
 const silence={...q,poolEvents:0,latest:null};assert.equal(normalizeQueue(silence).state,"NO_POOL_FRAME");
 assert.equal(normalizeQueue({...silence,overflowEvents:1}).state,"TRUNCATED_NO_POOL_FRAME");
 const zero=Object.fromEntries(Object.keys(q.latest).map(k=>[k,0]));
 assert.equal(normalizeQueue({...q,emptyPoolEvents:1,latest:zero}).state,"EMPTY_POOL_FRAME");
 assert.equal(normalizeQueue({...q,latest:{...q.latest,reportedOtherStatus:1}}),null);
 assert.equal(normalizeQueue({...q,overflowEvents:1}).state,"TRUNCATED");
});
test("fresh acknowledged topic only, missing extension does not fabricate zeros",()=>{
 assert.equal(buildRewardsIntelligence(data,now).scoreImpact,0);
 assert.equal(buildRewardsIntelligence({...data,status:"CACHED"},now),null);
 assert.equal(buildRewardsIntelligence(data,now+121000),null);
 assert.equal(buildRewardsIntelligence({...data,subscriptionConfirmed:false},now),null);
 const old=buildRewardsIntelligence({...data,diagnostics:{...data.diagnostics,validProgress:{...p,rewards:undefined}}},now);
 assert.equal(old.mining,null);assert.equal(old.queue.state,"OBSERVED");
 assert.equal(buildRewardsIntelligence({...data,diagnostics:{...data.diagnostics,joinedTopics:[]}},now),null);
});
test("strict timestamps, finite clocks, and malformed queue distinguish uncertainty",()=>{
 assert.equal(buildRewardsIntelligence(data,NaN),null)
 assert.equal(buildRewardsIntelligence({...data,generatedAt:"2026-12-26"},now),null)
 assert.equal(normalizeQueue({...q,poolEvents:0,malformedPoolEvents:1,latest:null}).state,"MALFORMED_POOL_FRAME")
 assert.equal(normalizeQueue({...q,examined:3,malformedPoolEvents:1}).state,"PARTIAL")
})
const {isFreshRewardsObservation}=require("../../app/lib/xminer-rewards-freshness.ts")
test("display never shows old sample as current and rejects unrelated sweeps",()=>{
 const v=buildRewardsIntelligence(data,now)
 assert.equal(isFreshRewardsObservation(v,data.generatedAt,now),true)
 assert.equal(isFreshRewardsObservation(v,data.generatedAt,now+90*60000+1),false)
 assert.equal(isFreshRewardsObservation(v,new Date(now+120001).toISOString(),now+120001),false)
 assert.equal(isFreshRewardsObservation(v,data.generatedAt,null),false)
 assert.equal(isFreshRewardsObservation({...v,scoreImpact:1},data.generatedAt,now),false)
 assert.equal(isFreshRewardsObservation({...v,observedAt:"bad"},data.generatedAt,now),false)
})
