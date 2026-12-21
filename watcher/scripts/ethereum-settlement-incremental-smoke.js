"use strict";
// Manual isolated one-off smoke: real baseline + explicit near-head replay in two adjacent windows.
// No production state, scheduling, alerts, secrets in output, or user-wallet access.
const assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {createAlchemyTrackerRpc}=require("../lib/ethereum-settlement-tracker");
const {runLocalTracker}=require("./ethereum-settlement-tracker");
const MAX_CALLS=20, WINDOW=5;
const methods=new Set(["eth_chainId","eth_getBlockByNumber","eth_getLogs","eth_getTransactionReceipt"]);
const qty=n=>"0x"+n.toString(16),hash=v=>typeof v==="string"&&/^0x[0-9a-f]{64}$/i.test(v);
async function runControlledSmoke(rpc,{now=Date.now()}={}){
  let calls=0;
  const bounded=async(m,p)=>{
    assert.ok(methods.has(m)&&calls<MAX_CALLS,"Smoke RPC cap");
    calls++;return rpc(m,p);
  };
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"pndc-research-smoke-"));
  try{
    const baseline=await runLocalTracker({file:path.join(dir,"baseline.json"),rpc:bounded,now,maxBlocks:WINDOW});
    assert.equal(baseline.evidence.status,"BASELINE");
    assert.equal(baseline.evidence.count,null);
    assert.equal(baseline.evidence.rpcCalls,2);
    const head=baseline.checkpoint.cursor,anchor=head-2*WINDOW;
    assert.ok(anchor>=0&&hash(baseline.checkpoint.blockHash));
    // A DISTINCT temporary replay checkpoint; never rewind the actual baseline.
    const b=await bounded("eth_getBlockByNumber",[qty(anchor),false]);
    assert.ok(b?.number===qty(anchor)&&hash(b.hash),"Replay anchor invalid");
    const replay=path.join(dir,"replay.json");
    await fs.writeFile(replay,JSON.stringify({version:1,checkpoint:{...baseline.checkpoint,cursor:anchor,blockHash:b.hash.toLowerCase()}}),{flag:"wx",mode:0o600});
    const runs=[];
    for(let i=0;i<2;i++){
      const r=await runLocalTracker({file:replay,rpc:bounded,now,maxBlocks:WINDOW});
      const e=r.evidence;
      assert.ok(["COVERED","BACKLOG"].includes(e.status),"Incremental window incomplete");
      assert.equal(e.fromExclusive,anchor+i*WINDOW);
      assert.equal(e.toInclusive,anchor+(i+1)*WINDOW);
      assert.equal(e.coveredBlocks,WINDOW);
      assert.equal(r.checkpoint.cursor,e.toInclusive);
      assert.equal(e.events.length,e.count);
      assert.equal(e.settlement,"UNVERIFIED");
      assert.ok(e.events.every(x=>x.verification==="RECEIPT_AND_CANONICAL_BLOCK"));
      const saved=JSON.parse(await fs.readFile(replay,"utf8"));
      assert.deepEqual(saved.checkpoint,r.checkpoint);
      runs.push({fromExclusive:e.fromExclusive,toInclusive:e.toInclusive,coveredBlocks:e.coveredBlocks,finalized:e.finalized,status:e.status,current:e.current,count:e.count,blockHash:r.checkpoint.blockHash,events:e.events.map(x=>({tx:x.tx,block:x.block,logIndex:x.logIndex,direction:x.direction,rawAmount:x.rawAmount,decimals:x.decimals,blockHash:x.blockHash}))});
    }
    assert.equal(runs[0].toInclusive,runs[1].fromExclusive);
    assert.equal(runs[1].toInclusive,head);
    assert.equal(runs[1].blockHash,baseline.checkpoint.blockHash);
    const ids=runs.flatMap(r=>r.events.map(e=>e.tx+":"+e.logIndex));
    assert.equal(new Set(ids).size,ids.length,"Duplicate replay log");
    return {status:"LIVE_INCREMENTAL_VERIFIED",observedAt:new Date(now).toISOString(),baseline:baseline.checkpoint,replayAnchor:anchor,replayAnchorHash:b.hash.toLowerCase(),windows:runs,coveredBlocks:10,events:ids.length,rpcCalls:calls,estimatedCuCeiling:calls*60,settlement:"UNVERIFIED",scoreNeutral:true};
  }finally{await fs.rm(dir,{recursive:true,force:true});}
}
if(require.main===module)(async()=>{
  const result=await runControlledSmoke(createAlchemyTrackerRpc(process.env.ALCHEMY_ETH_MAINNET_API_KEY));
  console.log("INCREMENTAL_CONTROL",JSON.stringify(result));
})().catch(()=>{console.error("INCREMENTAL_CONTROL_FAILED: missing authorized key, unavailable or inconsistent evidence, or RPC cap");process.exitCode=1;});
module.exports={runControlledSmoke};
