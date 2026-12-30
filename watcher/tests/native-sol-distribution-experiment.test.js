"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { SYSTEM, SQUADS, SOURCE_CANDIDATES, analyzeNativeSol } = require("../lib/native-sol-distribution-experiment");
const vault = Object.keys(SOURCE_CANDIDATES)[0], other = Object.keys(SOURCE_CANDIDATES)[1];
const recipient = "A".repeat(44), sig = "B".repeat(88);
const ix = (source=vault,destination=recipient,lamports=5000000000) => ({
  programId:SYSTEM, parsed:{type:"transfer",info:{source,destination,lamports}}
});
function rec(){
  return {network:"solana-mainnet",ref:{signature:sig,slot:42,blockTime:100,err:null,confirmationStatus:"finalized"},
    transaction:{slot:42,blockTime:100,meta:{err:null,innerInstructions:[{index:0,instructions:[ix()]}]},
      transaction:{signatures:[sig],message:{accountKeys:[
        {pubkey:vault,signer:false,writable:true},{pubkey:recipient,signer:true,writable:true},
        {pubkey:other,signer:false,writable:true}
      ],instructions:[{programId:SQUADS,accounts:[],data:"test"}]}}}};
}
const run = (...records) => analyzeNativeSol({records,windowStart:90,checkedAt:110});
test("detects 5 SOL in inner Squads transfer, not a rewards claim",()=>{
  const r=run(rec()); assert.equal(r.events.length,1); assert.equal(r.events[0].id,sig+":0.0");
  assert.equal(r.events[0].execution,"SQUADS_CPI"); assert.equal(r.events[0].lamports,"5000000000");
  assert.equal(r.events[0].classification,"NATIVE_TRANSFER_PURPOSE_UNVERIFIED");
  assert.equal(r.bySourceRole.CLEAR_VAULT_CANDIDATE.externalLamports,"5000000000");
});
test("direct transfer requires signer",()=>{const x=rec();x.transaction.transaction.message.instructions=[ix()]; x.transaction.meta.innerInstructions=[];
  assert.equal(run(x).events.length,0);x.transaction.transaction.message.accountKeys[0].signer=true;
  assert.equal(run(x).events[0].execution,"DIRECT");});
test("reject failed or not finalized",()=>{const x=rec();x.ref.err={failed:true};assert.equal(run(x).events.length,0);
  const y=rec();y.ref.confirmationStatus="confirmed";assert.equal(run(y).events.length,0);});
test("reject wrong network, slot, signature and time",()=>{for(const mutate of [
  x=>x.network="solana-devnet",x=>x.transaction.slot=43,x=>x.transaction.transaction.signatures=["C".repeat(88)],
  x=>x.ref.blockTime=120,x=>x.transaction.blockTime=101]){const x=rec();mutate(x);assert.equal(run(x).events.length,0);}});
test("repeated identical records deduplicate",()=>{const r=run(rec(),rec());assert.equal(r.events.length,1);assert.equal(r.duplicateRecords,1);});
test("conflicting records invalidate signature irrespective of order",()=>{const x=rec(),y=rec();y.transaction.meta.innerInstructions[0].instructions=[ix(vault,recipient,6)];
  assert.equal(run(x,y).events.length,0);assert.equal(run(y,x).events.length,0);});
test("malformed copies invalidate signature",()=>{const x=rec(),y=rec();delete y.transaction.meta.innerInstructions;assert.equal(run(x,y).events.length,0);});
test("SPL transfers, account creation, and fees excluded",()=>{const x=rec();x.transaction.meta.innerInstructions[0].instructions=[
  {programId:"TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",parsed:{type:"transfer",info:{source:vault,destination:recipient,lamports:5}}},
  {programId:SYSTEM,parsed:{type:"createAccount",info:{source:vault,lamports:5}}}
  ];x.transaction.meta.fee=100;assert.equal(run(x).events.length,0);});
test("internal movements distinct from external",()=>{const x=rec();x.transaction.meta.innerInstructions[0].instructions=[ix(vault,other)];
  const r=run(x);assert.equal(r.events[0].kind,"TRACKED_TO_TRACKED");assert.equal(r.bySourceRole.CLEAR_VAULT_CANDIDATE.externalCount,0);});
test("reject invalid lamports and nonwritable accounts",()=>{for(const n of [-1,1.5,Number.MAX_SAFE_INTEGER+1,"5"]){
  const x=rec();x.transaction.meta.innerInstructions[0].instructions=[ix(vault,recipient,n)];assert.equal(run(x).events.length,0);}
  const y=rec();y.transaction.transaction.message.accountKeys[0].writable=false;assert.equal(run(y).events.length,0);});
test("reject duplicate/out-of-range inner groups and unparsed System instruction",()=>{const x=rec();x.transaction.meta.innerInstructions.push(x.transaction.meta.innerInstructions[0]);assert.equal(run(x).events.length,0);
  const y=rec();y.transaction.meta.innerInstructions[0].index=1;assert.equal(run(y).events.length,0);
  const z=rec();z.transaction.meta.innerInstructions[0].instructions=[{programId:SYSTEM,data:"abc"}];assert.equal(run(z).events.length,0);});
test("bounded input has no claim or score assertion",()=>{const r=run();assert.equal(r.coverage,"BOUNDED_INPUT_NOT_COMPLETE_HISTORY");assert.equal(r.purpose,"UNVERIFIED");assert.equal(r.scoreNeutral,true);
  assert.throws(()=>analyzeNativeSol({records:[],windowStart:110,checkedAt:90}));});
test("separate CPI indices do not collapse equal transfers",()=>{const x=rec();x.transaction.meta.innerInstructions[0].instructions=[ix(),ix()];const r=run(x);assert.equal(r.events.length,2);assert.equal(r.bySourceRole.CLEAR_VAULT_CANDIDATE.externalLamports,"10000000000");});
