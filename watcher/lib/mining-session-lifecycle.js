"use strict";
// This is observational telemetry only. No scoring, alert, settlement or wallet attribution.
const STATES=["JOINING","RUNNING","CLAIMING","EXPIRED"];
const TRANSITIONS=STATES.flatMap(a=>STATES.filter(b=>a!==b).map(b=>a+"_TO_"+b));
const COUNT_FIELDS=["eligibleFrames","missingMarker","repeatedMarker","olderMarker","conflictingGroups","orderedPairs","lastHashComparable","lastHashChanged","heightComparable","heightAdvanced"];
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=256;
const nat=n=>Number.isSafeInteger(n)&&n>=0;
const time=v=>typeof v==="string"?Date.parse(v):NaN;
const iso=n=>new Date(n).toISOString();
const validTime=(n,limit)=>nat(n)&&n<=limit;

function normalizeLifecycle(raw,progress) {
  if(!raw||raw.version!==1||!validTime(raw.observedMs,120000)||!COUNT_FIELDS.every(k=>count(raw[k]))||
    raw.eligibleFrames+raw.missingMarker>progress.validFrames||raw.repeatedMarker+raw.olderMarker>raw.eligibleFrames||
    raw.conflictingGroups>progress.sidGroups+progress.sigOnlyGroups||raw.orderedPairs>raw.eligibleFrames||
    raw.lastHashChanged>raw.lastHashComparable||raw.lastHashComparable>raw.orderedPairs||
    raw.heightAdvanced>raw.heightComparable||raw.heightComparable>raw.orderedPairs||
    (progress.overflow>0&&raw.orderedPairs!==0))return null;
  const transitions={};let total=0;
  for(const key of TRANSITIONS){
    const r=raw.transitions?.[key];
    if(!r||!count(r.count)||!count(r.positiveRewardRetained)||r.positiveRewardRetained>r.count)return null;
    const names=["minMs","maxMs","minMarkerDelta","maxMarkerDelta"];
    if(r.count===0){if(!names.every(k=>r[k]===null))return null;}
    else if(!validTime(r.minMs,raw.observedMs)||!validTime(r.maxMs,raw.observedMs)||r.minMs>r.maxMs||
      !nat(r.minMarkerDelta)||!nat(r.maxMarkerDelta)||r.minMarkerDelta===0||r.minMarkerDelta>r.maxMarkerDelta)return null;
    total+=r.count;
    transitions[key]={count:r.count,minMs:r.minMs,maxMs:r.maxMs,minMarkerDelta:r.minMarkerDelta,maxMarkerDelta:r.maxMarkerDelta,positiveRewardRetained:r.positiveRewardRetained};
  }
  if(total>raw.orderedPairs)return null;
  return {version:1,observedMs:raw.observedMs,...Object.fromEntries(COUNT_FIELDS.map(k=>[k,raw[k]])),transitions};
}
const MAX_HISTORY=168, MAX_AGE=7*86400000;
function sampleFromProgress(progress,observedAt,checkedAt) {
  if(!progress)return {checkedAt,observedAt:null,state:"UNAVAILABLE",counts:null,timing:null};
  const counts={validFrames:progress.validFrames,joining:progress.joining,joiningWithReward:progress.joiningWithReward,
    runningWithReward:progress.runningWithReward,runningWithoutReward:progress.runningWithoutReward,claiming:progress.claiming,
    expired:progress.expired,otherStatus:progress.otherStatus,sidGroups:progress.sidGroups,sigOnlyGroups:progress.sigOnlyGroups,overflow:progress.overflow};
  const timing=normalizeLifecycle(progress.lifecycle,counts);
  const orderedTransitions=timing?Object.values(timing.transitions).reduce((sum,t)=>sum+t.count,0):0;
  return {checkedAt,observedAt,state:counts.overflow?"TRUNCATED":!timing?"UPSTREAM_TIMING_UNAVAILABLE":orderedTransitions?"TIMING_OBSERVED":"NO_ORDERED_TRANSITIONS",counts,timing};
}
function normalizeSaved(row,now){
  const at=time(row?.checkedAt),sampleAt=time(row?.observedAt);
  if(!Number.isFinite(at)||at>now||at<now-MAX_AGE)return null;
  if(row.state==="UNAVAILABLE")return sampleFromProgress(null,null,iso(at));
  const p=row.counts;
  if(!Number.isFinite(sampleAt)||Math.abs(at-sampleAt)>120000||!p||
    !["validFrames","joining","joiningWithReward","runningWithReward","runningWithoutReward","claiming","expired","otherStatus","sidGroups","sigOnlyGroups"].every(k=>count(p[k]))||
    !nat(p.overflow)||p.overflow>1e9||p.joiningWithReward>p.joining||
    p.joining+p.runningWithReward+p.runningWithoutReward+p.claiming+p.expired+p.otherStatus!==p.validFrames||
    p.sidGroups+p.sigOnlyGroups>p.validFrames)return null;
  return sampleFromProgress({...p,lifecycle:row.timing},iso(sampleAt),iso(at));
}
function buildMiningSessionLifecycle({progress,observedAt,checkedAt,previous}){
  const now=time(checkedAt),prior=new Map();
  if(!Number.isFinite(now))return null;
  for(const row of (Array.isArray(previous?.history)?previous.history.slice(-MAX_HISTORY):[])){
    const safe=normalizeSaved(row,now);if(safe)prior.set(safe.observedAt||safe.checkedAt,safe);
  }
  const sampleAt=time(observedAt);
  const current=sampleFromProgress(Number.isFinite(sampleAt)&&Math.abs(now-sampleAt)<=120000?progress:null,
    Number.isFinite(sampleAt)?iso(sampleAt):null,iso(now));
  const key=current.observedAt||current.checkedAt;
  if(!prior.has(key))prior.set(key,current);
  const history=[...prior.values()].sort((a,b)=>a.checkedAt.localeCompare(b.checkedAt)).slice(-MAX_HISTORY);
  return {version:1,scope:"SAMPLED_PUBLIC_PROGRESS_ONLY",scoreImpact:0,checkedAt:iso(now),
    recoveryGrace:{state:"UNVERIFIED",historicalApproxMinutes:20,source:"hWonderofWorld, 2024-09-08; historical device-reconnect statement, not a v3.2 cooldown or code constant."},
    latest:current,history};
}

module.exports={normalizeLifecycle,buildMiningSessionLifecycle,TRANSITIONS};
