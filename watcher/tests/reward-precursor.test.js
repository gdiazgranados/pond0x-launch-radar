"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {buildRewardPrecursor:build,decode}=require("../lib/reward-precursor");
const {transactions:txs}=require("./fixtures/reward-precursor-dec28");
const checkedAt="2026-12-28T12:07:00.000Z";
const run=(transactions=txs,options={})=>build({transactions,checkedAt,coverageComplete:true,...options});
test("historical replay links only the same owner and exact ATA; four transfers, one 10s match and one preparation",()=>{
 const r=run([...txs].reverse());
 const transfers=r.events.filter(e=>e.kind==="TRANSFER");
 assert.equal(transfers.length,4);
 assert.equal(transfers.reduce((n,e)=>n+BigInt(e.amountRaw),0n),2317920000000n);
 assert.equal(r.matched,1);assert.equal(r.prepared,1);
 assert.equal(r.correlations.find(x=>x.state==="TRANSFER_CONFIRMED").delaySeconds,10);
 assert.equal(r.correlations.find(x=>x.state==="TRANSFER_CONFIRMED").transfer.amountRaw,"563900000000");
 assert.equal(r.correlations.find(x=>x.state==="PREPARED").creation.tokenAccount,txs[5].instructions[0].accounts[1]);
 assert.equal(r.distributionState,"DISTRIBUTING_OBSERVED");assert.equal(r.scoreNeutral,true);
});
test("duplicate pages and overlapping sweeps are idempotent",()=>{
 const old=run();
 const next=run([...txs,...txs],{previous:old});
 assert.deepEqual(next,old);
});
test("pending events survive a later sweep, even if preparation is outside current provider sample",()=>{
 const old=run([txs[2]],{checkedAt:"2026-12-28T12:05:45.000Z"});
 const next=run([txs[3]],{previous:old,coverageComplete:false});
 assert.equal(next.matched,1);assert.equal(next.coverage,"PARTIAL");
});
test("partial reads never imply zero or settle a prepared record",()=>{
 const old=run([txs[5]]);
 const next=run([],{previous:old,coverageComplete:false,checkedAt:"2026-12-29T15:00:00.000Z"});
 assert.equal(next.prepared,1);assert.equal(next.matched,0);
 assert.equal(next.coverage,"PARTIAL");assert.equal(next.distributionState,"NO_RECENT_BURST_OBSERVED");
});
test("reject failures, unknown status, different payer, idempotent ATA and non-wPOND",()=>{
 for(const mutate of [
  t=>t.transactionError={InstructionError:[0,"failure"]},
  t=>delete t.transactionError,
  t=>t.feePayer=txs[0].tokenTransfers[0].toUserAccount,
  t=>t.instructions[0].data="2",
  t=>t.instructions[0].accounts[3]=txs[0].tokenTransfers[0].toUserAccount
 ]){const t=structuredClone(txs[2]);mutate(t);assert.equal(decode(t),null);}
});
test("reject different source, price pattern, inconsistent amount and missing inner instruction coverage",()=>{
 for(const mutate of [
  t=>t.instructions[2].accounts[0]=t.instructions[2].accounts[1],
  t=>t.instructions[1].data="1",
  t=>t.tokenTransfers[0].tokenAmount++,
  t=>delete t.instructions[2].innerInstructions,
  t=>t.tokenTransfers[0].fromUserAccount=t.tokenTransfers[0].toUserAccount
 ]){const t=structuredClone(txs[3]);mutate(t);assert.equal(decode(t),null);}
});
test("wrong owner, wrong ATA, earlier slot and ambiguous same slot cannot be linked",()=>{
 for(const mutate of [
  t=>t.tokenTransfers[0].toUserAccount=txs[0].tokenTransfers[0].toUserAccount,
  t=>{t.instructions[2].accounts[1]=txs[0].instructions[2].accounts[1];t.tokenTransfers[0].toTokenAccount=t.instructions[2].accounts[1]},
  t=>t.slot=txs[2].slot-1,
  t=>t.slot=txs[2].slot
 ]){const t=structuredClone(txs[3]);mutate(t);const r=run([txs[2],t]);assert.equal(r.matched,0);assert.equal(r.prepared,1);}
});
test("conflicting repeated signature is discarded with partial coverage",()=>{
 const t=structuredClone(txs[3]);t.timestamp++;
 const r=run([txs[2],txs[3],t]);
 assert.equal(r.matched,0);assert.equal(r.conflicts,1);assert.equal(r.coverage,"PARTIAL");
});
test("bounded expiration does not fabricate current activity or retain old outstanding preparation forever",()=>{
 const r=run([],{previous:run(),checkedAt:"2027-01-06T12:00:00.000Z"});
 assert.equal(r.events.length,0);assert.equal(r.prepared,0);assert.equal(r.distributionState,"NO_RECENT_BURST_OBSERVED");
});
test("a later creation supersedes unmatched earlier lifecycle; only new lifecycle can be linked",()=>{
 const t=structuredClone(txs[2]);t.signature=txs[5].signature;t.slot++;t.timestamp++;
 const r=run([txs[2],t,txs[3]]);
 assert.equal(r.matched,1);assert.equal(r.correlations.find(x=>x.state==="TRANSFER_CONFIRMED").delaySeconds,9);
 assert.equal(r.correlations.filter(x=>x.state==="SUPERSEDED").length,1);
});
test("future timestamps and wrong historical scope cannot produce events",()=>{
 const t=structuredClone(txs[5]);t.timestamp+=86400;
 assert.equal(run([t],{previous:{...run(),mint:"wrong"}}).events.length,0);
});
