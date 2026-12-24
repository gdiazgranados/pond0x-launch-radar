"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {normalizeLifecycle,buildMiningSessionLifecycle,TRANSITIONS}=require("../lib/mining-session-lifecycle");
const {normalizeValidProgress,freshProgress}=require("../lib/public-mining-progress");
const stamp="2026-12-23T15:30:00.000Z",ms=Date.parse(stamp),at=d=>new Date(ms+d).toISOString();
const counts={version:1,examined:5,validFrames:5,malformedValidFrames:0,joining:1,joiningWithReward:1,runningWithReward:2,runningWithoutReward:0,claiming:1,expired:1,otherStatus:0,sidFrames:5,sigFrames:0,bothIdFrames:0,noIdFrames:0,sidGroups:1,sigOnlyGroups:0,sidRunningClaimGroups:1,sigOnlyRunningClaimGroups:0,overflow:0};
function timing(){
 const transitions=Object.fromEntries(TRANSITIONS.map(k=>[k,{count:0,minMs:null,maxMs:null,minMarkerDelta:null,maxMarkerDelta:null,positiveRewardRetained:0}]));
 transitions.JOINING_TO_RUNNING={count:1,minMs:150,maxMs:150,minMarkerDelta:2,maxMarkerDelta:2,positiveRewardRetained:1};
 return {version:1,observedMs:6000,eligibleFrames:5,missingMarker:0,repeatedMarker:1,olderMarker:0,conflictingGroups:0,
   orderedPairs:2,lastHashComparable:1,lastHashChanged:1,heightComparable:0,heightAdvanced:0,transitions};
}
const build=(progress,previous,checkedAt=stamp,observedAt=stamp)=>buildMiningSessionLifecycle({progress,observedAt,checkedAt,previous});
test("fresh upstream timing survives both normalization passes and retains no identifiers",()=>{
 const raw={...counts,lifecycle:{...timing(),sid:"DO_NOT_RETAIN",secret:"DO_NOT_RETAIN"}};
 const p=normalizeValidProgress(raw);assert.equal(p.lifecycle.orderedPairs,2);
 const fresh=freshProgress({generatedAt:stamp,status:"IDLE",subscriptionConfirmed:true,validProgress:p},stamp);
 const report=build(fresh);
 assert.equal(report.latest.state,"TIMING_OBSERVED");assert.equal(report.latest.timing.transitions.JOINING_TO_RUNNING.minMs,150);
 assert.equal(report.latest.counts.joiningWithReward,1);assert.equal(report.scoreImpact,0);
 assert.equal(report.recoveryGrace.state,"UNVERIFIED");assert.doesNotMatch(JSON.stringify(report),/DO_NOT_RETAIN/);
});
test("legacy feeds, stale data and invalid timing are distinct from no observed transition",()=>{
 assert.equal(build(counts).latest.state,"UPSTREAM_TIMING_UNAVAILABLE");
 assert.equal(build(counts,undefined,at(180000)).latest.state,"UNAVAILABLE");
 const t=timing();t.transitions.JOINING_TO_RUNNING.maxMs=120000;
 assert.equal(normalizeLifecycle(t,counts),null);
 const zero=timing();Object.assign(zero.transitions.JOINING_TO_RUNNING,{count:0,minMs:null,maxMs:null,minMarkerDelta:null,maxMarkerDelta:null,positiveRewardRetained:0});
 assert.equal(build({...counts,lifecycle:zero}).latest.state,"NO_ORDERED_TRANSITIONS");
 assert.equal(build({...counts,lifecycle:timing(),overflow:1}).latest.state,"TRUNCATED");
 assert.equal(build({...counts,lifecycle:timing(),overflow:1}).latest.timing,null);
});
test("deduplication, bounded history, score neutrality, no inferred cross-sample timings",()=>{
 let report=build({...counts,lifecycle:timing()});report.history[0].secret="DO_NOT_RETAIN";
 report=build({...counts,lifecycle:timing()},report,at(1000));
 assert.equal(report.history.length,1);assert.doesNotMatch(JSON.stringify(report),/DO_NOT_RETAIN/);
 for(let i=1;i<=200;i++)report=build(counts,report,at(i*60000),at(i*60000));
 assert.equal(report.history.length,168);assert.equal(report.latest.timing,null);assert.equal(report.scoreImpact,0);
});
