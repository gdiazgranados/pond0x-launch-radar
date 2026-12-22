"use strict";
// Offline research only. No capture, network, persistence, scoring, or alert delivery.
// The upstream source adapter has NOT been verified against live /spawn data.
const MINUTE=60000, HOUR=60*MINUTE, MAX_GAP=90*MINUTE, FRESH=90*MINUTE;
const MAX_AGE=7*24*HOUR, MAX_SAMPLES=168;
const SOURCES=new Set(["PUBLIC_DOM","USER_SCREENSHOT"]);
const STATES=new Set(["LOCKED","OPEN","UNKNOWN"]);
const THRESHOLDS=[9900,9950,10000]; // integer basis points of completion
const time=v=>typeof v==="string"&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v?Date.parse(v):null;
const pct=v=>{if(typeof v!=="string"||!/^\d{1,3}(?:\.\d{1,2})?%$/.test(v))return null;
 const [whole,decimal=""]=v.slice(0,-1).split(".");const n=Number(whole)*100+Number(decimal.padEnd(2,"0"));return n<=10000?n:null;};
function parseBoost(v){
 if(typeof v!=="string"||v.length>48)return null;
 const m=v.match(/^\$(\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.(\d{1,2}))?([kKmMbB])?(?:\s+(partial))?$/i);
 if(!m)return null;
 const scale=({K:1e3,M:1e6,B:1e9})[m[3]?.toUpperCase()]||1;
 const n=Number(m[1].replace(/,/g,"")+(m[2]?"."+m[2]:""))*scale;
 if(!Number.isFinite(n)||n<0||n>1e12)return null;
 return {reportedUsd:Math.round(n*100)/100,partial:!!m[4],approximate:!!m[3]};
}
// Contract for a future narrowly scoped adapter. progressLabel, boostedLabel,
// windowLabel and explicit uiState must be extracted/observed separately; never inferred
// from an HTTP 200 or the document route. Raw text is discarded.
function normalizeSpawn(input){
 if(!input||input.route!=="/spawn"||!SOURCES.has(input.source)||time(input.observedAt)===null)return null;
 const base={observedAt:input.observedAt,source:input.source,availability:"UNAVAILABLE",progressBps:null,uiState:"UNKNOWN",boosted:null,announcedWindowMinutes:null};
 if(input.complete!==true)return base;
 const progressBps=pct(input.progressLabel);
 if(progressBps===null)return base;
 const uiState=STATES.has(input.uiState)?input.uiState:"UNKNOWN";
 const w=typeof input.windowLabel==="string"&&input.windowLabel.match(/^(\d{1,4}) minutes$/);
 const window=w?Number(w[1]):null;
 return {...base,availability:"OBSERVED",progressBps,uiState,boosted:parseBoost(input.boostedLabel),announcedWindowMinutes:window&&window<=1440?window:null};
}
function cleanSample(s){
 if(!s||!SOURCES.has(s.source)||time(s.observedAt)===null)return null;
 const base={observedAt:s.observedAt,source:s.source,availability:"UNAVAILABLE",progressBps:null,uiState:"UNKNOWN",boosted:null,announcedWindowMinutes:null};
 if(s.availability!=="OBSERVED"||!Number.isSafeInteger(s.progressBps)||s.progressBps<0||s.progressBps>10000||!STATES.has(s.uiState))return base;
 const b=s.boosted,w=s.announcedWindowMinutes;
 return {...base,availability:"OBSERVED",progressBps:s.progressBps,uiState:s.uiState,
   boosted:b&&Number.isFinite(b.reportedUsd)&&b.reportedUsd>=0&&b.reportedUsd<=1e12&&typeof b.partial==="boolean"&&typeof b.approximate==="boolean"?{reportedUsd:b.reportedUsd,partial:b.partial,approximate:b.approximate}:null,
   announcedWindowMinutes:Number.isSafeInteger(w)&&w>0&&w<=1440?w:null};
}
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Duplicate/cached upstream timestamp never extends freshness. Conflicting
// same-time observations invalidate that point rather than selecting a value.
function boundedHistory(samples,now){
 const byTime=new Map();
 for(const raw of Array.isArray(samples)?samples:[]){
   const s=cleanSample(raw);if(!s)continue;
   const t=time(s.observedAt);if(t>now||now-t>MAX_AGE)continue;
   const key=s.source+":"+s.observedAt,previous=byTime.get(key);
   if(!previous)byTime.set(key,s);
   else if(!equal(previous,s))byTime.set(key,{...s,availability:"UNAVAILABLE",progressBps:null,uiState:"UNKNOWN",boosted:null,announcedWindowMinutes:null});
 }
 return [...byTime.values()].sort((a,b)=>time(a.observedAt)-time(b.observedAt)||a.source.localeCompare(b.source)).slice(-MAX_SAMPLES);
}
const comparable=(a,b)=>a?.source==="PUBLIC_DOM"&&b?.source==="PUBLIC_DOM"&&a.availability==="OBSERVED"&&b.availability==="OBSERVED"&&time(b.observedAt)-time(a.observedAt)>0&&time(b.observedAt)-time(a.observedAt)<=MAX_GAP;
function assessSpawn({history=[],observation=null,now=Date.now()}={}){
 if(!Number.isSafeInteger(now)||now<0)throw Error("Invalid clock");
 const samples=boundedHistory([...(Array.isArray(history)?history:[]),normalizeSpawn(observation)],now);
 // Never promote a user screenshot into a live feed, or mix sources in a trend.
 const dom=samples.filter(s=>s.source==="PUBLIC_DOM"),a=dom.at(-1),p=dom.at(-2),p2=dom.at(-3);
 const fresh=a?.availability==="OBSERVED"&&now-time(a.observedAt)<=FRESH;
 const base={schemaVersion:1,scoreNeutral:true,settlement:"UNVERIFIED",coverage:"UNKNOWN",current:null,velocityPpPerHour:null,etaMinutes:null,etaBasis:null,observations:[],history:samples};
 if(!fresh)return base;
 const current={...a,progressPct:a.progressBps/100,remainingPp:(10000-a.progressBps)/100};
 const observations=[];
 let velocityPpPerHour=null,etaMinutes=null,etaBasis=null;
 if(comparable(p,a)){
   if(p.uiState!==a.uiState&&p.uiState!=="UNKNOWN"&&a.uiState!=="UNKNOWN")
     observations.push({type:a.uiState==="OPEN"?"OPEN_OBSERVED":"LOCKED_OBSERVED",at:a.observedAt});
   if(a.progressBps<p.progressBps)observations.push({type:"PROGRESS_DECREASE_OBSERVED",at:a.observedAt});
   if(p.uiState==="LOCKED"&&a.uiState==="LOCKED"&&a.progressBps>=p.progressBps){
     const elapsed=time(a.observedAt)-time(p.observedAt);
     velocityPpPerHour=(a.progressBps-p.progressBps)/100*HOUR/elapsed;
     for(const t of THRESHOLDS)if(p.progressBps<t&&a.progressBps>=t)observations.push({type:"THRESHOLD_CROSSED_BETWEEN_SAMPLES",thresholdPct:t/100,from:p.observedAt,to:a.observedAt});
     // Adjacent comparable intervals and two actual positive increases are minimum
     // evidence; no ETA at 100%, when stale, or when open. Sample-based extrapolation
     // only, not guaranteed cycle identity, prediction of opening, or payout.
     if(comparable(p2,p)&&p2.uiState==="LOCKED"&&p2.progressBps<p.progressBps&&p.progressBps<a.progressBps&&a.progressBps<10000){
       const slope=(a.progressBps-p2.progressBps)/(time(a.observedAt)-time(p2.observedAt));
       const minutes=(10000-a.progressBps)/slope/MINUTE;
       if(Number.isFinite(minutes)&&minutes>0&&minutes<=72*60){etaMinutes=Math.ceil(minutes);etaBasis="LINEAR_PROGRESS_EXTRAPOLATION_ONLY";}
     }
     if(comparable(p2,p)&&p2.uiState==="LOCKED"&&p2.progressBps===p.progressBps&&p.progressBps===a.progressBps)
       observations.push({type:"UNCHANGED_THREE_SAMPLES_NOT_PROOF_OF_STALL",from:p2.observedAt,to:a.observedAt});
   }
 }
 return {...base,coverage:"FRESH_REPORTED_UI",current,velocityPpPerHour:velocityPpPerHour===null?null:Math.round(velocityPpPerHour*10000)/10000,etaMinutes,etaBasis,observations};
}
// Water's spinner or page availability cannot establish staking or payout.
// No contract attribution, token identities, balances or metrics fabricated.
function assessPondwater(input,now=Date.now()){
 const at=time(input?.observedAt),valid=at!==null&&at<=now&&now-at<=FRESH&&input.route==="/water"&&input.source==="PUBLIC_DOM"&&input.complete===true;
 return {scoreNeutral:true,settlement:"UNVERIFIED",coverage:valid?"FRESH_UI_OBSERVATION":"UNKNOWN",
   uiState:valid&&["LOADING","READY"].includes(input.uiState)?input.uiState:"UNKNOWN",
   observedAt:valid?input.observedAt:null,lockedWpond:null,participants:null,distributedPondSol:null,onChain:"UNVERIFIED"};
}
module.exports={normalizeSpawn,assessSpawn,assessPondwater,MAX_SAMPLES};
