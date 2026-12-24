"use strict";

// Same-sweep independent observations; never affects activation or notifications.
// An API order match is not a mining claim match, and neither proves settlement.
const WINDOW_MS=30_000;
const time=v=>typeof v==="string"?Date.parse(v):NaN;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=WINDOW_MS;
function buildRuntimeConvergence(report) {
  const observedAt=report?.miningCoverage?.observatory?.generatedAt;
  const p=report?.networkIntelligence?.publicProgress;
  const b=report?.blockengineCapture?.latest;
  const d=report?.networkIntelligence?.distribution;
  const t=time(observedAt), q=time(b?.observedAt), c=time(report?.checkedAt);
  const progressValid=Number.isFinite(c)&&Math.abs(c-t)<=120000 &&
    report?.miningCoverage?.observatory?.subscriptionConfirmed===true &&
    p?.overflow===0 && count(p.validFrames)&&count(p.claiming)&&p.claiming<=p.validFrames;
  const queueObserved=b?.transport==="confirmed"&&near(c,q)&&b.sample?.overflow===0&&
    count(b.sample?.frames)&&b.sample.frames>0&&count(b.sample.nonEmptyFrames)&&b.sample.nonEmptyFrames<=b.sample.frames&&count(b.sample.maxPoolSize);
  const queueNonempty=queueObserved&&b.sample.nonEmptyFrames>0&&b.sample.maxPoolSize>0;
  const claiming=progressValid&&p.claiming>0;
  const aligned=progressValid&&queueObserved&&near(t,q);
  const orderMatched=queueObserved&&count(b.matched)&&b.matched>0&&count(b.sample.orderRows)&&b.matched<=b.sample.orderRows&&
    (Array.isArray(b.matches)?b.matches.filter(x=>x.status==="matched").length:0)===b.matched;
  const distributionAligned=progressValid&&near(t,time(d?.checkedAt))&&count(d?.transfers5m);
  const state=claiming&&queueNonempty&&aligned?"CLAIM_AND_QUEUE_COINCIDENT":
    claiming?"CLAIM_REPORTED":progressValid&&p.validFrames>0?"PROGRESS_ONLY":
    queueNonempty?"QUEUE_ONLY":progressValid?"NO_PROGRESS_OBSERVED":"UNAVAILABLE";
  return {version:1,scoreImpact:0,checkedAt:report?.checkedAt||null,state,windowSeconds:WINDOW_MS/1000,
    progressObservedAt:progressValid?observedAt:null,queueObservedAt:queueObserved?b.observedAt:null,
    claimingFrames:progressValid?p.claiming:null,runningClaimGroups:progressValid&&count(p.sidRunningClaimGroups)?p.sidRunningClaimGroups:null,
    maxPoolSize:queueObserved?b.sample.maxPoolSize:null,aligned,skewSeconds:aligned?Math.round(Math.abs(t-q)/1000):null,
    orderMatchState:!queueObserved?"UNAVAILABLE":orderMatched?"API_ORDER_MATCHED_NOT_CLAIM_LINKED":"NO_VERIFIED_API_ORDER_MATCH",
    settlementState:"UNVERIFIED",distributionState:distributionAligned?d.state:"NOT_ALIGNED_OR_UNAVAILABLE",
    trackedTransfers5m:distributionAligned?d.transfers5m:null,
    interpretation:"Independent bounded samples. Temporal coincidence, order API matching and tracked transfers do not establish a linked mining claim or verified settlement."};
}
module.exports={buildRuntimeConvergence};
