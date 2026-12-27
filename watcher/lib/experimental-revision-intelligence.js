"use strict";
// Offline, score-neutral interpretation of existing Radar evidence only.
// No RPC, network, wallet, scheduling, Telegram, or persistent writes.
const {createHash}=require("node:crypto");
const {assetPath}=require("./miner-version-monitor");
const {rewardPoolDependency}=require("../../app/lib/statistics-evidence.ts");
const REF="https://www.pond0x.com/api/solana/rewardpool", ROUTE="/solana/leaderboard";
const sha=s=>typeof s==="string"&&/^[a-f0-9]{64}$/.test(s);
const time=s=>typeof s==="string"?Date.parse(s):NaN;
const id=s=>typeof s==="string"&&/^[a-f0-9]{24}$/.test(s);
const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=16;
function interval(e){
 const a=time(e?.interval?.startAt),b=time(e?.interval?.endAt);
 return Number.isFinite(a)&&Number.isFinite(b)&&a<b&&b<=time(e.observedAt)?{startAt:e.interval.startAt,endAt:e.interval.endAt}:null;
}
function validRevision(r){
 if(!sha(r?.revision)||!/^xMiner v\d{1,3}(?:\.\d{1,3}){1,3}$/.test(r.version)||!Array.isArray(r.bundles)||!r.bundles.length||r.bundles.length>16||!Number.isFinite(time(r.firstObservedAt))||time(r.firstObservedAt)>time(r.lastObservedAt)||!Number.isFinite(time(r.lastObservedAt)))return null;
 const seen=new Set();
 for(const b of r.bundles){
  if(!b||!assetPath("https://www.pond0x.com"+b.path)||!sha(b.sha256)||!["miner","session-provider"].includes(b.kind)||seen.has(b.path))return null;
  seen.add(b.path);
 }
 const bundles=[...r.bundles].sort((a,b)=>a.path.localeCompare(b.path));
 if(!bundles.some(b=>b.kind==="miner"))return null;
 const hash=createHash("sha256").update(JSON.stringify([r.version,bundles.map(b=>[b.path,b.sha256])])).digest("hex");
 return hash===r.revision?{...r,bundles}:null;
}
function analyzeRevision(e,history){
 const int=interval(e), changes=e.evidence?.changes;
 if(!int||!Array.isArray(changes))return null;
 const rev=changes.filter(c=>c?.kind==="bundle_revision"),rep=changes.filter(c=>c?.kind==="bundle_replacement");
 if(rev.length!==1||rep.length!==1||!sha(rev[0].before)||!sha(rev[0].after)||rev[0].before===rev[0].after||!count(rep[0].before)||!count(rep[0].after))return null;
 const edge={eventId:e.id,interval:int,from:rev[0].before,to:rev[0].after,retired:rep[0].before,newlyObserved:rep[0].after};
 const before=history.filter(r=>r.revision===edge.from&&r.lastObservedAt===int.startAt);
 const after=history.filter(r=>r.revision===edge.to&&r.firstObservedAt===int.endAt);
 if(before.length!==1||after.length!==1)return {...edge,coverage:"EVENT_ONLY",semantic:null,bundleRoles:null};
 const [a]=before,[b]=after;
 if(history.indexOf(b)!==history.indexOf(a)+1)return {...edge,coverage:"CONFLICT",semantic:null,bundleRoles:null};
 const key=x=>x.path+":"+x.sha256;
 const old=new Set(a.bundles.map(key)),next=new Set(b.bundles.map(key));
 const retired=a.bundles.filter(x=>!next.has(key(x))),added=b.bundles.filter(x=>!old.has(key(x)));
 if(retired.length!==edge.retired||added.length!==edge.newlyObserved)return {...edge,coverage:"CONFLICT",semantic:null,bundleRoles:null};
 const roles=Object.fromEntries(["miner","session-provider"].map(k=>[k,{retired:retired.filter(v=>v.kind===k).length,newlyObserved:added.filter(v=>v.kind===k).length}]));
 const semanticKinds=["version_changed","marker_observed","marker_not_observed","static_worker_parameter"];
 const indicators=changes.filter(c=>semanticKinds.includes(c?.kind)).map(c=>c.kind);
 // Absence of a recorded fixed-marker delta does NOT prove semantic equivalence.
 return {...edge,coverage:"HASH_LINEAGE_VERIFIED",bundleRoles:roles,semantic:{classification:indicators.length?"RECORDED_STATIC_INDICATOR_DELTA":"NO_RECORDED_STATIC_INDICATOR_DELTA",indicatorKinds:[...new Set(indicators)].sort(),scope:"Archived fixed indicators only; not a full source or runtime diff."}};
}
function buildExperimentalIntelligence({events,minerHistory,infra,now,staleRead=false}={}){
 const byId=new Map(), conflicts=new Set();
 for(const e of Array.isArray(events)?events.slice(0,200):[]){
  if(!id(e?.id)||!interval(e))continue;
  if(byId.has(e.id)&&JSON.stringify(byId.get(e.id))!==JSON.stringify(e))conflicts.add(e.id);
  else byId.set(e.id,e);
 }
 const ordered=[...byId.values()].filter(e=>!conflicts.has(e.id)).sort((a,b)=>time(a.interval.endAt)-time(b.interval.endAt)||a.id.localeCompare(b.id));
 const history=(Array.isArray(minerHistory)?minerHistory.slice(-64):[]).map(validRevision).filter(Boolean);
 const revisions=ordered.filter(e=>e.kind==="MINER_REVISION_CHANGED").map(e=>analyzeRevision(e,history)).filter(Boolean);
 const poolEvents=ordered.filter(e=>e.kind==="INFRASTRUCTURE_CHANGE"&&Array.isArray(e.evidence?.dependencyGroups)).flatMap(e=>{
  const kinds=[...new Set(e.evidence.dependencyGroups.filter(g=>g?.endpoint===REF&&Array.isArray(g.routes)&&g.routes.includes(ROUTE)&&["api_newly_observed","api_not_observed"].includes(g.kind)).map(g=>g.kind))];
  return kinds.length===1?[{eventId:e.id,interval:interval(e),transition:kinds[0]}]:[];
 });
 const pairs=[];
 for(const p of poolEvents)for(const r of revisions){
  const a=p.interval,b=r.interval;
  if(Math.max(time(a.startAt),time(b.startAt))<=Math.min(time(a.endAt),time(b.endAt)))pairs.push({poolEventId:p.eventId,revisionEventId:r.eventId,relationship:"INTERVAL_OVERLAP_OR_TOUCH",causation:"NOT_ESTABLISHED"});
 }
 return {version:1,mode:"OFFLINE_SCORE_NEUTRAL",rewardPool:{current:rewardPoolDependency(infra&&{...infra,routes:Array.isArray(infra.routes)?infra.routes.filter(r=>r&&typeof r==="object"):[]},now,staleRead),events:poolEvents,claims:"NOT_CONFIRMED"},revisions,correlations:pairs,conflictingEventIds:[...conflicts].sort(),limitations:["Public dependency observation only; endpoint function, balance and payouts not established.","Revision identity is not runtime behavior; static indicators are not a full semantic diff.","Time-window overlap is not causation or independent launch confirmation."]};
}
module.exports={buildExperimentalIntelligence};
