"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {RECIPIENT,MEMO,SYSTEM,observe,empty,classify,isExactMemo}=require("../lib/hashboost-intelligence");
const NOW=1798316000, ALICE="A".repeat(44), BOB="B".repeat(44), OTHER="C".repeat(44);
const alphabet="123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const sig=n=>"2".repeat(85)+alphabet[Math.floor(n/58)]+alphabet[n%58];
const ref=(n,age=10,extra={})=>({signature:sig(n),slot:100+n,blockTime:NOW-age,err:null,confirmationStatus:"finalized",memo:'[18] {"hashboost":true}',...extra});
function tx(r,{source=ALICE,destination=RECIPIENT,lamports=1e7,memo='{"hashboost":true}',signer=true,...over}={}) {
 return {slot:r.slot,blockTime:r.blockTime,meta:{err:null},transaction:{signatures:[r.signature],message:{accountKeys:[{pubkey:source,signer}],instructions:[{programId:SYSTEM,parsed:{type:"transfer",info:{source,destination,lamports}}},{programId:[...MEMO][0],parsed:memo}]}},...over};
}
function mock(rows,details={}){const calls=[];return {calls,rpc:async(m,p)=>{calls.push([m,p]);if(m==="getSignaturesForAddress")return rows;if(m==="getTransaction"){if(details[p[0]] instanceof Error)throw details[p[0]];return details[p[0]]||tx(rows.find(r=>r.signature===p[0]));}throw Error("Unexpected method");}};}

test("only exact boolean memo and direct signed SOL payment to observed recipient count",()=>{
 const r=ref(3); assert.ok(classify(tx(r),r)); assert.equal(classify(tx(r,{destination:OTHER}),r),null); assert.equal(classify(tx(r,{memo:'{"hashboost":"true"}'}),r),null); assert.equal(classify(tx(r,{memo:'{"hashboost":false}'}),r),null); assert.equal(classify(tx(r,{signer:false}),r),null); assert.equal(classify(tx(r,{lamports:0}),r),null); assert.equal(isExactMemo('{"hashboost":true,"extra":1}'),false);
 const wrong=tx(r);wrong.transaction.message.instructions[1].programId=OTHER;assert.equal(classify(wrong,r),null);
 const duplicate=tx(r);duplicate.transaction.message.instructions.push(duplicate.transaction.message.instructions[0]);assert.equal(classify(duplicate,r),null);
 assert.throws(()=>classify(tx(r,{meta:{err:{InstructionError:[1,"x"]}}}),r)); assert.throws(()=>classify(tx(r,{slot:2}),r));
});
test("aggregates exact amounts, unique payer count and independent 1h, 6h, 24h windows; no raw payer or signature published",async()=>{
 const a=ref(3,100),b=ref(4,3700),c=ref(5,22000),d=ref(6,20,{err:{failed:true}}),e=ref(7,15,{memo:null});
 const m=mock([a,a,b,c,d,e],{[b.signature]:tx(b,{lamports:1e8}),[c.signature]:tx(c,{source:BOB,lamports:2e7})}); const s=await observe({rpc:m.rpc,now:NOW});
 assert.deepEqual(s.report.windows.map(w=>[w.hours,w.payments,w.uniquePayers,w.lamports]),[[1,1,1,"10000000"],[6,2,1,"110000000"],[24,3,2,"130000000"]]);
 assert.equal(s.report.status,"RECIPIENT_WINDOW_SCANNED");assert.equal(s.report.scoreNeutral,true);assert.equal(m.calls.filter(c=>c[0]==="getTransaction").length,3);
 assert.ok(!JSON.stringify(s).includes(ALICE));assert.ok(!JSON.stringify(s).includes(a.signature));
});
test("repeat snapshots do not double-count or repeat verified transaction detail requests",async()=>{
 const row=ref(3); const m=mock([row]); const a=await observe({rpc:m.rpc,now:NOW}); const n=mock([row]); const b=await observe({rpc:n.rpc,previous:a,now:NOW+10});assert.equal(b.report.windows[2].payments,1);assert.equal(n.calls.length,1);
});
test("failed detail remains unresolved and is retried; rejected memo never counted",async()=>{
 const a=ref(3),b=ref(4); const m=mock([a,b],{[a.signature]:Error("RPC"),[b.signature]:tx(b,{memo:'{}'})});const s=await observe({rpc:m.rpc,now:NOW});assert.equal(s.report.status,"PARTIAL");assert.equal(s.report.coverage.unresolved,1);assert.equal(s.report.windows[2].payments,0);
 const n=mock([a,b]);const next=await observe({rpc:n.rpc,previous:s,now:NOW+1});assert.equal(next.report.windows[2].payments,1);assert.equal(n.calls.filter(x=>x[0]==="getTransaction").length,1);
});
test("no provider or malformed response cannot report observed zero as complete",async()=>{
 const s=await observe({rpc:async()=>{throw Error("no provider")},now:NOW});assert.equal(s.report.status,"UNAVAILABLE");
 const m=mock([{...ref(3),blockTime:null}]);const n=await observe({rpc:m.rpc,now:NOW});assert.equal(n.report.status,"PARTIAL");assert.equal(n.report.coverage.invalid,1);
});
test("24h cache retention expires old observations; incoming confirmations remain observed minimums",async()=>{
 const a=ref(3,24*3600-1); const m=mock([a]); const s=await observe({rpc:m.rpc,now:NOW});const n=mock([]);const next=await observe({rpc:n.rpc,previous:s,now:NOW+2});assert.equal(next.records.length,0);assert.equal(next.report.windows[2].payments,0);
});
test("detail budget is bounded and unverified candidates are not counted",async()=>{
 const rows=Array.from({length:30},(_,i)=>ref(i+30));const m=mock(rows);const s=await observe({rpc:m.rpc,now:NOW});assert.equal(s.report.coverage.detailRequests,24);assert.equal(s.report.coverage.unresolved,6);assert.equal(s.report.status,"PARTIAL");assert.equal(s.report.windows[2].payments,24);
 const m2=mock(rows);const n=await observe({rpc:m2.rpc,previous:s,now:NOW+1});assert.equal(n.report.status,"RECIPIENT_WINDOW_SCANNED");assert.equal(n.report.windows[2].payments,30);assert.equal(m2.calls.filter(x=>x[0]==="getTransaction").length,6);
});
test("pagination stops after three pages and signals partial coverage",async()=>{
 let pages=0; const rpc=async(m,p)=>{assert.equal(m,"getSignaturesForAddress");pages++;if(pages>1)assert.ok(p[1].before);return Array.from({length:100},(_,i)=>ref(300+pages*100+i,100,{memo:null}));};const s=await observe({rpc,now:NOW});assert.equal(pages,3);assert.equal(s.report.status,"PARTIAL");assert.equal(s.report.coverage.windowBoundaryReached,false);
});
test("cache errors refuse reset; no global total or settlement claim",async()=>{
 await assert.rejects(observe({rpc:async()=>[],previous:{...empty(),records:[{key:"bad"}]},now:NOW})); const s=await observe({rpc:async()=>[],now:NOW});assert.equal(s.report.scope,"ONE_OBSERVED_RECIPIENT");assert.match(s.report.interpretation,/not all destinations/);
});
