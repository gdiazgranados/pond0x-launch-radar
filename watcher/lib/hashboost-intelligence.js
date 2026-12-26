"use strict";
// Score-neutral, bounded observation of one recipient witnessed in a public Boost payment.
// No entitlement, service delivery, global coverage or payout inference.
const { createHash } = require("node:crypto");
const RECIPIENT = "4ngqDt821wV2CjxoZLCLcTAPZNt6ZqpswoqyQEztsU36";
const MEMO = new Set(["MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr", "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo"]);
const SYSTEM = "11111111111111111111111111111111";
const HOUR = 3600;
const PAGE = 100, MAX_PAGES = 3, MAX_DETAILS = 24, MAX_CACHE = 2000;
const hash = s => createHash("sha256").update(s).digest("hex");
const sha = s => typeof s === "string" && /^[a-f0-9]{64}$/.test(s);
const address = s => typeof s === "string" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
const signature = s => typeof s === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(s);
const integer = n => Number.isSafeInteger(n) && n >= 0;
const empty = () => ({version:1, recipient:RECIPIENT, records:[]});

function isExactMemo(s) {
  if (typeof s !== "string" || s.length > 100) return false;
  try { const v=JSON.parse(s); return v && !Array.isArray(v) && Object.keys(v).length===1 && v.hashboost===true; }
  catch { return false; }
}
function classify(tx, ref) {
  if (!tx || !integer(tx.slot) || tx.slot!==ref.slot || tx.blockTime!==ref.blockTime || tx.meta?.err!==null || tx.transaction?.signatures?.[0]!==ref.signature) throw Error("Inconsistent transaction detail");
  const m=tx.transaction.message, ins=m?.instructions, keys=m?.accountKeys;
  if (!Array.isArray(ins) || !Array.isArray(keys)) throw Error("Parsed instruction data unavailable");
  const memo = ins.filter(i=>MEMO.has(i?.programId));
  if (memo.some(i=>typeof i?.parsed!=="string")) throw Error("Parsed memo unavailable");
  if (!memo.some(i=>isExactMemo(i.parsed))) return null;
  const payments=ins.filter(i=>i?.programId===SYSTEM && i.parsed?.type==="transfer" && i.parsed.info?.destination===RECIPIENT);
  if (payments.length!==1) return null; // one unambiguous, direct native transfer
  const {source,lamports}=payments[0].parsed.info;
  if (!address(source) || source===RECIPIENT || !integer(lamports) || lamports===0 || !keys.some(k=>k?.pubkey===source && k.signer===true)) return null;
  return {key:hash(ref.signature),at:ref.blockTime,outcome:"VERIFIED",payer:hash(source),lamports};
}
function validateState(s) {
  if (s?.version!==1 || s.recipient!==RECIPIENT || !Array.isArray(s.records) || s.records.length>MAX_CACHE) throw Error("Invalid Hash Boost state");
  const seen=new Set();
  for(const r of s.records) {
    if(!sha(r?.key)||seen.has(r.key)||!integer(r.at)||!["VERIFIED","REJECTED"].includes(r.outcome)|| (r.outcome==="VERIFIED"&&(!sha(r.payer)||!integer(r.lamports)||!r.lamports))) throw Error("Invalid Hash Boost record");
    seen.add(r.key);
  }
  return s;
}
function windowStats(records, now, hours) {
  const rows=records.filter(r=>r.outcome==="VERIFIED" && r.at>=now-hours*HOUR && r.at<=now);
  const lamports=rows.reduce((a,r)=>a+BigInt(r.lamports),0n);
  return {hours, payments:rows.length, uniquePayers:new Set(rows.map(r=>r.payer)).size, lamports:lamports.toString(), sol:Number(lamports)/1e9};
}
async function observe({rpc,previous=empty(),now=Math.floor(Date.now()/1000),runId=null}={}) {
  validateState(previous);
  if(!integer(now)) throw Error("Invalid observation time");
  const cutoff=now-24*HOUR;
  const records=new Map(previous.records.filter(r=>r.at>=cutoff && r.at<=now).map(r=>[r.key,r]));
  const refs=new Map(); const sigs=new Set();
  let pages=0,boundary=false,errors=0,before=null,invalid=0;
  try {
    for(let i=0;i<MAX_PAGES&&!boundary;i++) {
      const rows=await rpc("getSignaturesForAddress",[RECIPIENT,{limit:PAGE,commitment:"finalized",...(before?{before}:{})}]);
      if(!Array.isArray(rows)||rows.length>PAGE) throw Error("Malformed signature page");
      pages++;
      for(const row of rows) {
        if(!signature(row?.signature)||!integer(row.slot)||!Object.hasOwn(row,"err")||row.confirmationStatus!=="finalized"||(row.memo!==null&&typeof row.memo!=="string")) {invalid++;continue;}
        if(!integer(row.blockTime)||row.blockTime>now) {invalid++;continue;}
        if(row.blockTime<cutoff) {boundary=true;continue;}
        sigs.add(row.signature);
        if(row.err!==null || typeof row.memo!=="string" || !/hashboost/i.test(row.memo)) continue;
        refs.set(hash(row.signature),row);
      }
      if(rows.length<PAGE) boundary=true;
      else { const tail=rows.at(-1)?.signature; if(!signature(tail)||tail===before) throw Error("Non-advancing page");before=tail; }
    }
  } catch {errors++;}
  const pending=[...refs].filter(([key])=>!records.has(key)).sort((a,b)=>b[1].blockTime-a[1].blockTime);
  const selected=pending.slice(0,MAX_DETAILS);
  for(let i=0;i<selected.length;i+=4) await Promise.all(selected.slice(i,i+4).map(async ([key,ref])=>{
    try {
      const tx=await rpc("getTransaction",[ref.signature,{encoding:"jsonParsed",commitment:"finalized",maxSupportedTransactionVersion:0}]);
      records.set(key,classify(tx,ref)||{key,at:ref.blockTime,outcome:"REJECTED"});
    } catch {errors++;}
  }));
  const unresolved=[...refs.keys()].filter(key=>!records.has(key)).length;
  const retained=[...records.values()].sort((a,b)=>b.at-a.at);
  const truncated=retained.length>MAX_CACHE;
  const kept=retained.slice(0,MAX_CACHE);
  const status=pages===0?"UNAVAILABLE":boundary&&!errors&&!invalid&&!unresolved&&!truncated?"RECIPIENT_WINDOW_SCANNED":"PARTIAL";
  const report={version:1,scoreNeutral:true,scope:"ONE_OBSERVED_RECIPIENT",status,recipient:RECIPIENT,checkedAt:new Date(now*1000).toISOString(),runId,
    coverage:{pages,signatureRows:sigs.size,memoCandidates:refs.size,detailRequests:selected.length,unresolved,errors,invalid,windowBoundaryReached:boundary,cacheTruncated:truncated},
    windows:[1,6,24].map(h=>windowStats(kept,now,h)),
    interpretation:"Finalized direct SOL payments with exact public hashboost memo to one observed recipient. Counts are observed minimums; not all destinations, Boost credits, rewards, or launch evidence."};
  return {version:1,recipient:RECIPIENT,records:kept,report};
}
module.exports={RECIPIENT,MEMO,SYSTEM,empty,validateState,isExactMemo,classify,observe};
