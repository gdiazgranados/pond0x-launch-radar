"use strict";
// Research-only Ethereum PNDC receiver cursor. No scheduler, database, alert or scoring.
const { PNDC, RECEIVER, TRANSFER, HOLDER, scanEthereumReceiver }=require("./mining-settlement");
const MAX_BLOCKS=360, CHUNK=10, MAX_EVENTS=8, MAX_CALLS=92, MAX_CU=5520;
const METHODS=new Set(["eth_chainId","eth_getBlockByNumber","eth_getLogs","eth_getTransactionReceipt"]);
const qty=n=>"0x"+n.toString(16);
const count=n=>Number.isSafeInteger(n)&&n>=0;
const hash=v=>typeof v==="string"&&/^0x[0-9a-f]{64}$/i.test(v);
const lower=v=>typeof v==="string"?v.toLowerCase():"";
const addrTopic=a=>"0x"+a.slice(2).padStart(64,"0");
const scope={version:1,chain:"ethereum",token:PNDC,receiver:RECEIVER};
const check=(condition,message)=>{if(!condition)throw Error(message);};
function parseQty(v){check(typeof v==="string"&&/^0x(?:0|[1-9a-f][0-9a-f]*)$/i.test(v),"invalid quantity");const n=Number(BigInt(v));check(count(n),"invalid quantity");return n;}
function readCheckpoint(v){
  if(v===null)return null;
  check(v&&v.version===1&&v.chain==="ethereum"&&v.token===PNDC&&v.receiver===RECEIVER&&count(v.cursor)&&hash(v.blockHash),"invalid checkpoint");
  return {...scope,cursor:v.cursor,blockHash:lower(v.blockHash)};
}
function canonicalBlock(b,expected){
  const number=parseQty(b?.number);
  check(number===expected&&hash(b?.hash),"canonical block mismatch");
  return {...b,hash:lower(b.hash)};
}
function verifyReceipt(event,receipt,b){
  check(event.blockHash===b.hash&&receipt?.status==="0x1"&&lower(receipt.transactionHash)===event.tx&&parseQty(receipt.blockNumber)===event.block&&lower(receipt.blockHash)===b.hash&&Array.isArray(receipt.logs),"receipt mismatch");
  const txIndex=parseQty(receipt.transactionIndex);
  check(event.transactionIndex===txIndex,"receipt mismatch");
  check(Array.isArray(b.transactions)&&lower(b.transactions[txIndex])===event.tx,"canonical transaction mismatch");
  const logs=receipt.logs.filter(l=>l?.logIndex===qty(event.logIndex));
  check(logs.length===1,"receipt log mismatch");
  const l=logs[0];
  check(l.removed===false&&lower(l.address)===PNDC&&lower(l.transactionHash)===event.tx&&lower(l.blockHash)===b.hash&&parseQty(l.blockNumber)===event.block&&parseQty(l.transactionIndex)===txIndex&&
    Array.isArray(l.topics)&&l.topics.length===3&&l.topics.map(lower).join("|")===[TRANSFER,addrTopic(event.from),addrTopic(event.to)].join("|")&&hash(l.data)&&BigInt(l.data).toString()===event.rawAmount,"receipt log mismatch");
  return {...event,blockHash:b.hash,verification:"RECEIPT_AND_CANONICAL_BLOCK"};
}
async function trackEthereumReceiver(rpc,{checkpoint=null,now=Date.now(),maxBlocks=MAX_BLOCKS}={}){
  let prior=null,calls=0,finalized=null;
  const observedAt=new Date(now).toISOString();
  const base={...scope,observedAt,scoreNeutral:true,settlement:"UNVERIFIED",attribution:"HISTORICAL_DLN_RECEIVER_ONLY_NOT_XMINER_PAYOUT"};
  const complete=(state,status,details={})=>({checkpoint:state,evidence:{...base,status,current:"UNKNOWN",finalized,fromExclusive:prior?.cursor??null,toInclusive:null,coveredBlocks:null,count:null,events:[],...details,rpcCalls:calls,estimatedCuCeiling:calls*60}});
  const bounded=async(method,params)=>{
    check(METHODS.has(method)&&calls<MAX_CALLS,"RPC budget exhausted");
    calls++;return rpc(method,params);
  };
  try{
    prior=readCheckpoint(checkpoint);
    check(count(maxBlocks)&&maxBlocks>=1&&maxBlocks<=MAX_BLOCKS,"invalid scan limits");
    const chain=await bounded("eth_chainId",[]);
    check(chain==="0x1","wrong chain");
    const rawHead=await bounded("eth_getBlockByNumber",["finalized",false]);
    finalized=parseQty(rawHead?.number);
    const head=canonicalBlock(rawHead,finalized);
    const headMs=parseQty(head.timestamp)*1000;
    check(Number.isSafeInteger(headMs)&&headMs<=now+120000&&now-headMs<=90*60000,"finalized head stale or future");
    const state=(cursor,blockHash)=>({...scope,cursor,blockHash});
    if(!prior)return complete(state(finalized,head.hash),"BASELINE");
    check(finalized>=prior.cursor,"finalized head behind checkpoint");
    const anchor=prior.cursor===finalized?head:canonicalBlock(await bounded("eth_getBlockByNumber",[qty(prior.cursor),false]),prior.cursor);
    check(anchor.hash===prior.blockHash,"checkpoint hash mismatch");
    if(finalized===prior.cursor)return complete(prior,"NO_NEW_FINALIZED_BLOCKS");
    const scan=await scanEthereumReceiver(async(method,params)=>{
      // Freeze the finalized head and chain identity for the entire run.
      if(method==="eth_chainId")return chain;
      if(method==="eth_getBlockByNumber"&&params[0]==="finalized")return head;
      return bounded(method,params);
    },{afterBlock:prior.cursor,chunkBlocks:CHUNK,maxBlocks,requireCanonicalLogMetadata:true,now});
    check(["COVERED","BACKLOG"].includes(scan.status)&&scan.fromExclusive===prior.cursor&&scan.finalized===finalized&&scan.cursor>prior.cursor&&scan.cursor<=finalized&&scan.count===scan.events.length,"incomplete directional log coverage");
    check(scan.events.length<=MAX_EVENTS,"event verification budget exceeded");
    const blocks=new Map([[finalized,head],[prior.cursor,anchor]]),receipts=new Map(),verified=[];
    for(const e of scan.events){
      if(!blocks.has(e.block))blocks.set(e.block,canonicalBlock(await bounded("eth_getBlockByNumber",[qty(e.block),false]),e.block));
      if(!receipts.has(e.tx))receipts.set(e.tx,await bounded("eth_getTransactionReceipt",[e.tx]));
      verified.push(verifyReceipt(e,receipts.get(e.tx),blocks.get(e.block)));
    }
    if(!blocks.has(scan.cursor))blocks.set(scan.cursor,canonicalBlock(await bounded("eth_getBlockByNumber",[qty(scan.cursor),false]),scan.cursor));
    const end=blocks.get(scan.cursor);
    const caughtUp=scan.cursor===finalized;
    return complete(state(scan.cursor,end.hash),caughtUp?"COVERED":"BACKLOG",{
      current:caughtUp?(verified.length?"OBSERVED":"COVERED_ZERO"):"UNKNOWN",
      toInclusive:scan.cursor,coveredBlocks:scan.cursor-prior.cursor,count:verified.length,events:verified,remainingBlocks:finalized-scan.cursor
    });
  }catch(err){
    const reasons=new Set(["invalid checkpoint","invalid scan limits","invalid quantity","wrong chain","finalized head stale or future","canonical block mismatch","finalized head behind checkpoint","checkpoint hash mismatch","RPC budget exhausted","incomplete directional log coverage","event verification budget exceeded","receipt mismatch","canonical transaction mismatch","receipt log mismatch"]);
    // No upstream error messages, secrets, or incomplete counts; no cursor advancement on error.
    return complete(prior,"UNAVAILABLE_OR_INCOMPLETE",{reason:reasons.has(err?.message)?err.message:"RPC unavailable or malformed response"});
  }
}
// Private authenticated transport. Serialized and paced, no retry/fallback or debug output.
function createAlchemyTrackerRpc(key,fetchImpl=fetch){
  check(typeof key==="string"&&/^[A-Za-z0-9_-]{20,128}$/.test(key)&&!/^(docs-demo|demo|public)$/i.test(key),"Authorized private Alchemy key required");
  const started=Date.now();let calls=0,lastStart=0,failed=false,tail=Promise.resolve();
  return (method,params)=>{
    const work=tail.then(async()=>{
      check(!failed&&METHODS.has(method)&&calls<MAX_CALLS&&Date.now()-started<120000,"RPC budget exhausted");
      const wait=Math.max(0,500-(Date.now()-lastStart));if(wait)await new Promise(r=>setTimeout(r,wait));
      check(Date.now()-started<120000,"RPC budget exhausted");
      const id=++calls;lastStart=Date.now();
      const r=await fetchImpl("https://eth-mainnet.g.alchemy.com/v2/"+key,{method:"POST",headers:{"content-type":"application/json"},redirect:"error",body:JSON.stringify({jsonrpc:"2.0",id,method,params}),signal:AbortSignal.timeout(Math.min(9000,Math.max(1,120000-(Date.now()-started))))});
      check(r.ok&&r.body,"RPC unavailable");
      const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0,body="";
      try{for(;;){const {done,value}=await reader.read();if(done){body+=decoder.decode();break;}bytes+=value.byteLength;if(bytes>1024*1024){await reader.cancel();throw Error("RPC response limit");}body+=decoder.decode(value,{stream:true});}}finally{reader.releaseLock();}
      const obj=JSON.parse(body);check(obj.jsonrpc==="2.0"&&obj.id===id&&!obj.error&&Object.hasOwn(obj,"result")&&obj.result!==null,"RPC invalid");
      return obj.result;
    }).catch(()=>{failed=true;throw Error("Alchemy RPC unavailable or safety limit");});
    tail=work.catch(()=>{});return work;
  };
}
module.exports={trackEthereumReceiver,createAlchemyTrackerRpc,readCheckpoint,MAX_BLOCKS,MAX_CALLS,MAX_CU};
