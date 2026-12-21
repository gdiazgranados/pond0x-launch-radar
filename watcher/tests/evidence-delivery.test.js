"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {reserve,deliver,level,verifyPublished,crossOverlap}=require("../evidence-delivery");
const {evaluateEvidence}=require("../lib/evidence-events");
const now=Date.parse("2026-12-19T08:00:00Z"), iso=n=>new Date(n).toISOString();
const receipt={version:1,purpose:"TELEGRAM_TRANSPORT_TEST",status:"SENT",sentAt:iso(now-10000)};
const state={version:1,enabledAt:iso(now-5000),checkedAt:iso(now-5000),mode:"BASELINE",records:[]};
function event(kind="WEB_CHANGE",id="a".repeat(24)){
 const detailPath="/events/"+id;return {version:1,id,kind,observedAt:iso(now-1000),context:{claimsAvailable:"NOT_CONFIRMED"},decision:{eligible:true},delivery:{status:"OBSERVATION_ONLY"},detailPath,evidence:kind==="FUNDS_MOVEMENT"?{transfers:[{signature:"A".repeat(88)}]}:kind==="MONITORING_PROBLEM"?{issues:["missing"]}:{changes:[{before:0,after:1}]},message:"Observed evidence\nEvidence: https://pond0x-launch-radar.vercel.app"+detailPath};
}
const ledger=(...events)=>({version:1,generatedAt:iso(now),events});
const opts={state,receipt,run:"1-1",now,verify:async()=>true};
test("test receipt required and general transport starts quiet",async()=>{
 assert.equal(await reserve({...opts,receipt:null,ledger:ledger(event())}),null);
 const r=await reserve({...opts,state:null,ledger:ledger(event())});
 assert.equal(r.mode,"BASELINE");assert.equal(r.records.length,0);
});
test("fresh eligible evidence only, no heuristic critical",async()=>{
 const stale={...event("WEB_CHANGE","b".repeat(24)),observedAt:iso(now-10000000)};
 const ineligible={...event("FUNDS_MOVEMENT","c".repeat(24)),decision:{eligible:false}};
 const unknown=event("LAUNCH_IMMINENT","d".repeat(24));
 const actual=await reserve({...opts,ledger:ledger(event(),stale,ineligible,unknown)});
 assert.equal(actual.records.length,1);assert.equal(actual.records[0].level,"INFO");assert.equal(actual.records[0].status,"RESERVED");
 assert.equal(level(event("FUNDS_MOVEMENT")),"WARNING");assert.equal(level(event("MINER_SIGNAL_OBSERVED")),"WARNING");assert.equal(level(event("INFRASTRUCTURE_CHANGE")),"INFO");assert.equal(level(event("MINER_REVISION_CHANGED")),"INFO");
 assert.equal(level({...event("MINER_REVISION_CHANGED"),evidence:{changes:[]}}),null);
 assert.equal(level(unknown),null);
});
test("verify public detail before reserving and do not duplicate pending/uncertain",async()=>{
 let r=await reserve({...opts,ledger:ledger(event()),verify:async()=>false});assert.equal(r.records.length,0);assert.equal(r.mode,"WAITING_FOR_PUBLIC_EVIDENCE");
 r=await reserve({...opts,state:r,ledger:ledger(event())});assert.equal(r.records.length,1);
 r=await reserve({...opts,state:r,run:"2-1",ledger:ledger(event())});assert.equal(r.records.length,1);assert.equal(r.records[0].status,"UNCONFIRMED");
});
test("exact archive and public page required",async()=>{
 const e=event();
 let n=0;assert.equal(await verifyPublished(e,async()=>++n===1?{ok:true,json:async()=>e}:{ok:true,text:async()=>"Event "+e.id}),true);
 assert.equal(await verifyPublished(e,async()=>({ok:true,json:async()=>({...e,message:"other"})})),false);
});
test("cross-chain overlap suppressed only if all transfer references covered",async()=>{
 const e=event("FUNDS_MOVEMENT");
 const cross={deliveries:[{status:"SENT",events:[{route:"distributor",kind:"out",signature:"A".repeat(88)}]}]};
 assert.equal(crossOverlap(e,cross),true);
 const r=await reserve({...opts,cross,ledger:ledger(e)});assert.equal(r.records[0].status,"OVERLAP_CROSS_CHAIN");
 e.evidence.transfers.push({signature:"B".repeat(88)});assert.equal(crossOverlap(e,cross),false);
});
test("delivery only current reservation and Telegram acceptance tracked",async()=>{
 const r=await reserve({...opts,ledger:ledger(event())});
 let called=0;const f=async(_url,p)=>{called++;assert.match(JSON.parse(p.body).text,/POND0X RADAR — INFO/);return {ok:true,json:async()=>({ok:true,result:{message_id:99}})};};
 let sent=await deliver({state:r,run:"other",token:"fake",chat:"fake",fetcher:f});assert.equal(called,0);
 sent=await deliver({state:r,run:"1-1",token:"fake",chat:"fake",fetcher:f});assert.equal(sent.records[0].status,"SENT");
 await deliver({state:sent,run:"1-1",token:"fake",chat:"fake",fetcher:f});assert.equal(called,1);
 const uncertain=await deliver({state:r,run:"1-1",token:"fake",chat:"fake",fetcher:async()=>{throw Error("secret");}});
 assert.equal(uncertain.records[0].status,"UNCONFIRMED");assert.doesNotMatch(JSON.stringify(uncertain),/secret/);
});
function infra(ts,count,changes=[]){
 return {schemaVersion:1,checkedAt:iso(ts),baselineAt:iso(ts-60000),routes:[{route:"/mining",complete:true}],changes,miningCoverage:{observatory:{subscriptionConfirmed:true,generatedAt:iso(ts-100),status:count?"LIVE":"IDLE",observedMinerSignals:count}}};
}
test("comparable infrastructure change produces INFO without query strings or unverified migration",()=>{
 const sample=infra(now,0,[{route:"/mining",previousVersion:"xMiner v3.1",currentVersion:"xMiner v3.2",api:{added:["https://www.pond0x.com/api/mining/work","https://x.test/?secret=1"],removed:[]},sockets:{added:[],removed:[]}}]);
 const result=evaluateEvidence({infrastructure:sample,now});
 const e=result.events.find(x=>x.kind==="INFRASTRUCTURE_CHANGE");assert.ok(e);assert.equal(e.evidence.changes.length,1);assert.equal(level(e),"INFO");assert.doesNotMatch(JSON.stringify(e),/secret/);
 const retry=evaluateEvidence({infrastructure:sample,previous:result.state,now});assert.ok(!retry.events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"));
});
test("recognized miner transition only after comparable zero sample, not peer count",()=>{
 let a=evaluateEvidence({infrastructure:infra(now-60000,0),now:now-60000});
 let b=evaluateEvidence({infrastructure:infra(now,2),previous:a.state,now});
 const e=b.events.find(e=>e.kind==="MINER_SIGNAL_OBSERVED");assert.ok(e);assert.equal(level(e),"WARNING");assert.match(e.message,/not a verified miner count/);
 let c=evaluateEvidence({infrastructure:infra(now+60000,3),previous:b.state,now:now+60000});assert.ok(!c.events.some(e=>e.kind==="MINER_SIGNAL_OBSERVED"));
 assert.ok(!evaluateEvidence({infrastructure:infra(now,2),now}).events.some(e=>e.kind==="MINER_SIGNAL_OBSERVED"));
 assert.ok(!evaluateEvidence({infrastructure:infra(now-4*3600000,2),now,previous:a.state}).events.some(e=>e.kind==="MINER_SIGNAL_OBSERVED"));
});

test("endpoint flapping is suppressed; two complete comparable captures confirm change",()=>{
 const endpoint="https://www.pond0x.com/api/activity";
 const a=infra(now-60000,0,[{route:"/mining",api:{added:[endpoint],removed:[]}}]);
 a.routes[0].apiEndpoints=[endpoint];
 const first=evaluateEvidence({infrastructure:a,now:now-60000});
 assert.ok(!first.events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"));
 const b=infra(now,0);b.routes[0].apiEndpoints=[endpoint];
 const confirmed=evaluateEvidence({infrastructure:b,previous:first.state,now});
 assert.ok(confirmed.events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"&&e.evidence.changes[0].target.includes(endpoint)));
 const flap=infra(now,0,[{route:"/mining",api:{added:[],removed:[endpoint]}}]);flap.routes[0].apiEndpoints=[];
 assert.ok(!evaluateEvidence({infrastructure:flap,previous:first.state,now}).events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"));
 assert.ok(!evaluateEvidence({infrastructure:infra(now,0),previous:first.state,now}).events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"));
});
