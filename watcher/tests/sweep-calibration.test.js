"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {firstPartyScripts,vocabulary,visibleMarkup,calibrateAssets,structuralOnly}=require("../lib/sweep-calibration");
const {replayReference}=require("../lib/build-calibration-replay");
const {buildRuntimeConvergence}=require("../lib/runtime-convergence");
const {observePortalActivity}=require("../lib/portal-activity");
const fixture=require("../fixtures/build-noise-20261224.json");
const ref=fixture.sweeps.find(s=>s.originalRawScore===114);
test("All archived December 24 noise cases suppress asset score without relabeling ground truth",()=>{
  const replay=replayReference();
  assert.equal(replay.cases.length,11);
  assert.equal(replay.groundTruthLaunchOutcome,"UNKNOWN");
  assert.equal(replay.automaticThresholdChanges,false);
  assert.equal(replay.cases.filter(c=>c.originalRawScore>=100).length,3);
  for(const row of replay.cases) {
    assert.equal(row.calibratedBaseScore,0,row.snapshotId);
    assert.equal(row.scoringFiles,0);
    assert.equal(row.scriptLabelExcluded,true);
  }
});
test("Only verified first-party JS participates; old terms and third-party assets do not score",()=>{
  const entry={status:200,sourceClass:"FIRST_PARTY",url:"https://www.pond0x.com/_next/example.js",file:"assets/a.js"};
  assert.deepEqual([...firstPartyScripts([entry,{...entry,url:"https://fonts.example.com/x",file:"assets/b.js"},{...entry,file:"assets/x.css"},{...entry,file:"assets/../evil.js"}])],["a.js"]);
  assert.deepEqual([...vocabulary("inactive unclaimed disabled enabled claim")].sort(),["claim","disabled","enabled"]);
  const f=structuredClone(ref.originalSemantic);f.semanticChange.components.semantic=1;
  const result=calibrateAssets({feature:f,oldVocabulary:["claim","active"],newVocabulary:["claim","active","eligible"],changedFiles:["renamed.js","font.css"],firstPartyChangedFiles:["renamed.js"],movementPct:10,comparisonAvailable:true});
  assert.deepEqual(result.novelKeywords,["eligible"]);
  assert.equal(result.scoringMovementPct,5);
  assert.equal(calibrateAssets({feature:f,newVocabulary:["claim"],firstPartyChangedFiles:["renamed.js"],comparisonAvailable:false}).novelKeywords.length,0);
});
test("Real feature transitions are not categorized as structural-only",()=>{
  const f=structuredClone(ref.originalSemantic);
  f.unlockedFlags=["miningDisabled"]; f.activatedRoutes=[{route:"/claim"}];
  f.semanticChange.components.activation=60; f.semanticChange.counts.routeTransitions=1;
  assert.equal(structuralOnly(f),false);
  const result=calibrateAssets({feature:f,oldVocabulary:["wallet"],newVocabulary:["wallet","claim"],changedFiles:["x.js"],firstPartyChangedFiles:["x.js"],comparisonAvailable:true});
  assert.deepEqual(result.novelKeywords,["claim"]);
});
test("React script, template and style bodies are not labels; real visible timer and CTA remain",()=>{
  const html=fixture.frameworkFragment+'<style>.active{}</style><template><button>fake claim</button></template><button>Claim Now</button><p>20 minutes</p>';
  const clean=visibleMarkup(html);
  assert.equal(clean,"<button>Claim Now</button><p>20 minutes</p>");
});
test("Latest observed claim + pool sample is temporal only and score neutral",()=>{
  const result=buildRuntimeConvergence(fixture.runtimeSample);
  assert.equal(result.state,"CLAIM_AND_QUEUE_COINCIDENT");
  assert.equal(result.claimingFrames,2); assert.equal(result.runningClaimGroups,0);
  assert.equal(result.maxPoolSize,1);assert.equal(result.skewSeconds,13);
  assert.equal(result.trackedTransfers5m,0);assert.equal(result.scoreImpact,0);
  assert.equal(result.settlementState,"UNVERIFIED");
  const stale=structuredClone(fixture.runtimeSample);
  stale.blockengineCapture.latest.observedAt="2026-12-24T12:36:41.648Z";
  assert.equal(buildRuntimeConvergence(stale).state,"CLAIM_REPORTED");
  assert.equal(buildRuntimeConvergence(stale).maxPoolSize,null);
  const partial=structuredClone(fixture.runtimeSample); partial.networkIntelligence.publicProgress.overflow=1;
  assert.equal(buildRuntimeConvergence(partial).state,"QUEUE_ONLY");
});
test("Unavailable category is not a zero or comparable delta, partial coverage is tracked once per sweep",()=>{
  const api={url:"https://www.pond0x.com/api/activity",sourceClass:"FIRST_PARTY",status:200};
  const body={version:1,partial:false,asOf:"2026-12-24T10:00:00Z",window:{maxItems:200,retentionHours:24},categories:[{kind:"rewards",count:7,available:true}]};
  const previous=observePortalActivity({entries:[api],readBody:()=>body,snapshotId:"2026-12-24_100000"});
  const unavailable={...body,asOf:"2026-12-24T11:00:00Z",categories:[{kind:"rewards",count:0,available:false}]};
  const next=observePortalActivity({entries:[api],readBody:()=>unavailable,previous,snapshotId:"2026-12-24_110000"});
  assert.deepEqual(next.categoryDeltas,[]);assert.deepEqual(next.telemetryHealth.unavailableCategories,["rewards"]);
  const partial=observePortalActivity({entries:[api],readBody:()=>({...unavailable,partial:true}),previous:next,snapshotId:"2026-12-24_120000"});
  const last=observePortalActivity({entries:[api],readBody:()=>({...unavailable,partial:true}),previous:partial,snapshotId:"2026-12-24_130000"});
  assert.equal(last.telemetryHealth.consecutiveSweeps,2);assert.equal(last.telemetryHealth.comparableCounts,false);
  assert.equal(observePortalActivity({entries:[api],readBody:()=>({...unavailable,partial:true}),previous:last,snapshotId:"2026-12-24_130000"}).telemetryHealth.consecutiveSweeps,2);
});
