"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {analyzeMinerCohort}=require("../lib/miner-cohort-experiment");
function declareTests(test,assert,analyze){
 const cutoff="2026-12-29T23:00:00.000Z", checkedAt="2026-12-30T02:00:00.000Z", at="2026-12-30T00:00:00.000Z";
 const a="2".repeat(44),b="3".repeat(44),c="4".repeat(44),d="5".repeat(44);
 const distributor="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT",mint="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
 const sys="11111111111111111111111111111111",memo="MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
 function rec(wallet,s,when,kind="hashboost",lamports=10_000_000,slot=100){
  const signature=s.repeat(88),blockTime=Date.parse(when)/1000;
  const to=kind==="hashboost"?"4ngqDt821wV2CjxoZLCLcTAPZNt6ZqpswoqyQEztsU36":"4bTrXA7iNcqcXobcRkVMCF1f47dXn2vuRtDZYQQYRN2M";
  return {network:"solana-mainnet",ref:{signature,blockTime,slot,confirmationStatus:"finalized",err:null,memo:`[${kind==="hashboost"?18:17}] {"${kind}":true}`},transaction:{blockTime,slot,meta:{err:null},transaction:{signatures:[signature],message:{accountKeys:[{pubkey:wallet,signer:true}],instructions:[{programId:sys,parsed:{type:"transfer",info:{source:wallet,destination:to,lamports}}},{programId:memo,parsed:`{"${kind}":true}`}]}}}};
 }
 function payment(wallet,s,stamp=at,slot=200){const signature=s.repeat(88);return{kind:"EXTERNAL_OUT",sourceOwner:distributor,destinationOwner:wallet,id:signature+":0",signature,index:"0",slot,at:stamp,amountRaw:"500000000000"};}
 function state(rows=[payment(a,"A"),payment(b,"B")]){return{version:1,checkedAt,rewardsClaims:{version:1,scoreNeutral:true,scope:"CURRENT_DISTRIBUTOR_SPL_ACCOUNTS",distributor,mint,decimals:3,latest:{checkedAt},recentTransfers:rows}};}
 const first="2026-12-29T22:00:00.000Z",second="2026-12-29T22:15:00.000Z";
 const one=rec(a,"6",first),two=rec(a,"7",second), activation=rec(a,"8","2024-09-10T08:00:00.000Z","activate",1_000_000_000,1);
 const run=(records,chainState=state(),opts={})=>analyze({cutoff,checkedAt,chainState,records,...opts});
 test("prior selection and independent historical matching",()=>{const x=run([one,two,activation,rec(b,"9",first)]);assert.equal(x.selection.selectedWallets,1);assert.equal(x.selection.hashboostPayments,3);assert.equal(x.selection.selectedPayments,2);assert.equal(x.historical.recipientsWithPriorHashboost,2);assert.equal(x.historical.recipientsWithBoth,1);assert.equal(x.prospective.observedCohortRecipients,1);assert.equal(x.historical.totalWPONDRaw,"1000000000000");assert.equal(x.scoreNeutral,true);});
 test("strict cutoff prevents look-ahead and exact timestamp leakage",()=>{const x=run([one,rec(a,"7",cutoff),rec(a,"8",at)]);assert.equal(x.selection.selectedWallets,0);assert.equal(x.selection.hashboostPayments,1);});
 test("24h cutoff floor excludes old paid activity but retains historical relation",()=>{const x=run([rec(a,"6","2026-12-28T22:59:59.000Z"),activation]);assert.equal(x.selection.hashboostPayments,0);assert.equal(x.historical.recipientsWithBoth,1);});
 test("future, equal timestamp and non-earlier slot are not prior to payout",()=>{const x=run([rec(a,"6",at),rec(a,"7","2026-12-30T00:01:00.000Z","hashboost",1,201),rec(a,"8",first,"hashboost",1,200)]);assert.equal(x.historical.recipientsWithPriorHashboost,0);});
 test("duplicate is idempotent; conflicting transaction evidence rejected",()=>{assert.equal(run([one,one,two]).selection.hashboostPayments,2);const bad=rec(a,"6",first,"hashboost",20_000_000);const x=run([one,bad,two]);assert.equal(x.evidence.conflictingSignatures,1);assert.equal(x.selection.hashboostPayments,1);});
 test("failures, nonfinal references, wrong signature, wrong network, wrong destination and wrong signer are rejected",()=>{for(const mutate of [x=>x.transaction.meta.err={},x=>x.ref.confirmationStatus="confirmed",x=>x.transaction.transaction.signatures=["9".repeat(88)],x=>x.network="solana-devnet",x=>x.transaction.transaction.message.instructions[0].parsed.info.destination=b,x=>x.transaction.transaction.message.accountKeys[0].signer=false,x=>x.ref.memo=null]){const bad=JSON.parse(JSON.stringify(one));mutate(bad);assert.equal(run([bad]).evidence.invalidRecords,1);}});
 test("malformed conflicting entry invalidates its duplicate signature",()=>{const bad=JSON.parse(JSON.stringify(one));bad.transaction.meta.err={};const x=run([one,bad]);assert.equal(x.evidence.validatedProtocolTransactions,0);});
 test("unverified and conflicting distributor rows suppressed",()=>{const p=payment(a,"A"),x=run([one,two],state([p,{...p,amountRaw:"1"}, {...payment(b,"B"),sourceOwner:c}]));assert.equal(x.historical.verifiedTransferRows,0);assert.equal(x.evidence.conflictingTransferIds,2);assert.equal(x.evidence.invalidTransferRows,1);});
 test("report aggregate only, intentionally no rates or identifiers",()=>{const x=run([one,two,activation]);const serialized=JSON.stringify(x);for(const id of [a,b,one.ref.signature,payment(a,"A").signature])assert.ok(!serialized.includes(id));assert.equal(x.prospective.coverage,"BOUNDED_TRANSFERS_NO_OUTCOME_RATE");});
 test("payments before or exactly cutoff not prospective outcomes",()=>{const x=run([one,two],state([payment(a,"A",cutoff),payment(b,"B",first)]));assert.equal(x.prospective.observedPostCutoffTransferRows,0);});
 test("empty input is no observation, not confidence or eligibility",()=>{const x=run([]);assert.equal(x.selection.selectedWallets,0);assert.equal(x.historical.recipientsWithoutObservedPriorSignals,2);assert.equal(x.selection.coverage,"BOUNDED_INPUT_NOT_COMPLETE_24H");});
 test("invalid input fails closed",()=>{assert.throws(()=>run([],state(),{cutoff:"nonsense"}));assert.throws(()=>run([],{}));assert.throws(()=>run(new Array(3001).fill(null)));});
}
declareTests(test,assert,analyzeMinerCohort);
