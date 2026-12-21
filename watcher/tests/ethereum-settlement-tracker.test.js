"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {PNDC,RECEIVER,TRANSFER,HOLDER,projectSettlement,scanEthereumReceiver}=require("../lib/mining-settlement");
const {trackEthereumReceiver,createAlchemyTrackerRpc,MAX_BLOCKS,MAX_CALLS,MAX_CU}=require("../lib/ethereum-settlement-tracker");
const {runLocalTracker}=require("../scripts/ethereum-settlement-tracker");
const NOW=Date.parse("2026-12-21T21:36:00Z"),q=n=>"0x"+n.toString(16),hash=n=>"0x"+n.toString(16).padStart(64,"0");
const OTHER="0x"+"1".repeat(40),TOPIC="0x"+OTHER.slice(2).padStart(64,"0"),TX=hash(999);
const checkpoint=(cursor=100,blockHash=hash(cursor))=>({version:1,chain:"ethereum",token:PNDC,receiver:RECEIVER,cursor,blockHash});
function event({block=101,index=0,from=TOPIC,to=HOLDER,amount=4424911487289546089478429882n,tx=TX}={}){
 return {address:PNDC,removed:false,blockNumber:q(block),blockHash:hash(block),transactionHash:tx,transactionIndex:"0x0",logIndex:q(index),topics:[TRANSFER,from,to],data:hash(amount)};
}
function mock({head=111,rows=[],chain="0x1",at=NOW-15*60000,fail=null,mutate=null}={}){
 const calls=[];
 const rpc=async(method,params)=>{
   calls.push({method,params});
   if(fail?.(method,params,calls))throw Error("secret-upstream-message");
   let out;
   if(method==="eth_chainId")out=chain;
   else if(method==="eth_getBlockByNumber"){
     const n=params[0]==="finalized"?head:Number(BigInt(params[0]));
     out={number:q(n),hash:hash(n),timestamp:q(Math.floor(at/1000)),transactions:rows.filter(x=>x.blockNumber===q(n)).map(x=>x.transactionHash)};
   }else if(method==="eth_getLogs"){
     const f=params[0];assert.equal(f.address,PNDC);assert.equal(f.topics[0],TRANSFER);
     assert.ok(BigInt(f.toBlock)-BigInt(f.fromBlock)<10n);
     out=rows.filter(r=>BigInt(r.blockNumber)>=BigInt(f.fromBlock)&&BigInt(r.blockNumber)<=BigInt(f.toBlock)&&(f.topics[1]?r.topics[1]===f.topics[1]:r.topics[2]===f.topics[2]));
   }else if(method==="eth_getTransactionReceipt"){
     const logs=rows.filter(r=>r.transactionHash===params[0]),r=logs[0];
     out={status:"0x1",transactionHash:r.transactionHash,blockNumber:r.blockNumber,blockHash:r.blockHash,transactionIndex:r.transactionIndex,logs:logs.map(x=>({...x}))};
   }else throw Error("unexpected method");
   return mutate?mutate(method,params,out):out;
 };
 return {rpc,calls};
}
test("baseline anchors finalized block hash; no log inference or zero",async()=>{
 const m=mock({rows:[event()]});const r=await trackEthereumReceiver(m.rpc,{now:NOW});
 assert.equal(r.evidence.status,"BASELINE");assert.equal(r.evidence.count,null);assert.equal(r.evidence.current,"UNKNOWN");assert.deepEqual(r.checkpoint,checkpoint(111));assert.equal(m.calls.length,2);
});
test("10-block chunks scan both directions, exact deltas, covered zero only when new blocks",async()=>{
 const m=mock();const r=await trackEthereumReceiver(m.rpc,{checkpoint:checkpoint(),now:NOW});
 assert.equal(r.evidence.status,"COVERED");assert.equal(r.evidence.current,"COVERED_ZERO");assert.equal(r.evidence.coveredBlocks,11);assert.equal(r.evidence.count,0);assert.deepEqual(r.checkpoint,checkpoint(111));
 assert.equal(m.calls.filter(x=>x.method==="eth_getLogs").length,4);
 const n=mock({head:111});const same=await trackEthereumReceiver(n.rpc,{checkpoint:r.checkpoint,now:NOW});
 assert.equal(same.evidence.status,"NO_NEW_FINALIZED_BLOCKS");assert.equal(same.evidence.count,null);assert.equal(same.evidence.current,"UNKNOWN");assert.equal(n.calls.length,2);
});
test("positive inbound, outbound and self transfer receipt and canonical block verification; no payout attribution",async()=>{
 const rows=[event(),event({block:102,index:2,from:HOLDER,to:TOPIC,tx:hash(998)}),event({block:103,index:3,from:HOLDER,to:HOLDER,tx:hash(997)})];
 const m=mock({rows}),r=await trackEthereumReceiver(m.rpc,{checkpoint:checkpoint(),now:NOW});
 assert.equal(r.evidence.status,"COVERED");assert.equal(r.evidence.current,"OBSERVED");assert.equal(r.evidence.count,3);
 assert.deepEqual(r.evidence.events.map(x=>x.direction),["in","out","self"]);assert.equal(r.evidence.events[0].rawAmount,"4424911487289546089478429882");
 assert.ok(r.evidence.events.every(x=>x.verification==="RECEIPT_AND_CANONICAL_BLOCK"));assert.equal(r.evidence.settlement,"UNVERIFIED");assert.equal(r.evidence.scoreNeutral,true);
});
test("backlog advances verified bounded interval but never represents current zero; next run resumes without overlap",async()=>{
 const m=mock({head:481});const a=await trackEthereumReceiver(m.rpc,{checkpoint:checkpoint(),now:NOW});
 assert.equal(a.evidence.status,"BACKLOG");assert.equal(a.evidence.current,"UNKNOWN");assert.equal(a.evidence.coveredBlocks,360);assert.equal(a.evidence.remainingBlocks,21);assert.equal(a.checkpoint.cursor,460);assert.ok(m.calls.length<=MAX_CALLS);
 const n=mock({head:481});const b=await trackEthereumReceiver(n.rpc,{checkpoint:a.checkpoint,now:NOW});
 assert.equal(b.evidence.status,"COVERED");assert.equal(b.evidence.fromExclusive,460);assert.equal(b.evidence.coveredBlocks,21);assert.equal(b.checkpoint.cursor,481);
});
test("failure, malformed checkpoint, wrong chain, stale finalized head, rewind and hash mismatch do not advance",async()=>{
 const cases=[{chain:"0x2"},{head:99},{at:NOW-91*60000},{at:NOW+180000},{mutate:(m,p,o)=>m==="eth_getBlockByNumber"&&p[0]===q(100)?{...o,hash:hash(7)}:o},{fail:m=>m==="eth_getLogs"}];
 for(const opts of cases){const m=mock(opts),r=await trackEthereumReceiver(m.rpc,{checkpoint:checkpoint(),now:NOW});assert.equal(r.evidence.status,"UNAVAILABLE_OR_INCOMPLETE");assert.deepEqual(r.checkpoint,checkpoint());assert.equal(r.evidence.count,null);assert.doesNotMatch(JSON.stringify(r),/secret-upstream-message/);}
 const m=mock();const r=await trackEthereumReceiver(m.rpc,{checkpoint:{...checkpoint(),receiver:OTHER},now:NOW});assert.equal(r.evidence.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(m.calls.length,0);
});
test("receipt or canonical mismatch, malformed log metadata and event overflow fail closed",async()=>{
 const opts=[
 {rows:[event()],mutate:(m,p,o)=>m==="eth_getTransactionReceipt"?{...o,status:"0x0"}:o},
 {rows:[event()],mutate:(m,p,o)=>m==="eth_getBlockByNumber"&&p[0]===q(101)?{...o,transactions:[hash(2)]}:o},
 {rows:[event()],mutate:(m,p,o)=>m==="eth_getTransactionReceipt"?{...o,logs:[{...o.logs[0],data:hash(4)}]}:o},
 {rows:[event()],mutate:(m,p,o)=>m==="eth_getLogs"?o.map(x=>({...x,blockHash:hash(4)})):o},
 {rows:[{...event(),blockHash:null}]},
 {rows:Array.from({length:9},(_,i)=>event({index:i}))}
 ];
 for(const input of opts){const r=await trackEthereumReceiver(mock(input).rpc,{checkpoint:checkpoint(),now:NOW});assert.equal(r.evidence.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(r.checkpoint.cursor,100);assert.equal(r.evidence.count,null);}
});
test("max scan and receipt budget bound; large integer exact; no implicit retry",async()=>{
 const rows=Array.from({length:8},(_,i)=>event({block:101+i,index:i,tx:hash(999+i)}));
 const m=mock({head:461,rows});const r=await trackEthereumReceiver(m.rpc,{checkpoint:checkpoint(),now:NOW});
 assert.equal(r.evidence.status,"BACKLOG");assert.equal(r.evidence.count,8);assert.equal(m.calls.length,92);assert.equal(r.evidence.estimatedCuCeiling,MAX_CU);assert.equal(MAX_BLOCKS,360);assert.equal(MAX_CALLS,92);
});
test("legacy projection rejects an empty finalized interval, scanner bounds configurable",async()=>{
 const m=mock({head:100});const empty=await scanEthereumReceiver(m.rpc,{afterBlock:100,chunkBlocks:10,now:NOW});
 assert.equal(empty.count,0);assert.equal(projectSettlement({ethereum:empty,now:NOW}).sources.historicalEthereumReceiver.status,"UNKNOWN");
 const invalid=await scanEthereumReceiver(m.rpc,{afterBlock:100,chunkBlocks:999,now:NOW});assert.equal(invalid.status,"UNAVAILABLE_OR_INCOMPLETE");
});
test("checkpoint file is atomic, locked, preserved on failure and refuses corrupt files",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"eth-settlement-test-"));const file=path.join(dir,"state.json");
 try{
  const first=await runLocalTracker({file,rpc:mock({head:100}).rpc,now:NOW});assert.equal(first.evidence.status,"BASELINE");
  const before=await fs.readFile(file,"utf8");
  const failure=await runLocalTracker({file,rpc:mock({fail:m=>m==="eth_getLogs"}).rpc,now:NOW});assert.equal(failure.evidence.status,"UNAVAILABLE_OR_INCOMPLETE");const failed=JSON.parse(await fs.readFile(file,"utf8"));assert.deepEqual(failed.checkpoint,JSON.parse(before).checkpoint);assert.equal(failed.evidence.current,"UNKNOWN");assert.equal(failed.evidence.count,null);
  await fs.writeFile(file+".lock","active");const m=mock();await assert.rejects(runLocalTracker({file,rpc:m.rpc,now:NOW}));assert.equal(m.calls.length,0);await fs.unlink(file+".lock");
  const second=await runLocalTracker({file,rpc:m.rpc,now:NOW});assert.equal(second.checkpoint.cursor,111);assert.equal(JSON.parse(await fs.readFile(file,"utf8")).checkpoint.cursor,111);
  await fs.writeFile(file,"corrupt");const n=mock();await assert.rejects(runLocalTracker({file,rpc:n.rpc,now:NOW}));assert.equal(n.calls.length,0);assert.equal(await fs.readFile(file,"utf8"),"corrupt");
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test("transport requires private key, masks provider error, and halts queued calls after first failure",async()=>{
 let sent=0;
 const transport=async()=>{sent++;throw Error("secret-upstream-message");};
 assert.throws(()=>createAlchemyTrackerRpc("docs-demo",transport));assert.equal(sent,0);
 const rpc=createAlchemyTrackerRpc("fake_private_key_for_fixture_12345",transport);
 const outcomes=await Promise.allSettled([rpc("eth_getLogs",[]),rpc("eth_getLogs",[])]);
 assert.equal(sent,1);assert.ok(outcomes.every(o=>o.status==="rejected"&&!o.reason.message.includes("secret-upstream-message")));
});
