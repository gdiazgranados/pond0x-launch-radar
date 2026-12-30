"use strict";

// Offline research only. No network, scheduler, public dashboard, scores,
// reward eligibility, wallet connection, or claims inference.
const DISTRIBUTOR="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
const MINT="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
const REWARD="1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL";
const WINDOW_MS=300_000, MAX_SNAPSHOTS=10_000, MAX_TRANSFERS=256;
const COUNTERS=["mining_sessions","in_mempool","sent","failed","drifted","drift_risk"];
const address=x=>typeof x==="string"&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x);
const sig=x=>typeof x==="string"&&/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(x);
const date=x=>typeof x==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const int=x=>Number.isSafeInteger(x)&&x>=0;
const range=(x,a,b)=>typeof x==="number"&&Number.isFinite(x)&&x>=a&&x<=b;
const raw=x=>typeof x==="string"&&/^[1-9][0-9]{0,19}$/.test(x)&&BigInt(x)<=18446744073709551615n;
function snapshot(s,consented,checkedAt){
  if(!s||!consented.has(s.wallet)||s.source!=="OWNER_PROVIDED"||!date(s.observedAt)||s.observedAt>checkedAt||
     !range(s.stats?.priority,1,100))return null;
  if(s.sourceAsOf!==undefined&&s.sourceAsOf!==null&&(!date(s.sourceAsOf)||s.sourceAsOf>s.observedAt))return null;
  const stats={priority:s.stats.priority};
  if(s.stats.health!==undefined&&s.stats.health!==null){if(!range(s.stats.health,1,9))return null;stats.health=s.stats.health;}
  for(const k of COUNTERS){if(s.stats[k]!==undefined&&s.stats[k]!==null){if(!int(s.stats[k]))return null;stats[k]=s.stats[k];}}
  return {wallet:s.wallet,observedAt:s.observedAt,sourceAsOf:s.sourceAsOf??null,stats};
}
function transfer(t,checkedAt){
  if(!t||t.kind!=="EXTERNAL_OUT"||t.sourceOwner!==DISTRIBUTOR||!address(t.destinationOwner)||[DISTRIBUTOR,REWARD].includes(t.destinationOwner)||
     !sig(t.signature)||typeof t.index!=="string"||!/^\d{1,3}(\.\d{1,3})?$/.test(t.index)||t.id!==t.signature+":"+t.index||
     !int(t.slot)||!date(t.at)||t.at>checkedAt||!raw(t.amountRaw))return null;
  return {id:t.id,signature:t.signature,slot:t.slot,at:t.at,recipient:t.destinationOwner,amountRaw:t.amountRaw};
}
function analyzeClaimPriority({chainState,observations=[],consentedWallets=[]}){
  const d=chainState?.rewardsClaims;
  if(chainState?.version!==1||!date(chainState.checkedAt)||d?.version!==1||d.scoreNeutral!==true||
    d.scope!=="CURRENT_DISTRIBUTOR_SPL_ACCOUNTS"||d.distributor!==DISTRIBUTOR||d.mint!==MINT||d.decimals!==3||
    d.latest?.checkedAt!==chainState.checkedAt||!Array.isArray(d.recentTransfers)||d.recentTransfers.length>MAX_TRANSFERS)
    throw Error("INVALID_DISTRIBUTOR_EVIDENCE");
  if(!Array.isArray(consentedWallets)||consentedWallets.length>MAX_SNAPSHOTS||!consentedWallets.every(address)||
     !Array.isArray(observations)||observations.length>MAX_SNAPSHOTS)throw Error("INVALID_LOCAL_COHORT");
  const consented=new Set(consentedWallets);
  const byWallet=new Map();let discardedObservations=0;
  for(const entry of observations){
    const s=snapshot(entry,consented,chainState.checkedAt);
    if(!s){discardedObservations++;continue;}
    let times=byWallet.get(s.wallet);
    if(!times){times=new Map();byWallet.set(s.wallet,times);}
    if(times.has(s.observedAt)){
      const old=times.get(s.observedAt);
      if(old===null||JSON.stringify(old)!==JSON.stringify(s))times.set(s.observedAt,null);
    }else times.set(s.observedAt,s);
  }
  const transfers=new Map(),conflicts=new Set();let invalidExternalRows=0;
  for(const item of d.recentTransfers){
    if(item?.kind!=="EXTERNAL_OUT")continue;
    const t=transfer(item,chainState.checkedAt);
    if(!t){invalidExternalRows++;if(typeof item?.id==="string")conflicts.add(item.id);continue;}
    const old=transfers.get(t.id);
    if(old&&JSON.stringify(old)!==JSON.stringify(t))conflicts.add(t.id);
    else transfers.set(t.id,t);
  }
  for(const id of conflicts)transfers.delete(id);
  const rows=[...transfers.values()].sort((a,b)=>a.at.localeCompare(b.at)||a.id.localeCompare(b.id)).map(t=>{
    const base={signature:t.signature,id:t.id,slot:t.slot,at:t.at,amountRaw:t.amountRaw};
    if(!consented.has(t.recipient))return {...base,state:"NOT_OPTED_IN"};
    const times=byWallet.get(t.recipient);
    if(!times?.size)return {...base,state:"NO_CAPTURE"};
    const prior=[...times.keys()].filter(at=>Date.parse(at)<Date.parse(t.at)).sort().reverse()[0];
    if(prior===undefined)return {...base,state:"NO_STRICTLY_PRIOR_CAPTURE"};
    const s=times.get(prior);
    if(!s)return {...base,state:"CONFLICTING_PRIOR_CAPTURE"};
    const leadMs=Date.parse(t.at)-Date.parse(s.observedAt);
    if(leadMs<1000)return {...base,state:"TIMESTAMP_GRANULARITY_AMBIGUOUS",leadMs};
    if(leadMs>WINDOW_MS)return {...base,state:"PRIOR_CAPTURE_OUTSIDE_WINDOW",leadMs};
    if(s.sourceAsOf&&Date.parse(t.at)-Date.parse(s.sourceAsOf)>WINDOW_MS)
      return {...base,state:"SOURCE_TIMESTAMP_OUTSIDE_WINDOW",leadMs};
    // A portal observation is not independently signed or proven fresh.
    // Deliberately omit wallet identity, amount estimates, and other fields.
    return {...base,state:"PRIOR_CAPTURE_OBSERVED",leadMs,sourceTimestampProvided:s.sourceAsOf!==null,
      observedAt:s.observedAt,sourceAsOf:s.sourceAsOf,stats:s.stats};
  });
  const matched=rows.filter(r=>r.state==="PRIOR_CAPTURE_OBSERVED");
  return {version:1,scoreNeutral:true,status:"OFFLINE_EXPERIMENT",
    checkedAt:chainState.checkedAt,windowSeconds:WINDOW_MS/1000,
    trackedExternalTransfers:rows.length,totalWPONDRaw:rows.reduce((sum,r)=>sum+BigInt(r.amountRaw),0n).toString(),
    optedInRecipients:new Set([...transfers.values()].filter(t=>consented.has(t.recipient)).map(t=>t.recipient)).size,
    priorCaptures:matched.length,priorWithSourceTimestamp:matched.filter(r=>r.sourceTimestampProvided).length,
    invalidExternalRows,conflictingTransferIds:conflicts.size,discardedObservations,
    transferSample:"BOUNDED_RECENT_VERIFIED_ROWS_NOT_COMPLETE_HISTORY",
    rows,
    interpretation:"Descriptive historical matching only. Transfer to same owner does not establish a miner claim. A previous owner-provided capture is not independently validated source time. No eligibility, predictive score, payout rate or causal inference. A non-recipient/control cohort and prospectively covered chain windows are required before any statistical conclusion."};
}
module.exports={analyzeClaimPriority};
