"use strict";
// Independent, score-neutral enrichment of the existing finalized distributor sweep.
// No network, extra RPC, alert delivery, or legacy classification changes.
const DISTRIBUTOR="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT";
const MINT="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
const REWARD="1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL";
const SPL="TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const U64=18446744073709551615n, MAX_ROWS=256, MAX_REFS=24, MAX_HISTORY=48;
const address=x=>typeof x==="string"&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(x);
const signature=x=>typeof x==="string"&&/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(x);
const integer=x=>Number.isSafeInteger(x)&&x>=0;
const uint=x=>{if(typeof x!=="string"||!/^(0|[1-9][0-9]{0,19})$/.test(x)||BigInt(x)>U64)throw Error("INVALID_RAW_AMOUNT");return BigInt(x);};
const same=(a,b)=>Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>v===b[i]);
const isoTime=x=>integer(x)&&x>0&&x<=253402300799?new Date(x*1000).toISOString():null;
function readReserve(result,accounts){
 try{
  if(!integer(result?.context?.slot)||!Array.isArray(result.value)||!accounts.length&&result.value.length||result.value.length!==accounts.length)throw Error("INVALID_RESERVE");
  let balance=0n;
  for(const row of result.value){const info=row.account?.data?.parsed?.info;
   if(!accounts.includes(row.pubkey)||row.account?.owner!==SPL||info?.owner!==DISTRIBUTOR||info?.mint!==MINT||info?.tokenAmount?.decimals!==3)throw Error("INVALID_RESERVE");
   balance+=uint(info.tokenAmount.amount);
  }
  return {slot:result.context.slot,raw:balance.toString(),accounts:[...accounts].sort()};
 }catch{return null;}
}
function transactionFacts(tx){
 const keys=tx.transaction?.message?.accountKeys;
 if(!Array.isArray(keys)||keys.length>256||!Array.isArray(tx.meta?.preTokenBalances)||!Array.isArray(tx.meta?.postTokenBalances))throw Error("TOKEN_BALANCES_UNAVAILABLE");
 const pubkeys=keys.map(k=>typeof k==="string"?k:k?.pubkey);
 if(!pubkeys.every(address)||new Set(pubkeys).size!==pubkeys.length)throw Error("ACCOUNT_KEYS_INVALID");
 const map=new Map();
 for(const rows of [tx.meta.preTokenBalances,tx.meta.postTokenBalances]){
  if(rows.length>256)throw Error("TOKEN_BALANCES_LIMIT");
  const seen=new Set();
  for(const b of rows){
   if(!integer(b?.accountIndex)||b.accountIndex>=pubkeys.length||seen.has(b.accountIndex))throw Error("TOKEN_BALANCES_INVALID");
   seen.add(b.accountIndex);const key=pubkeys[b.accountIndex];
   const fact=address(b.owner)&&address(b.mint)&&b.programId===SPL&&b.uiTokenAmount?.decimals===3?{owner:b.owner,mint:b.mint}:null;
   if(map.has(key)){const prev=map.get(key);if(!prev||!fact||prev.owner!==fact.owner||prev.mint!==fact.mint)map.set(key,null);}else map.set(key,fact);
  }
 }
 return map;
}
function decodeTransfers(tx,ref,accounts){
 const out={ref:signature(ref?.signature)&&integer(ref.position)?ref:null,rows:[],unresolved:0,nonTransfer:0,overflow:false};
 try{
  if(!signature(ref?.signature)||!integer(ref.position)||tx?.slot!==ref.position||tx.meta?.err!==null||tx.transaction?.signatures?.[0]!==ref.signature)throw Error("TRANSACTION_MISMATCH");
  const top=tx.transaction?.message?.instructions, inner=tx.meta?.innerInstructions;
  if(!Array.isArray(top)||!Array.isArray(inner)||top.length>256||inner.length>256)throw Error("INSTRUCTIONS_UNAVAILABLE");
  const indexed=top.map((ins,i)=>[String(i),ins]);const seenGroups=new Set();
  for(const group of inner){if(!integer(group?.index)||group.index>=top.length||seenGroups.has(group.index)||!Array.isArray(group.instructions)||group.instructions.length>256)throw Error("INNER_INSTRUCTIONS_INVALID");seenGroups.add(group.index);group.instructions.forEach((ins,j)=>indexed.push([`${group.index}.${j}`,ins]));if(indexed.length>1024)throw Error("INSTRUCTIONS_LIMIT");}
  let facts;try{facts=transactionFacts(tx);}catch{facts=null;}
  // A missing/malformed parser response cannot establish zero movement.
  if(!facts)out.unresolved++;
  const uncertainOwners=new Set();
  for(const [,ins] of indexed){if(ins?.programId===SPL&&["closeAccount","setAuthority"].includes(ins.parsed?.type)){const account=ins.parsed?.info?.account;if(address(account))uncertainOwners.add(account);else out.unresolved++;}}
  for(const [index,ins] of indexed){
   if(ins?.programId!==SPL)continue;
   const info=ins.parsed?.info,type=ins.parsed?.type;
   if(!info){out.unresolved++;continue;}
   if(type!=="transfer"&&type!=="transferChecked"){
    // Mint/burn/close/authority changes in a monitored account may affect balance reconciliation.
    if([info.account,info.source,info.destination,info.tokenAccount].some(x=>accounts.includes(x))&&/mintTo|burn|closeAccount|setAuthority/.test(type||""))out.nonTransfer++;
    continue;
   }
   const from=facts?.get(info.source),to=facts?.get(info.destination);
   const tracked=accounts.includes(info.source)||accounts.includes(info.destination);
   const knownOwner=from?.owner===DISTRIBUTOR&&from.mint===MINT||to?.owner===DISTRIBUTOR&&to.mint===MINT;
   if(!tracked&&!knownOwner)continue;
   try{
    if(uncertainOwners.has(info.source)||uncertainOwners.has(info.destination))throw Error("ACCOUNT_LIFECYCLE_CHANGED");
    if(!from||!to||from.mint!==MINT||to.mint!==MINT||!address(info.source)||!address(info.destination))throw Error("UNVERIFIED_OWNER_OR_MINT");
    if(accounts.includes(info.source)&&from.owner!==DISTRIBUTOR||accounts.includes(info.destination)&&to.owner!==DISTRIBUTOR)throw Error("OWNER_CONFLICT");
    const f=from.owner===DISTRIBUTOR,t=to.owner===DISTRIBUTOR;
    if(!f&&!t)throw Error("NOT_DISTRIBUTOR");
    if(type==="transferChecked"&&(info.mint!==MINT||info.tokenAmount?.decimals!==3))throw Error("INVALID_CHECKED_TRANSFER");
    const amount=uint(type==="transferChecked"?info.tokenAmount?.amount:info.amount);
    if(amount===0n)continue;
    const kind=f&&t?"INTERNAL":f?(to.owner===REWARD?"REWARD_WALLET_OUT":"EXTERNAL_OUT"):"INBOUND";
    if(out.rows.length>=MAX_ROWS){out.overflow=true;continue;}
    out.rows.push({id:`${ref.signature}:${index}`,signature:ref.signature,index,slot:ref.position,at:isoTime(tx.blockTime),kind,amountRaw:amount.toString(),sourceOwner:from.owner,destinationOwner:to.owner});
   }catch{out.unresolved++;}
  }
 }catch{out.unresolved++;}
 return out;
}
function aggregate(parts){
 const unique=new Map(),conflicts=new Set(),gapRefs=new Map();let unresolved=0,nonTransfer=0,overflow=false;
 for(const part of parts){unresolved+=part.unresolved;nonTransfer+=part.nonTransfer;overflow||=part.overflow;if(part.ref&&(part.unresolved||part.nonTransfer||part.overflow))gapRefs.set(part.ref.signature,{signature:part.ref.signature,slot:part.ref.position});
  for(const row of part.rows){if(conflicts.has(row.id))continue;const old=unique.get(row.id);if(old){if(JSON.stringify(old)!==JSON.stringify(row)){unresolved++;unique.delete(row.id);conflicts.add(row.id);}continue;}
   if(unique.size>=MAX_ROWS){overflow=true;continue;}unique.set(row.id,row);
  }
 }
 const rows=[...unique.values()].sort((a,b)=>b.slot-a.slot||a.id.localeCompare(b.id));
 let inbound=0n,outbound=0n,rewardWallet=0n,external=0n,internal=0n;const recipients=new Set();let externalCount=0,outCount=0;
 for(const row of rows){const v=BigInt(row.amountRaw);switch(row.kind){case "INBOUND":inbound+=v;break;case "INTERNAL":internal+=v;break;case "REWARD_WALLET_OUT":outbound+=v;rewardWallet+=v;outCount++;break;case "EXTERNAL_OUT":outbound+=v;external+=v;externalCount++;outCount++;recipients.add(row.destinationOwner);break;}}
 return {rows,gapRefs:[...gapRefs.values()],unresolved,nonTransfer,overflow,counts:{verified:rows.length,outbound:outCount,external:externalCount,uniqueExternalOwners:recipients.size},amounts:{inbound:inbound.toString(),outbound:outbound.toString(),rewardWallet:rewardWallet.toString(),external:external.toString(),internal:internal.toString()}};
}
function buildObservation({previous,now,prior,position,status,reserve,parts,refCount}){
 const old=previous?.version===1?previous:null;
 const previousHistory=Array.isArray(old?.history)?old.history.slice(-MAX_HISTORY):[];
 const pastRefs=Array.isArray(old?.recentTransfers)?old.recentTransfers.slice(0,MAX_REFS):[];
 const pastGaps=Array.isArray(old?.unresolvedReferences)?old.unresolvedReferences.slice(0,MAX_REFS):[];
 const success=status==="COVERED"||status==="BASELINE";
 const detail=success?aggregate(parts||[]):null;
 const comparable=Boolean(reserve&&old?.latest?.reserve&&old.latest.reserve.slot===prior&&same(reserve.accounts,old.latest.reserve.accounts)&&reserve.slot===position);
 const issues=[];
 if(!success)issues.push(status);
 if(!reserve)issues.push("RESERVE_UNAVAILABLE");
 if(status==="COVERED"&&!comparable)issues.push("ACCOUNT_SET_OR_PRIOR_RESERVE_UNKNOWN");
 if(detail?.unresolved)issues.push("UNRESOLVED_INSTRUCTIONS");
 if(detail?.nonTransfer)issues.push("OTHER_ACCOUNT_CHANGES");
 if(detail?.overflow)issues.push("TRANSFER_LIMIT");
 const delta=comparable?BigInt(reserve.raw)-BigInt(old.latest.reserve.raw):null;
 if(delta!==null&&status==="COVERED"&&detail&&delta!==BigInt(detail.amounts.inbound)-BigInt(detail.amounts.outbound))issues.push("BALANCE_NOT_RECONCILED");
 const coverage=status==="BASELINE"?"BASELINE":!success?"UNAVAILABLE":issues.length?"PARTIAL":"COVERED_CURRENT_ACCOUNTS";
 const flags=[];
 if(status==="COVERED"&&detail){if(BigInt(detail.amounts.inbound)>0n)flags.push("INFLOW_OBSERVED");if(detail.counts.outbound)flags.push("OUTBOUND_OBSERVED");if(detail.counts.uniqueExternalOwners>=2)flags.push("MULTIPLE_EXTERNAL_OWNERS");}
 if(delta!==null&&delta<0n&&status==="COVERED")flags.push("RESERVE_DECREASE_OBSERVED");
 const latest={checkedAt:now,startSlot:integer(prior)?prior:null,endSlot:integer(position)?position:null,coverage,issues,reserve,deltaRaw:delta?.toString()??null,counts:status==="COVERED"?detail.counts:null,amounts:status==="COVERED"?detail.amounts:null,unresolved:detail?.unresolved??null,nonTransfer:detail?.nonTransfer??null,decodedReferences:integer(refCount)?refCount:null,flags};
 const byId=new Map([...((status==="COVERED"&&detail)?detail.rows:[]),...pastRefs].map(r=>[r.id,r]));
 const recentTransfers=[...byId.values()].sort((a,b)=>b.slot-a.slot||a.id.localeCompare(b.id)).slice(0,MAX_REFS);
 // A failing sweep remains visible; no inferred zero or cumulative ledger advancement.
 const history=[...previousHistory,latest].slice(-MAX_HISTORY);
 const gaps=new Map([...pastGaps,...(detail?.gapRefs||[]).map(r=>({...r,observedAt:now}))].map(r=>[r.signature,r]));
 const unresolvedReferences=[...gaps.values()].sort((a,b)=>b.slot-a.slot).slice(0,MAX_REFS);
 return {version:1,scoreNeutral:true,scope:"CURRENT_DISTRIBUTOR_SPL_ACCOUNTS",distributor:DISTRIBUTOR,mint:MINT,decimals:3,latest,history,recentTransfers,unresolvedReferences};
}
module.exports={DISTRIBUTOR,MINT,REWARD,SPL,readReserve,decodeTransfers,aggregate,buildObservation};
