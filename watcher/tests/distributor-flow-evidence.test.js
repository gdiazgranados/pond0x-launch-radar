"use strict";
const {test}=require("node:test");const assert=require("node:assert/strict");
const {DISTRIBUTOR,MINT,REWARD,SPL,readReserve,decodeTransfers,aggregate,buildObservation}=require("../lib/distributor-flow-evidence");
const {A,emptyState,observe,makeMessage}=require("../cross-chain-reactivation");
const {projectRewardsClaims,formatWPOND}=require("../../app/lib/rewards-claims.ts");
const token="B".repeat(44), external="C".repeat(44), ext2="D".repeat(44), otherToken="E".repeat(44), owner="F".repeat(44), owner2="G".repeat(44), rewardToken="H".repeat(44), innerToken="J".repeat(44), sig="K".repeat(88);
const now="2026-12-27T20:36:27.229Z",next="2026-12-27T21:36:27.229Z",third="2026-12-27T22:36:27.229Z";
const ref={signature:sig,position:101};
const keys=[token,external,ext2,rewardToken,innerToken,otherToken];
const facts=[DISTRIBUTOR,owner,owner2,REWARD,DISTRIBUTOR,owner].map((o,accountIndex)=>({accountIndex,owner:o,mint:accountIndex===5?A.wormholeMint:MINT,programId:SPL,uiTokenAmount:{decimals:3}}));
const tr=(source,destination,amount,type="transfer",mint=MINT,decimals=3)=>({programId:SPL,parsed:{type,info:{source,destination,...(type==="transfer"?{amount}:{mint,tokenAmount:{amount,decimals}})}}});
const tx=(instructions,innerInstructions=[],post=facts)=>({slot:101,blockTime:1798400000,transaction:{signatures:[sig],message:{instructions,accountKeys:keys.map(pubkey=>({pubkey}))}},meta:{err:null,innerInstructions,preTokenBalances:facts,postTokenBalances:post}});
const reserve=(slot,amount,accounts=[token])=>({slot,raw:amount,accounts});
const row=(slot,amount)=>({context:{slot},value:[{pubkey:token,account:{owner:SPL,data:{parsed:{info:{mint:MINT,owner:DISTRIBUTOR,tokenAmount:{amount,decimals:3}}}}}}]});
const build=(opts={})=>buildObservation({now,prior:100,position:110,status:"COVERED",reserve:reserve(110,"100"),parts:[],refCount:0,...opts});
test("exact raw amounts beyond JS safe integer and distinct same-amount instructions",()=>{
 const d=decodeTransfers(tx([tr(token,external,"9007199254740993"),tr(token,external,"9007199254740993"),tr(token,ext2,"1000","transferChecked")],[{index:0,instructions:[tr(external,token,"500"),tr(token,innerToken,"20"),tr(token,rewardToken,"7")]}]),ref,[token]);
 assert.equal(d.unresolved,0);assert.equal(d.rows.length,6);const a=aggregate([d,d]);assert.equal(a.counts.verified,6);assert.equal(a.counts.outbound,4);assert.equal(a.counts.uniqueExternalOwners,2);assert.equal(a.amounts.inbound,"500");assert.equal(a.amounts.outbound,"18014398509482993");assert.equal(a.amounts.internal,"20");assert.equal(a.amounts.rewardWallet,"7");assert.equal(new Set(a.rows.map(r=>r.id)).size,6);assert.ok(a.rows.some(r=>r.id.endsWith(":0.0")));
});
test("wrong mint, unknown owner, bad decimals and numeric amount cannot count as reward",()=>{
 const post=facts.map(b=>b.accountIndex===2?{...b,owner:owner}:b);
 const d=decodeTransfers(tx([tr(token,otherToken,"1"),tr(token,ext2,"2"),tr(token,external,"3","transferChecked",MINT,8),tr(token,external,10),tr(external,token,"55")],[],post),ref,[token]);
 assert.equal(d.rows.length,1);assert.equal(d.unresolved,4);assert.equal(d.rows[0].kind,"INBOUND");
});
test("unavailable token metadata, failed transaction and wrong signature never prove zero",()=>{
 const a=tx([tr(token,external,"1")]);delete a.meta.preTokenBalances;assert.ok(decodeTransfers(a,ref,[token]).unresolved>0);a.meta.err={err:true};assert.equal(decodeTransfers(a,ref,[token]).rows.length,0);const b=tx([tr(token,external,"1")]);b.transaction.signatures=["Z".repeat(88)];assert.equal(decodeTransfers(b,ref,[token]).unresolved,1);
});
test("ownership-affecting instruction makes relevant transfer unresolved",()=>{
 const a=decodeTransfers(tx([tr(token,external,"1"),{programId:SPL,parsed:{type:"setAuthority",info:{account:external}}}]),ref,[token]);assert.equal(a.rows.length,0);assert.ok(a.unresolved>0);
});
test("exact finalized reserve rejects malformed amount or decimals",()=>{
 assert.deepEqual(readReserve(row(101,"55944620075000"),[token]),reserve(101,"55944620075000"));assert.equal(readReserve(row(101,10),[token]),null);const r=row(101,"1");r.value[0].account.data.parsed.info.tokenAmount.decimals=8;assert.equal(readReserve(r,[token]),null);
});
test("baseline and missing prior account set never display zero as covered",()=>{
 const b=build({prior:null,status:"BASELINE"});assert.equal(b.latest.coverage,"BASELINE");assert.equal(b.latest.amounts,null);const p=build();assert.equal(p.latest.coverage,"PARTIAL");assert.ok(p.latest.issues.includes("ACCOUNT_SET_OR_PRIOR_RESERVE_UNKNOWN"));
});
test("covered next sweep reconciles reserve and records outbound immediately",()=>{
 const b=build({prior:null,status:"BASELINE",reserve:reserve(100,"1000"),position:100});const d=decodeTransfers(tx([tr(token,external,"100"),tr(token,ext2,"200")]),ref,[token]);const v=build({previous:b,now:next,prior:100,position:110,reserve:reserve(110,"700"),parts:[d],refCount:1});assert.equal(v.latest.coverage,"COVERED_CURRENT_ACCOUNTS");assert.equal(v.latest.deltaRaw,"-300");assert.deepEqual(v.latest.flags,["OUTBOUND_OBSERVED","MULTIPLE_EXTERNAL_OWNERS","RESERVE_DECREASE_OBSERVED"]);assert.equal(v.latest.counts.uniqueExternalOwners,2);assert.equal(v.recentTransfers.length,2);
 const quiet=build({previous:v,now:third,prior:110,position:120,reserve:reserve(120,"700")});assert.equal(quiet.latest.coverage,"COVERED_CURRENT_ACCOUNTS");assert.equal(quiet.latest.amounts.outbound,"0");assert.equal(quiet.recentTransfers.length,2);
});
test("mismatch, account-set change, and failed scan are distinct from covered quiet",()=>{
 const b=build({prior:null,status:"BASELINE",reserve:reserve(100,"1000"),position:100});const v=build({previous:b,now:next,reserve:reserve(110,"900")});assert.equal(v.latest.coverage,"PARTIAL");assert.ok(v.latest.issues.includes("BALANCE_NOT_RECONCILED"));const changed=build({previous:b,now:next,reserve:reserve(110,"1000",[innerToken])});assert.equal(changed.latest.coverage,"PARTIAL");const f=build({previous:v,now:third,status:"UNAVAILABLE_OR_INCOMPLETE",position:null,reserve:null});assert.equal(f.latest.coverage,"UNAVAILABLE");assert.equal(f.latest.amounts,null);assert.equal(f.latest.counts,null);
});
test("flow caps and conflicting duplicate rows cannot become a covered total",()=>{
 const d=decodeTransfers(tx([tr(token,external,"10")]),ref,[token]);const bad=structuredClone(d);bad.rows[0].amountRaw="11";const a=aggregate([d,bad,d]);assert.equal(a.rows.length,0);assert.equal(a.unresolved,1);
 const p=aggregate(Array.from({length:257},(_,i)=>({rows:[{...d.rows[0],id:`${sig}:${i}`}],unresolved:0,nonTransfer:0,overflow:false})));assert.equal(p.counts.verified,256);assert.equal(p.overflow,true);
});
test("producer reuses existing finalized RPC calls and preserves legacy message",async()=>{
 let calls=[];const eth=async(m)=>m==="eth_chainId"?"0x1":m==="eth_getBlockByNumber"?{number:"0x64"}:[];
 const sol=(head,amount,refs)=>async(m,p)=>{calls.push([m,p]);if(m==="getSlot")return head;if(m==="getTokenAccountsByOwner")return row(head,amount);if(m==="getSignaturesForAddress")return p[0]===token?refs:[];if(m==="getTransaction")return tx([tr(token,external,"100"),tr(token,external,"100")]);throw Error("unexpected")};
 let state=await observe(emptyState(),eth,sol(100,"1000",[]),"1-1",now);assert.equal(state.deliveries.length,0);assert.equal(state.rewardsClaims.latest.coverage,"BASELINE");calls=[];
 state=await observe(state,eth,sol(110,"800",[{signature:sig,slot:101,err:null}]),"2-1",next);assert.equal(state.rewardsClaims.latest.coverage,"COVERED_CURRENT_ACCOUNTS");assert.equal(state.rewardsClaims.latest.amounts.outbound,"200");assert.equal(state.deliveries[0].events.length,1);assert.equal(state.deliveries[0].message,makeMessage([{id:`distributor:${sig}:out`,route:"distributor",kind:"out",...ref}]));assert.equal(calls.filter(([m])=>m==="getTransaction").length,1);assert.equal(calls.filter(([m])=>m==="getTokenAccountsByOwner").length,1);assert.equal(calls.filter(([m])=>m==="getSignaturesForAddress").length,2);for(const [m,p] of calls){if(m==="getTransaction"||m==="getSignaturesForAddress")assert.equal(p[1].commitment,"finalized");}
});
test("legacy references included without amount, future data rejected and delivery metadata not exposed",()=>{
 const legacy={version:1,checkedAt:now,deliveries:[{createdAt:now,message:"PRIVATE_DO_NOT_EXPOSE",events:[{id:`distributor:${sig}:in`,signature:sig,route:"distributor",position:101,kind:"in"}]}]};const p=projectRewardsClaims(legacy,Date.parse(now));assert.equal(p.status,"AWAITING_ENRICHED_SWEEP");assert.equal(p.latest,null);assert.equal(p.historicalReferences.length,1);assert.doesNotMatch(JSON.stringify(p),/PRIVATE_DO_NOT_EXPOSE|amountRaw/);
 const b=build({prior:null,status:"BASELINE"});const state={...legacy,rewardsClaims:b};assert.equal(projectRewardsClaims(state,Date.parse(now)).status,"OBSERVED");assert.equal(projectRewardsClaims(state,Date.parse(now)+91*60_000).status,"STALE");assert.equal(projectRewardsClaims(state,Date.parse(now)-5*60_000).status,"STALE");assert.equal(projectRewardsClaims({...state,checkedAt:next},Date.parse(next)).status,"UNAVAILABLE");assert.equal(formatWPOND("55944620075000"),"55,944,620,075");assert.equal(formatWPOND("-9007199254740993"),"−9,007,199,254,740.993");
});
test("API rejects fabricated coverage and unrelated or duplicate transfers",()=>{
 const b=build({prior:null,status:"BASELINE",reserve:reserve(100,"1000"),position:100});const d=decodeTransfers(tx([tr(token,external,"100")]),ref,[token]);const v=build({previous:b,now:next,reserve:reserve(110,"900"),parts:[d],refCount:1});const state={version:1,checkedAt:next,deliveries:[],rewardsClaims:v};const result=projectRewardsClaims(state,Date.parse(next));assert.equal(result.latest.coverage,"COVERED_CURRENT_ACCOUNTS");assert.equal(result.recentTransfers.length,1);assert.equal(result.latest.amounts.outbound,"100");const bad=structuredClone(state);bad.rewardsClaims.latest.amounts.outbound="0";assert.equal(projectRewardsClaims(bad,Date.parse(next)).latest,null);
 const dup=structuredClone(state);dup.rewardsClaims.recentTransfers.push(d.rows[0],{...d.rows[0],kind:"INBOUND"});assert.equal(projectRewardsClaims(dup,Date.parse(next)).recentTransfers.length,1);
});
test("unresolved signature survives later quiet observation for investigation",()=>{
 const baseline=build({status:"BASELINE",prior:null,position:100,reserve:reserve(100,"100")});const d=decodeTransfers(tx([tr(token,otherToken,"1")]),ref,[token]);const partial=build({previous:baseline,now:next,parts:[d],refCount:1});assert.equal(partial.latest.coverage,"PARTIAL");assert.equal(partial.unresolvedReferences[0].signature,sig);const quiet=build({previous:partial,now:third,prior:110,position:120,reserve:reserve(120,"100")});assert.equal(quiet.latest.coverage,"COVERED_CURRENT_ACCOUNTS");assert.equal(quiet.unresolvedReferences[0].signature,sig);const view=projectRewardsClaims({version:1,checkedAt:third,rewardsClaims:quiet,deliveries:[]},Date.parse(third));assert.equal(view.unresolvedReferences.length,1);
});
