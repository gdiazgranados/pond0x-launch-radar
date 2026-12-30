"use strict";
// Offline aggregate-only replay of locally retained public Solana RPC results.
// Do not commit source records or automatically query wallet-specific services.
function analyzeMinerCohort({cutoff,checkedAt,records,chainState}){
  const hb="4ngqDt821wV2CjxoZLCLcTAPZNt6ZqpswoqyQEztsU36";
  const act="4bTrXA7iNcqcXobcRkVMCF1f47dXn2vuRtDZYQQYRN2M";
  const distributor="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
  const mint="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
  const reward="1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL";
  const sys="11111111111111111111111111111111", memo="MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
  const addr=v=>typeof v==="string"&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(v);
  const sig=v=>typeof v==="string"&&/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(v);
  const iso=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString()===v;
  const integer=v=>Number.isSafeInteger(v)&&v>=0;
  const raw=v=>typeof v==="string"&&/^[1-9][0-9]{0,19}$/.test(v)&&BigInt(v)<=18446744073709551615n;
  if(!iso(cutoff)||!iso(checkedAt)||cutoff>checkedAt||!Array.isArray(records)||records.length>3000)throw Error("INVALID_COHORT_INPUT");
  const d=chainState?.rewardsClaims;
  if(chainState?.version!==1||!iso(chainState.checkedAt)||chainState.checkedAt>checkedAt||d?.version!==1||d.scoreNeutral!==true||d.scope!=="CURRENT_DISTRIBUTOR_SPL_ACCOUNTS"||d.distributor!==distributor||d.mint!==mint||d.decimals!==3||d.latest?.checkedAt!==chainState.checkedAt||!Array.isArray(d.recentTransfers)||d.recentTransfers.length>256)throw Error("INVALID_DISTRIBUTOR_EVIDENCE");
  const cutoffMs=Date.parse(cutoff), endMs=Date.parse(checkedAt), windowStart=cutoffMs-86_400_000;
  const entries=new Map(), conflicts=new Set();let invalid=0;
  for(const record of records){
    const r=record?.ref,t=record?.transaction,m=t?.transaction?.message;
    const id=r?.signature;
    let event=null;
    if(record?.network==="solana-mainnet"&&sig(id)&&r.confirmationStatus==="finalized"&&r.err===null&&integer(r.slot)&&integer(r.blockTime)&&r.blockTime*1000<=endMs&&t?.meta?.err===null&&t.slot===r.slot&&t.blockTime===r.blockTime&&t.transaction?.signatures?.[0]===id&&Array.isArray(m?.instructions)&&Array.isArray(m?.accountKeys)){
      const kinds=m.instructions.filter(i=>i?.programId===memo&&(i.parsed==='{"hashboost":true}'||i.parsed==='{"activate":true}'));
      if(kinds.length===1){
        const kind=kinds[0].parsed==='{"hashboost":true}'?"HASHBOOST":"ACTIVATE";
        const to=kind==="HASHBOOST"?hb:act, expected=kind==="HASHBOOST"?'[18] {"hashboost":true}':'[17] {"activate":true}';
        const tr=m.instructions.filter(i=>i?.programId===sys&&i.parsed?.type==="transfer"&&i.parsed.info?.destination===to);
        const p=tr[0]?.parsed?.info;
        if(r.memo===expected&&tr.length===1&&addr(p?.source)&&p.source!==to&&Number.isSafeInteger(p.lamports)&&p.lamports>0&&m.accountKeys.some(k=>k?.pubkey===p.source&&k.signer===true))
          event={kind,wallet:p.source,atMs:r.blockTime*1000,slot:r.slot,lamports:p.lamports};
      }
    }
    if(!event){invalid++;if(sig(id))conflicts.add(id);continue;}
    if(entries.has(id)&&JSON.stringify(entries.get(id))!==JSON.stringify(event))conflicts.add(id);
    else entries.set(id,event);
  }
  for(const id of conflicts)entries.delete(id);
  const events=[...entries.values()], byWallet=new Map();
  for(const e of events){
    if(!byWallet.has(e.wallet))byWallet.set(e.wallet,[]);
    byWallet.get(e.wallet).push(e);
  }
  // Use only records strictly before cutoff when selecting the prospective cohort.
  const prior=events.filter(e=>e.kind==="HASHBOOST"&&e.atMs>=windowStart&&e.atMs<cutoffMs);
  const ranked=new Map();
  for(const e of prior){
    const group=ranked.get(e.wallet)??{wallet:e.wallet,payments:0,lamports:0n};
    group.payments++;group.lamports+=BigInt(e.lamports);ranked.set(e.wallet,group);
  }
  const candidates=[...ranked.values()].filter(x=>x.payments>=2).sort((a,b)=>b.payments-a.payments||(a.lamports===b.lamports?a.wallet.localeCompare(b.wallet):a.lamports>b.lamports?-1:1)).slice(0,20);
  const cohort=new Set(candidates.map(x=>x.wallet));
  const transfers=new Map(), transferConflicts=new Set();let invalidTransferRows=0;
  for(const t of d.recentTransfers){
    if(t?.kind!=="EXTERNAL_OUT")continue;
    if(t.sourceOwner!==distributor||!addr(t.destinationOwner)||[distributor,reward].includes(t.destinationOwner)||!sig(t.signature)||typeof t.index!=="string"||!/^\d{1,3}(\.\d{1,3})?$/.test(t.index)||t.id!==t.signature+":"+t.index||!integer(t.slot)||!iso(t.at)||t.at>chainState.checkedAt||!raw(t.amountRaw)){
      invalidTransferRows++;if(typeof t.id==="string")transferConflicts.add(t.id);continue;
    }
    const x={wallet:t.destinationOwner,at:t.at,slot:t.slot,amountRaw:t.amountRaw};
    if(transfers.has(t.id)&&JSON.stringify(transfers.get(t.id))!==JSON.stringify(x))transferConflicts.add(t.id);
    else transfers.set(t.id,x);
  }
  for(const id of transferConflicts)transfers.delete(id);
  const paid=[...transfers.values()], recipients=new Set(paid.map(x=>x.wallet));
  const historical=new Map();
  for(const p of paid){
    const activity=(byWallet.get(p.wallet)??[]).filter(e=>e.atMs<Date.parse(p.at)&&e.slot<p.slot);
    const h=historical.get(p.wallet)??{hashboost:false,activation:false};
    h.hashboost ||= activity.some(e=>e.kind==="HASHBOOST");
    h.activation ||= activity.some(e=>e.kind==="ACTIVATE");
    historical.set(p.wallet,h);
  }
  const hist=[...historical.values()];
  const later=paid.filter(p=>Date.parse(p.at)>cutoffMs);
  return {version:1,scoreNeutral:true,status:"OFFLINE_EXPERIMENT",cutoff,checkedAt,
    selection:{windowHours:24,minPayments:2,maxWallets:20,hashboostPayments:prior.length,uniquePayers:ranked.size,recurrentPayers:[...ranked.values()].filter(x=>x.payments>=2).length,selectedWallets:cohort.size,selectedPayments:candidates.reduce((s,x)=>s+x.payments,0),totalLamports:prior.reduce((s,x)=>s+BigInt(x.lamports),0n).toString(),coverage:"BOUNDED_INPUT_NOT_COMPLETE_24H"},
    historical:{verifiedTransferRows:paid.length,distinctRecipients:recipients.size,totalWPONDRaw:paid.reduce((s,x)=>s+BigInt(x.amountRaw),0n).toString(),recipientsWithPriorHashboost:hist.filter(x=>x.hashboost).length,recipientsWithPriorActivation:hist.filter(x=>x.activation).length,recipientsWithBoth:hist.filter(x=>x.hashboost&&x.activation).length,recipientsWithoutObservedPriorSignals:hist.filter(x=>!x.hashboost&&!x.activation).length},
    prospective:{observedPostCutoffTransferRows:later.length,observedCohortRecipients:new Set(later.filter(x=>cohort.has(x.wallet)).map(x=>x.wallet)).size,coverage:"BOUNDED_TRANSFERS_NO_OUTCOME_RATE"},
    evidence:{validatedProtocolTransactions:events.length,invalidRecords:invalid,conflictingSignatures:conflicts.size,invalidTransferRows,conflictingTransferIds:transferConflicts.size},interpretation:"Only confirmed-chain protocol payments within supplied data. No proof of active rig, claim, eligibility, Pondwater or Spawn activation, or causal trigger. Missing observations are not zero activity. No wallet addresses or transaction signatures are emitted."};
}
module.exports={analyzeMinerCohort};
if(require.main===module){
  try{
    const fs=require("node:fs");const args=process.argv.slice(2);
    if(args.length!==2)throw Error("Usage: node watcher/lib/miner-cohort-experiment.js <local RPC evidence JSON> <local radar state JSON>");
    if(args.some(p=>fs.statSync(p).size>30_000_000))throw Error("INPUT_TOO_LARGE");
    const input=JSON.parse(fs.readFileSync(args[0],"utf8"));
    const chainState=JSON.parse(fs.readFileSync(args[1],"utf8"));
    console.log(JSON.stringify(analyzeMinerCohort({...input,chainState}),null,2));
  }catch(e){console.error(e.message);process.exitCode=1;}
}
