"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {analyzeClaimPriority:analyze}=require("../lib/claim-priority-experiment");
const distributor="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
const mint="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
// Synthetic observations, no real health or priority claims about these fixtures.
const recipient="2".repeat(44),other="3".repeat(44),signature="4".repeat(88);
const checkedAt="2026-12-29T17:00:00.000Z";
const at="2026-12-29T16:59:00.000Z";
const id=signature+":2";
const transfer={id,signature,index:"2",slot:123456,at,kind:"EXTERNAL_OUT",amountRaw:"563900000000",sourceOwner:distributor,destinationOwner:recipient};
const chainState={version:1,checkedAt,rewardsClaims:{version:1,scoreNeutral:true,scope:"CURRENT_DISTRIBUTOR_SPL_ACCOUNTS",distributor,mint,decimals:3,latest:{checkedAt},recentTransfers:[transfer]}};
const obs={wallet:recipient,source:"OWNER_PROVIDED",observedAt:"2026-12-29T16:58:40.000Z",sourceAsOf:"2026-12-29T16:58:39.000Z",stats:{priority:77,health:7,in_mempool:697,sent:11,drift_risk:318}};
const run=(observations=[obs],options={})=>analyze({chainState,observations,consentedWallets:[recipient],...options});
test("strict same owner capture before transfer; no payout inference or wallet in report",()=>{
 const r=run();assert.equal(r.trackedExternalTransfers,1);assert.equal(r.priorCaptures,1);assert.equal(r.rows[0].leadMs,20000);assert.equal(r.rows[0].stats.priority,77);assert.equal(r.totalWPONDRaw,"563900000000");assert.equal(r.priorWithSourceTimestamp,1);assert.ok(!JSON.stringify(r).includes(recipient));assert.equal(r.scoreNeutral,true);
});
test("a post-payment or equal timestamp value cannot be backdated",()=>{
 for(const observedAt of [at,"2026-12-29T16:59:10.000Z"]){
  const r=run([{...obs,observedAt,sourceAsOf:null}]);assert.equal(r.priorCaptures,0);assert.equal(r.rows[0].state,"NO_STRICTLY_PRIOR_CAPTURE");
 }
});
test("older observations cannot provide a five-minute prior sample",()=>{
 const r=run([{...obs,observedAt:"2026-12-29T16:53:59.000Z",sourceAsOf:null}]);assert.equal(r.rows[0].state,"PRIOR_CAPTURE_OUTSIDE_WINDOW");assert.equal(r.priorCaptures,0);
});
test("provided old source time is separately rejected; missing source time not called validated",()=>{
 const stale=run([{...obs,sourceAsOf:"2026-12-29T16:53:59.000Z"}]);assert.equal(stale.rows[0].state,"SOURCE_TIMESTAMP_OUTSIDE_WINDOW");
 const missing=run([{...obs,sourceAsOf:null}]);assert.equal(missing.priorCaptures,1);assert.equal(missing.priorWithSourceTimestamp,0);
});
test("wallet not opted in and other wallet never match",()=>{
 const r=run([obs],{consentedWallets:[]});assert.equal(r.rows[0].state,"NOT_OPTED_IN");assert.equal(r.discardedObservations,1);
 const q=run([{...obs,wallet:other}],{consentedWallets:[recipient,other]});assert.equal(q.rows[0].state,"NO_CAPTURE");
});
test("conflicting capture at same timestamp does not silently select a priority",()=>{
 const r=run([obs,{...obs,stats:{...obs.stats,priority:99}}]);assert.equal(r.rows[0].state,"CONFLICTING_PRIOR_CAPTURE");assert.equal(r.priorCaptures,0);
});
test("selects latest strict prior capture; duplicates are idempotent",()=>{
 const earlier={...obs,observedAt:"2026-12-29T16:58:30.000Z",sourceAsOf:null,stats:{priority:20}};
 const r=run([obs,obs,earlier]);assert.equal(r.rows[0].stats.priority,77);assert.equal(r.priorCaptures,1);
});
test("malformed stats, source and future captures are discarded",()=>{
 for(const bad of [{...obs,source:"API_SCRAPE"},{...obs,stats:{priority:101}},{...obs,stats:{priority:80,sent:-1}},{...obs,sourceAsOf:"2026-12-29T16:59:01.000Z"},{...obs,observedAt:"2026-12-29T17:00:01.000Z"}]){
  const r=run([bad]);assert.equal(r.rows[0].state,"NO_CAPTURE");assert.equal(r.discardedObservations,1);
 }
});
test("only validated external distributor rows; deduplicated and conflicts fail closed",()=>{
 const r=run([obs],{chainState:{...chainState,rewardsClaims:{...chainState.rewardsClaims,recentTransfers:[transfer,transfer,{...transfer,kind:"INBOUND"}]}}});assert.equal(r.trackedExternalTransfers,1);
 const bad=run([obs],{chainState:{...chainState,rewardsClaims:{...chainState.rewardsClaims,recentTransfers:[transfer,{...transfer,amountRaw:"1"}]}}});assert.equal(bad.trackedExternalTransfers,0);assert.equal(bad.conflictingTransferIds,1);
});
test("unknown chain source and unbounded input rejected",()=>{
 assert.throws(()=>run([obs],{chainState:{...chainState,rewardsClaims:{...chainState.rewardsClaims,mint:other}}}),/INVALID_DISTRIBUTOR_EVIDENCE/);
 assert.throws(()=>run([],{consentedWallets:[123]}),/INVALID_LOCAL_COHORT/);
});
test("empty opt-in capture set does not guess priority or make an absence-of-payment conclusion",()=>{
 const r=run([],{consentedWallets:[]});assert.equal(r.priorCaptures,0);assert.equal(r.trackedExternalTransfers,1);assert.equal(r.rows[0].stats,undefined);assert.match(r.interpretation,/No eligibility/);
});

test("sub-second lead is ambiguous with chain block-time resolution",()=>{
 const r=run([{...obs,observedAt:"2026-12-29T16:58:59.999Z",sourceAsOf:null}]);
 assert.equal(r.rows[0].state,"TIMESTAMP_GRANULARITY_AMBIGUOUS");assert.equal(r.priorCaptures,0);
});
