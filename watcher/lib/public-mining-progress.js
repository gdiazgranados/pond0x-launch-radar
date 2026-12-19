"use strict";
// Strictly retain bounded aggregate counts from the public Observatory, not raw IDs.
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=256;
const fields=["examined","validFrames","malformedValidFrames","runningWithReward","runningWithoutReward","joining","joiningWithReward","claiming","expired","otherStatus","sidFrames","sigFrames","bothIdFrames","noIdFrames","sidGroups","sigOnlyGroups","sidRunningClaimGroups","sigOnlyRunningClaimGroups"];
function normalizeValidProgress(raw){
 if(!raw||raw.version!==1||!fields.every(k=>count(raw[k]))||!Number.isSafeInteger(raw.overflow)||raw.overflow<0||raw.overflow>1_000_000_000)return null;
 const p=Object.fromEntries(fields.map(k=>[k,raw[k]]));
 if(p.validFrames+p.malformedValidFrames>p.examined||p.runningWithReward+p.runningWithoutReward+p.joining+p.claiming+p.expired+p.otherStatus!==p.validFrames||
 p.joiningWithReward>p.joining||p.bothIdFrames>Math.min(p.sidFrames,p.sigFrames)||p.sidFrames+p.sigFrames-p.bothIdFrames+p.noIdFrames!==p.validFrames||
 p.sidGroups>Math.min(128,p.sidFrames)||p.sigOnlyGroups>Math.min(128,p.sigFrames-p.bothIdFrames)||p.sidRunningClaimGroups>p.sidGroups||p.sigOnlyRunningClaimGroups>p.sigOnlyGroups)return null;
 const cor=raw.correlation;let correlation=null;
 if(cor?.version===1){
   const names=["comparableFrames","matchedTuples","ambiguousTuples","sidOnlyTuples","sigOnlyTuples","directPairs","candidatePairs","repeatedMarkerPairs","conflictingPairs"];
   if(names.every(k=>count(cor[k]))&&typeof cor.incomplete==="boolean"&&cor.comparableFrames<=p.validFrames&&cor.matchedTuples+cor.ambiguousTuples+cor.sidOnlyTuples+cor.sigOnlyTuples<=cor.comparableFrames&&cor.directPairs<=p.bothIdFrames&&cor.candidatePairs+cor.conflictingPairs<=cor.matchedTuples&&cor.repeatedMarkerPairs<=cor.candidatePairs&&(!cor.incomplete||cor.candidatePairs===0)&&(!raw.overflow||cor.incomplete))
     correlation={version:1,...Object.fromEntries(names.map(k=>[k,cor[k]])),incomplete:cor.incomplete};
 }
 if(correlation&&cor?.valueOnly){
   const v=cor.valueOnly,names=["matchedTuples","ambiguousTuples","mutualPairs","repeatedPositiveRewardPairs","conflictingPairs"];
   if(names.every(k=>count(v[k]))&&v.matchedTuples+v.ambiguousTuples<=p.validFrames&&v.mutualPairs+v.conflictingPairs<=v.matchedTuples&&v.repeatedPositiveRewardPairs<=v.mutualPairs&&(!cor.incomplete||v.mutualPairs===0))correlation.valueOnly=Object.fromEntries(names.map(k=>[k,v[k]]));
 }
 return {version:1,...p,overflow:raw.overflow,correlation};
}
function freshProgress(obs,checkedAt){
 const age=Date.parse(checkedAt)-Date.parse(obs?.generatedAt||"");
 if(!Number.isFinite(age)||Math.abs(age)>120000||obs?.subscriptionConfirmed!==true||!["LIVE","IDLE","CACHED"].includes(obs.status))return null;
 return normalizeValidProgress(obs.validProgress);
}
module.exports={normalizeValidProgress,freshProgress};
