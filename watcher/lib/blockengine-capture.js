"use strict";

// Aggregate-only, bounded capture of the Observatory's public, read-only diagnostic.
// One sample per existing radar sweep. No identity, amount, raw tx reference or wallet retention.
const ENDPOINT="https://pond0x-blockchain-graph-three.vercel.app/api/blockengine-dln";
const MAX_AGE=15*60*1000;
const statuses=new Set(["matched","noIndex","ambiguous","mismatch","unavailable"]);
const states=new Set(["fulfilled","sentUnlock","claimedUnlock","other"]);
const chains=new Set(["1","7565164"]);
const tokens=new Set(["PNDC","PORK","WARP_WPOND","WPOND","WORMHOLE_PNDC","other"]);
const integer=(v,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
const object=v=>v!==null&&typeof v==="object"&&!Array.isArray(v);
function normalizeObservation(raw,now=Date.now(),historical=false){
  if(!object(raw)||raw.version!==1||raw.transport!=="confirmed"||typeof raw.observedAt!=="string")return null;
  const ms=Date.parse(raw.observedAt);
  if(!Number.isFinite(ms)||ms>now+120000||(!historical&&now-ms>MAX_AGE))return null;
  const s=raw.sample;
  if(!object(s)||!integer(s.frames,128)||!integer(s.emptyFrames,128)||!integer(s.nonEmptyFrames,128)||s.emptyFrames+s.nonEmptyFrames!==s.frames||
    !integer(s.maxPoolSize,4294967295)||(s.nonEmptyFrames===0&&s.maxPoolSize!==0)||(s.nonEmptyFrames>0&&s.maxPoolSize===0)||
    !integer(s.orderRows,16384)||!integer(s.invalidRows,16384)||s.invalidRows>s.orderRows||!integer(s.overflow,16384)||!integer(s.overflowFrames)||!integer(s.overflowRows)||!integer(s.candidateCount,2)||s.candidateCount>s.orderRows||
    !integer(raw.matched,2)||!Array.isArray(raw.matches)||raw.matches.length!==s.candidateCount)return null;
  let rowShapes;
  // Backward compatibility: old samples measured no native breakdown, not zero.
  if(s.rowShapes!==undefined){
    const r=s.rowShapes;
    if(!object(r)||!["nativeWarped","nativeEth","nativeOther","unrecognized"].every(k=>integer(r[k],16384))||
      r.nativeWarped+r.nativeEth+r.nativeOther+r.unrecognized+s.orderRows>s.frames*128)return null;
    rowShapes={nativeWarped:r.nativeWarped,nativeEth:r.nativeEth,nativeOther:r.nativeOther,unrecognized:r.unrecognized};
  }
  const matches=[];
  for(const m of raw.matches){
    if(!object(m)||!statuses.has(m.status)||!chains.has(m.source)||!chains.has(m.destination)||m.source===m.destination)return null;
    const row={status:m.status,source:m.source,destination:m.destination};
    if(m.status==="matched"){
      if(!states.has(m.state)||typeof m.destinationReference!=="boolean"||!tokens.has(m.token)||(m.token!=="other"&&(["WPOND","WORMHOLE_PNDC"].includes(m.token)?m.destination!=="7565164":m.destination!=="1")))return null;
      row.state=m.state;row.destinationReference=m.destinationReference;row.token=m.token;
    }
    matches.push(row);
  }
  if(matches.filter(m=>m.status==="matched").length!==raw.matched)return null;
  return {version:1,observedAt:new Date(ms).toISOString(),transport:"confirmed",sample:{
    frames:s.frames,emptyFrames:s.emptyFrames,nonEmptyFrames:s.nonEmptyFrames,maxPoolSize:s.maxPoolSize,orderRows:s.orderRows,invalidRows:s.invalidRows,overflow:s.overflow,overflowFrames:s.overflowFrames,overflowRows:s.overflowRows,candidateCount:s.candidateCount,...(rowShapes?{rowShapes}:{})
  },matched:raw.matched,matches};
}
function buildCapture(previous,raw,now=Date.now()){
  const prev=object(previous)&&previous.version===1?previous:{};
  const current=normalizeObservation(raw,now);
  const old=k=>normalizeObservation(prev[k],now,true);
  const nonEmpty=o=>o?.sample?.nonEmptyFrames>0?o:null;
  const matched=o=>o?.matched>0?o:null;
  const choose=(a,b,newest=true)=>!a?b:!b?a:(newest?Date.parse(b.observedAt)>Date.parse(a.observedAt):Date.parse(b.observedAt)<Date.parse(a.observedAt))?b:a;
  const n=nonEmpty(current),m=matched(current);
  return {version:1,checkedAt:new Date(now).toISOString(),coverage:"HOURLY_SAMPLES_NOT_CONTINUOUS",state:!current?"UNAVAILABLE":current.sample.nonEmptyFrames>0?"NON_EMPTY_OBSERVED":current.sample.frames>0?"EMPTY_OBSERVED":"NO_POOL_FRAME",
    latest:current,lastObserved:choose(old("lastObserved"),current),
    firstNonEmpty:choose(nonEmpty(old("firstNonEmpty")),n,false),lastNonEmpty:choose(nonEmpty(old("lastNonEmpty")),n),
    firstDlnMatch:choose(matched(old("firstDlnMatch")),m,false),lastDlnMatch:choose(matched(old("lastDlnMatch")),m)};
}
async function captureBlockengine(previous,fetcher=fetch,now=()=>Date.now()){
  let raw=null;
  try{
    const response=await fetcher(ENDPOINT,{cache:"no-store",redirect:"error",signal:AbortSignal.timeout(25_000)});
    if(response.ok&&response.body){
      const reader=response.body.getReader(),decoder=new TextDecoder();let size=0,text="";
      try{
        for(;;){const {done,value}=await reader.read();if(done){raw=JSON.parse(text+decoder.decode());break;}size+=value.byteLength;if(size>32768){await reader.cancel();break;}text+=decoder.decode(value,{stream:true});}
      }finally{reader.releaseLock();}
    }
  }catch{/* Do not log raw messages or request details. */}
  return buildCapture(previous,raw,now());
}
module.exports={normalizeObservation,buildCapture,captureBlockengine};
