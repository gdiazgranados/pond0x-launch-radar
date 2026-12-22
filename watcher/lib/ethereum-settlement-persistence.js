"use strict";
// Research-only persisted cursor protocol. No scheduler, provider secret, alerts, or production writes.
const {randomUUID}=require("node:crypto");
const {PNDC,RECEIVER}=require("./mining-settlement");
const {trackEthereumReceiver,readCheckpoint,MAX_CU,MAX_BLOCKS,MAX_CALLS}=require("./ethereum-settlement-tracker");
const BUDGET_CU=5_000_000, ROLLING_MS=31*86400000, LEASE_MS=5*60000, FRESH_MS=90*60000, MAX_RESERVATIONS=Math.floor(BUDGET_CU/MAX_CU);
const SCOPE={version:1,chain:"ethereum",token:PNDC,receiver:RECEIVER};
const count=v=>Number.isSafeInteger(v)&&v>=0;
const uuid=v=>typeof v==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(v);
const check=(ok)=>{if(!ok)throw Error("Invalid settlement persisted state");};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const iso=n=>new Date(n).toISOString();
const unknown=(at,status)=>({at,status,current:"UNKNOWN",fromExclusive:null,toInclusive:null,coveredBlocks:null,finalized:null,count:null,rpcCalls:null});
function validTime(n,now){return count(n)&&n<=now;}
function cleanEvidence(e,cp,clock){
 check(e&&validTime(e.at,clock)&&["PENDING","BASELINE","NO_NEW_FINALIZED_BLOCKS","COVERED","BACKLOG","UNAVAILABLE_OR_INCOMPLETE"].includes(e.status));
 check(e.rpcCalls===null||(count(e.rpcCalls)&&e.rpcCalls<=MAX_CALLS));
 const row=unknown(e.at,e.status);
 if(e.status==="PENDING"){
   check(e.current==="UNKNOWN"&&e.count===null&&e.rpcCalls===null);return row;
 }
 if(e.status==="UNAVAILABLE_OR_INCOMPLETE"){
   check(e.current==="UNKNOWN"&&e.count===null);return {...row,rpcCalls:e.rpcCalls};
 }
 check(cp&&count(e.rpcCalls)&&count(e.finalized)&&e.finalized>=cp.cursor);
 if(e.status==="BASELINE"||e.status==="NO_NEW_FINALIZED_BLOCKS"){
   check(e.current==="UNKNOWN"&&e.count===null&&e.finalized===cp.cursor);return {...row,finalized:e.finalized,rpcCalls:e.rpcCalls};
 }
 check(count(e.fromExclusive)&&e.toInclusive===cp.cursor&&e.toInclusive>e.fromExclusive&&e.coveredBlocks===e.toInclusive-e.fromExclusive&&e.coveredBlocks<=MAX_BLOCKS&&count(e.count)&&e.count<=8);
 const caughtUp=e.status==="COVERED";
 check(caughtUp===(e.finalized===cp.cursor)&&e.current===(caughtUp?(e.count===0?"COVERED_ZERO":"OBSERVED"):"UNKNOWN"));
 return {...row,current:e.current,fromExclusive:e.fromExclusive,toInclusive:e.toInclusive,coveredBlocks:e.coveredBlocks,finalized:e.finalized,count:e.count,rpcCalls:e.rpcCalls};
}
function decodeState(raw,now){
 check(count(now));
 if(raw===null)return {...SCOPE,checkpoint:null,reservations:[],active:null,evidence:null};
 check(raw&&raw.version===1&&raw.chain===SCOPE.chain&&raw.token===PNDC&&raw.receiver===RECEIVER&&Array.isArray(raw.reservations)&&raw.reservations.length<=MAX_RESERVATIONS);
 const checkpoint=readCheckpoint(raw.checkpoint);
 const seen=new Set();let last=-1;
 const reservations=raw.reservations.map(r=>{check(r&&uuid(r.id)&&!seen.has(r.id)&&validTime(r.at,now)&&r.at>=last);seen.add(r.id);last=r.at;return {id:r.id,at:r.at};});
 let active=null;
 if(raw.active!==null){
   const a=raw.active;check(a&&uuid(a.id)&&validTime(a.at,now)&&a.expiresAt===a.at+LEASE_MS&&reservations.some(r=>r.id===a.id&&r.at===a.at));active={id:a.id,at:a.at,expiresAt:a.expiresAt};
 }
 const evidence=raw.evidence===null?null:cleanEvidence(raw.evidence,checkpoint,now);
 // A persisted document must contain a reservation and an explicit newest attempt marker.
 check(reservations.length>0&&evidence&&evidence.at===last&&((evidence.status==="PENDING")===!!active)&&(!active||active.id===reservations.at(-1).id));
 check(checkpoint!==null||evidence.status==="PENDING"||evidence.status==="UNAVAILABLE_OR_INCOMPLETE");
 return {...SCOPE,checkpoint,reservations,active,evidence};
}
function publicView(raw,now=Date.now()){
 try{
   const s=decodeState(raw,now),e=s.evidence;
   const reserved=s.reservations.filter(x=>now-x.at<ROLLING_MS).length*MAX_CU;
   const current=e&&e.status==="COVERED"&&!s.active&&now-e.at<=FRESH_MS?e.current:"UNKNOWN";
   return {...SCOPE,settlement:"UNVERIFIED",scoreNeutral:true,current,count:current==="UNKNOWN"?null:e.count,observedAt:e?iso(e.at):null,
      fromExclusive:current==="UNKNOWN"?null:e.fromExclusive,toInclusive:current==="UNKNOWN"?null:e.toInclusive,
      reservedCu:reserved,budgetCu:BUDGET_CU,budgetWindowDays:31};
 }catch{return {...SCOPE,settlement:"UNVERIFIED",scoreNeutral:true,current:"UNKNOWN",count:null,observedAt:null,fromExclusive:null,toInclusive:null,reservedCu:null,budgetCu:BUDGET_CU,budgetWindowDays:31};}
}
function reserve(s,id,now){
 const reservations=s.reservations.filter(x=>now-x.at<ROLLING_MS);
 if(s.active&&now<s.active.expiresAt)return {status:"BUSY"};
 if(reservations.some(x=>x.id===id))return {status:"ALREADY_RESERVED"};
 if(reservations.length>=MAX_RESERVATIONS)return {status:"BUDGET_EXHAUSTED"};
 return {status:"RESERVED",state:{...SCOPE,checkpoint:s.checkpoint,reservations:[...reservations,{id,at:now}],active:{id,at:now,expiresAt:now+LEASE_MS},evidence:unknown(now,"PENDING")}};
}
function summarize(result,prior,at,now){
 try{
   const e=result?.evidence;
   check(e&&e.chain==="ethereum"&&e.token===PNDC&&e.receiver===RECEIVER&&e.settlement==="UNVERIFIED"&&e.scoreNeutral===true&&e.observedAt===iso(at)&&count(e.rpcCalls)&&e.rpcCalls<=MAX_CALLS);
   const cp=readCheckpoint(result.checkpoint);
   if(e.status==="UNAVAILABLE_OR_INCOMPLETE"){check(same(cp,prior));return {checkpoint:prior,evidence:{...unknown(at,e.status),rpcCalls:e.rpcCalls}};}
   if(e.status==="BASELINE")check(!prior);
   else if(e.status==="NO_NEW_FINALIZED_BLOCKS")check(same(cp,prior));
   else{
     check(prior&&e.fromExclusive===prior.cursor&&Array.isArray(e.events)&&e.events.length===e.count&&e.events.every(x=>x?.verification==="RECEIPT_AND_CANONICAL_BLOCK"&&count(x.block)&&x.block>prior.cursor&&x.block<=cp.cursor&&typeof x.tx==="string"&&/^0x[0-9a-f]{64}$/.test(x.tx)&&count(x.logIndex)));
     check(new Set(e.events.map(x=>x.tx+":"+x.logIndex)).size===e.events.length);
   }
   return {checkpoint:cp,evidence:cleanEvidence({at,status:e.status,current:e.current,fromExclusive:e.fromExclusive,toInclusive:e.toInclusive,coveredBlocks:e.coveredBlocks,finalized:e.finalized,count:e.count,rpcCalls:e.rpcCalls},cp,now)};
 }catch{return {checkpoint:prior,evidence:unknown(at,"UNAVAILABLE_OR_INCOMPLETE")};}
}
// Store contract: read -> {revision,value}; CAS false only on conflict, throw on unknown outcome.
// Reserving is durable BEFORE any RPC. Reservation is never refunded, even on failure/crash.
async function runPersistentTracker({store,rpc,clock=Date.now,attemptId=randomUUID(),maxBlocks=MAX_BLOCKS}){
 check(uuid(attemptId)&&count(maxBlocks)&&maxBlocks>=1&&maxBlocks<=MAX_BLOCKS);
 let reserved=null;
 for(let i=0;i<3;i++){
  const now=clock(),{revision,value}=await store.read();
  const s=decodeState(value,now),r=reserve(s,attemptId,now);
  if(r.status!=="RESERVED")return {status:r.status,public:publicView(value,now)};
  if(await store.cas(revision,r.state)){reserved=r.state;break;}
 }
 if(!reserved)return {status:"RESERVATION_CONFLICT",public:null};
 const at=reserved.active.at;
 // No RPC if a slow publication already used up the lease.
 let result;
 if(clock()<reserved.active.expiresAt&&clock()>=at){
   try{result=await trackEthereumReceiver(async(method,params)=>{
     const now=clock();check(now>=at&&now<reserved.active.expiresAt);
     return rpc(method,params);
   },{checkpoint:reserved.checkpoint,now:at,maxBlocks});}catch{}
 }
 for(let i=0;i<3;i++){
  const now=clock(),{revision,value}=await store.read(),s=decodeState(value,now);
  if(!s.active||s.active.id!==attemptId||s.active.at!==at||now>=s.active.expiresAt||!same(s.checkpoint,reserved.checkpoint))
    return {status:"LEASE_LOST",public:publicView(value,now)};
  const update=summarize(result,s.checkpoint,at,now);
  const next={...s,...update,active:null};
  if(await store.cas(revision,next))return {status:"COMMITTED",public:publicView(next,now),outcome:next.evidence.status};
 }
 return {status:"PUBLISH_CONFLICT",public:null};
}
module.exports={runPersistentTracker,publicView,decodeState,BUDGET_CU,ROLLING_MS,LEASE_MS,MAX_RESERVATIONS};

