"use strict";
const fs=require("node:fs");
const path=require("node:path");
const MAX_AGE=90*60*1000;
const EVENT_ID=/^[a-f0-9]{24}$/;
const SITE="https://pond0x-launch-radar.vercel.app";
const RAW="https://raw.githubusercontent.com/gdiazgranados/pond0x-launch-radar/radar-data/data";
const STATUSES=new Set(["RESERVED","SENT","REJECTED","UNCONFIRMED","NOT_SENT_MISSING_CREDENTIALS","OVERLAP_CROSS_CHAIN"]);
const LEVELS={BOOST_DISCOVERED:"INFO",BOOST_DEFINITION_CHANGED:"INFO",FUNCTIONAL_API_TRANSITION:"INFO",WEB_CHANGE:"INFO",FUNDS_MOVEMENT:"WARNING",MONITORING_PROBLEM:"WARNING",INFRASTRUCTURE_CHANGE:"INFO",MINER_SIGNAL_OBSERVED:"WARNING",MINER_REVISION_CHANGED:"INFO"};
const time=x=>typeof x==="string"?Date.parse(x):NaN;
const fresh=(v,now)=>Number.isFinite(time(v))&&time(v)<=now&&time(v)>now-MAX_AGE;
function read(file,fallback){
 try{return JSON.parse(fs.readFileSync(file,"utf8"));}catch(e){if(e.code==="ENOENT")return fallback;throw Error("Unreadable delivery input");}
}
function save(file,state){
 fs.mkdirSync(path.dirname(file),{recursive:true});
 fs.writeFileSync(file+".tmp",JSON.stringify(state,null,2)+"\n");
 fs.renameSync(file+".tmp",file);
}
function validReceipt(receipt,now){
 return receipt?.version===1&&receipt.purpose==="TELEGRAM_TRANSPORT_TEST"&&receipt.status==="SENT"&&Number.isFinite(time(receipt.sentAt))&&time(receipt.sentAt)<=now;
}
function validateState(state){
 if(state?.version!==1||!Number.isFinite(time(state.enabledAt))||!Array.isArray(state.records)||state.records.length>200||
  state.records.some(r=>!EVENT_ID.test(r.id)||!STATUSES.has(r.status)||!["INFO","WARNING"].includes(r.level)))throw Error("Invalid state; no reset");
 if(new Set(state.records.map(r=>r.id)).size!==state.records.length)throw Error("Duplicate event state");
 return state;
}
function level(event){
 if(event?.decision?.eligible!==true||event?.version!==1||event?.delivery?.status!=="OBSERVATION_ONLY"||!EVENT_ID.test(event.id||"")||
    event.detailPath!=="/events/"+event.id||typeof event.message!=="string"||!event.message.endsWith("Evidence: "+SITE+event.detailPath)||
    event.message.length>3800||event.context?.claimsAvailable!=="NOT_CONFIRMED")return null;
 if(["BOOST_DISCOVERED","BOOST_DEFINITION_CHANGED"].includes(event.kind)&&(event.evidence?.scoreNeutral!==true||!event.evidence?.boostTransitions?.length))return null;
 if(["BOOST_DISCOVERED","BOOST_DEFINITION_CHANGED","FUNCTIONAL_API_TRANSITION","WEB_CHANGE","INFRASTRUCTURE_CHANGE","MINER_SIGNAL_OBSERVED","MINER_REVISION_CHANGED"].includes(event.kind)&&!event.evidence?.changes?.length)return null;
 if(event.kind==="FUNDS_MOVEMENT"&&!event.evidence?.transfers?.length)return null;
 if(event.kind==="MONITORING_PROBLEM"&&!event.evidence?.issues?.length)return null;
 return Object.hasOwn(LEVELS,event.kind)?LEVELS[event.kind]:null;
}
// No speculative CRITICAL level: the current evaluator never proves launch or claim availability.
async function verifyPublished(event,fetcher=fetch){
 try{
  const raw=await fetcher(RAW+"/evidence-events/"+event.id+".json",{signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store"});
  if(!raw.ok)return false;
  const j=await raw.json();
  if(JSON.stringify(j)!==JSON.stringify(event))return false;
  const page=await fetcher(SITE+event.detailPath,{signal:AbortSignal.timeout(8000),redirect:"error",cache:"no-store"});
  if(!page.ok)return false;
  const html=await page.text();
  return html.includes('data-evidence-id="'+event.id+'"')||html.includes("Event "+event.id)||html.includes("<!-- -->"+event.id);
 }catch{return false;}
}
function crossOverlap(event,cross){
 if(event.kind!=="FUNDS_MOVEMENT")return false;
 const seen=new Set();
 for(const d of cross?.deliveries||[]){
  if(!["RESERVED","SENT","UNCONFIRMED"].includes(d.status))continue;
  for(const e of d.events||[])if(e.route==="distributor"&&["in","out","internal"].includes(e.kind))seen.add(e.signature);
 }
 const transfers=event.evidence.transfers||[];
 return transfers.length>0&&transfers.every(t=>seen.has(t.signature));
}
async function reserve({state,receipt,ledger,cross,run,now=Date.now(),verify=verifyPublished}){
 // The one-time test receipt gates all general evidence transport.
 if(!validReceipt(receipt,now))return null;
 const at=new Date(now).toISOString();
 if(!state)return {version:1,enabledAt:at,checkedAt:at,mode:"BASELINE",records:[]};
 validateState(state);
 const next=structuredClone(state);
 next.checkedAt=at;
 for(const record of next.records)if(record.status==="RESERVED")record.status="UNCONFIRMED";
 if(ledger?.version!==1||!fresh(ledger.generatedAt,now)||!Array.isArray(ledger.events)){next.mode="EVIDENCE_UNAVAILABLE";return next;}
 next.mode="ACTIVE";
 const seen=new Set(next.records.map(r=>r.id));
 // Only fresh future evidence after initial activation, never replay the observation backlog.
 const candidates=ledger.events.filter(e=>level(e)&&fresh(e.observedAt,now)&&time(e.observedAt)>time(next.enabledAt)&&!seen.has(e.id)).sort((a,b)=>time(a.observedAt)-time(b.observedAt));
 let attempts=0;
 for(const event of candidates){
  if(attempts>=5)break; // cap outgoing attempts per hourly sweep.
  const sev=level(event);
  if(seen.has(event.id))continue;
  const record={id:event.id,kind:event.kind,level:sev,run,observedAt:event.observedAt,updatedAt:at};
  if(crossOverlap(event,cross)){
   next.records.push({...record,status:"OVERLAP_CROSS_CHAIN"});seen.add(event.id);continue;
  }
  // Check the already-published immutable event and its public detail page before reserving.
  attempts++;
  if(!await verify(event)){next.mode="WAITING_FOR_PUBLIC_EVIDENCE";continue;}
  const message="POND0X RADAR — "+sev+"\n"+event.message;
  next.records.push({...record,status:"RESERVED",message});seen.add(event.id);
 }
 next.records=next.records.slice(-200);
 return next;
}
async function deliver({state,run,token,chat,fetcher=fetch}){
 validateState(state);
 const result=structuredClone(state);
 for(const record of result.records.filter(r=>r.run===run&&r.status==="RESERVED")){
  if(!token||!chat)record.status="NOT_SENT_MISSING_CREDENTIALS";
  else {
   try{
    const response=await fetcher("https://api.telegram.org/bot"+token+"/sendMessage",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({chat_id:chat,text:record.message,link_preview_options:{is_disabled:true}}),signal:AbortSignal.timeout(12000),redirect:"error"});
    const payload=await response.json();
    if(response.ok&&payload.ok===true&&Number.isSafeInteger(payload.result?.message_id)){record.status="SENT";record.sentAt=new Date().toISOString();}
    else record.status=response.status>=400&&response.status<500?"REJECTED":"UNCONFIRMED";
   }catch{record.status="UNCONFIRMED";}
  }
  record.updatedAt=new Date().toISOString();
 }
 return result;
}
async function main(){
 const [mode,dir]=process.argv.slice(2);
 const run=process.env.GITHUB_RUN_ID+"-"+process.env.GITHUB_RUN_ATTEMPT;
 if(!dir||!/^(\d+)-(\d+)$/.test(run))throw Error("Expected GitHub run");
 const file=path.join(dir,"evidence-delivery-state.json");
 const receipt=read(path.join(dir,"telegram-delivery-test.json"),null);
 if(!validReceipt(receipt,Date.now())){console.log("General alerts gated: no confirmed test receipt");return;}
 const state=read(file,null);
 if(mode==="reserve"){
  const next=await reserve({state,receipt,ledger:read(path.join(dir,"evidence-ledger.json"),null),cross:read(path.join(dir,"cross-chain-reactivation.json"),null),run});
  if(next){save(file,next);console.log("General evidence transport",next.mode,"reserved",next.records.filter(r=>r.run===run&&r.status==="RESERVED").length);}
 }else if(mode==="deliver"){
  if(!state)return;
  const next=await deliver({state,run,token:process.env.TELEGRAM_TOKEN,chat:process.env.TELEGRAM_CHAT_ID});
  save(file,next);console.log("General evidence delivery outcomes",JSON.stringify(next.records.filter(r=>r.run===run).map(r=>({id:r.id,status:r.status}))));
 }else throw Error("Unknown mode");
}
if(require.main===module)main().catch(()=>{console.error("General evidence delivery failed; no automatic unsafe retry");process.exitCode=1});
module.exports={reserve,deliver,level,validReceipt,validateState,verifyPublished,crossOverlap};
