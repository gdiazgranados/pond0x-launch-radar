"use strict";
// Score-neutral, bounded observational contract. Nothing here identifies miners or payouts.
const {normalizeValidProgress}=require("./public-mining-progress");
const count=(n,max=256)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const miningFields=["groups","runningGroups","claimingGroups","bothGroups","valueGroups","conflictingGroups","slashFieldGroups","positiveSlashGroups","explicitDriftGroups","explicitSlashGroups"];
const sum=a=>a.reduce((x,y)=>x+y,0);
const histogram=a=>Array.isArray(a)&&a.length===5&&a.every(n=>count(n,128));
function normalizeMining(raw){
 const p=normalizeValidProgress(raw),r=raw?.rewards;
 if(!p||r?.version!==1||!miningFields.every(k=>count(r[k],128))||!histogram(r.boostBuckets)||!histogram(r.rewardBuckets))return null;
 if(r.groups!==p.sidGroups+p.sigOnlyGroups||r.groups>128||r.runningGroups>Math.min(r.groups,p.runningWithReward)||r.claimingGroups>Math.min(r.groups,p.claiming)||r.bothGroups!==p.sidRunningClaimGroups+p.sigOnlyRunningClaimGroups||r.bothGroups>Math.min(r.runningGroups,r.claimingGroups)||r.runningGroups+r.claimingGroups-r.bothGroups>r.groups||
 r.valueGroups+r.conflictingGroups!==r.groups||sum(r.boostBuckets)!==r.valueGroups||sum(r.rewardBuckets)!==r.valueGroups||r.slashFieldGroups>r.valueGroups||r.positiveSlashGroups>r.slashFieldGroups||r.explicitDriftGroups+r.explicitSlashGroups>r.valueGroups)return null;
 return {state:p.overflow?"TRUNCATED":p.validFrames?"OBSERVED":"NO_VALID_FRAMES",frames:p.validFrames,examined:p.examined,malformed:p.malformedValidFrames,overflow:p.overflow,identifiedFrames:p.validFrames-p.noIdFrames,noIdFrames:p.noIdFrames,sidGroups:p.sidGroups,sigOnlyGroups:p.sigOnlyGroups,
 ...Object.fromEntries(miningFields.map(k=>[k,r[k]])),boostBuckets:[...r.boostBuckets],rewardBuckets:[...r.rewardBuckets]};
}
const queueFields=["poolSize","examinedRows","overflowRows","orderEthereum","orderSolanaLabel","orderOther","nativeWarped","nativeEth","nativeOther","unrecognized","reportedClaimed","reportedFinalizing","reportedCanceled","txFieldRows","reportedOtherStatus"];
function normalizeQueue(q){
 if(q?.version!==1||!["examined","cycles","poolEvents","malformedPoolEvents","emptyPoolEvents"].every(k=>count(q[k],128))||!count(q.overflowEvents,1e9)||q.cycles+q.poolEvents+q.malformedPoolEvents>q.examined||q.emptyPoolEvents>q.poolEvents)return null;
 const base={poolEvents:q.poolEvents,malformedPoolEvents:q.malformedPoolEvents,emptyPoolEvents:q.emptyPoolEvents,overflowEvents:q.overflowEvents};
 if(q.poolEvents===0)return q.latest===null?{...base,state:q.overflowEvents?"TRUNCATED_NO_POOL_FRAME":q.malformedPoolEvents?"MALFORMED_POOL_FRAME":"NO_POOL_FRAME",latest:null}:null;
 const s=q.latest;
 if(!s||!queueFields.every(k=>count(s[k],["poolSize","overflowRows"].includes(k)?1e9:128)))return null;
 if(s.poolSize!==s.examinedRows+s.overflowRows||s.examinedRows!==Math.min(s.poolSize,128)||
 sum(queueFields.slice(3,10).map(k=>s[k]))!==s.examinedRows||
 s.reportedClaimed+s.reportedFinalizing+s.reportedCanceled+s.reportedOtherStatus!==s.examinedRows-s.unrecognized||s.txFieldRows>s.examinedRows-s.unrecognized||(s.poolSize===0&&q.emptyPoolEvents===0)||(s.poolSize>0&&q.emptyPoolEvents===q.poolEvents))return null;
 return {...base,state:q.overflowEvents||s.overflowRows?"TRUNCATED":q.malformedPoolEvents?"PARTIAL":s.poolSize?"OBSERVED":"EMPTY_POOL_FRAME",latest:Object.fromEntries(queueFields.map(k=>[k,s[k]]))};
}
function buildRewardsIntelligence(data,now=Date.now()){
 const at=Date.parse(data?.generatedAt||"");
 if(!Number.isFinite(now)||!Number.isFinite(at)||typeof data?.generatedAt!=="string"||new Date(at).toISOString()!==data.generatedAt||Math.abs(now-at)>120000||data.subscriptionConfirmed!==true||!["LIVE","IDLE"].includes(data.status))return null;
 const d=data.diagnostics;
 const topics=Array.isArray(d?.joinedTopics)?d.joinedTopics:[];
 const mining=topics.includes("realtime:peersx")?normalizeMining(d?.validProgress):null;
 const queue=topics.includes("realtime:blockengine")?normalizeQueue(d?.blockengineQueue):null;
 if(!mining&&!queue)return null;
 return {version:1,observedAt:new Date(at).toISOString(),sampleWindowMs:count(d?.sampleWindowMs,60000)&&d.sampleWindowMs>0?d.sampleWindowMs:null,scoreImpact:0,mining,queue};
}
module.exports={normalizeMining,normalizeQueue,buildRewardsIntelligence};
