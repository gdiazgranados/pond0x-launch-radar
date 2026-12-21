"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {runHistoricalControl,createPrivateArchiveRpc}=require("../scripts/mining-settlement-archive-smoke");
const {PNDC,HOLDER,TRANSFER,RECEIVER}=require("../lib/mining-settlement");
const BLOCK="0x178e4f1", HEAD="0x1972012", BH="0x917e26e2fb22a9ae93acf5af2c737a4a25b1a540798c6d783a268168a33045cd";
const TX="0xdc11fc2afa27253c12a343f39ab8ff3681b95ecb860721a738aa1bc3157f931a";
const SENDER="0x000000000000000000000000663dc15d3c1ac63ff12e45ab68fea3f0a883c251";
function fixture(){
  const log={address:PNDC,blockHash:BH,blockNumber:BLOCK,blockTimestamp:"0x69bd80c3",
    data:"0x00000000000000000000000000000000000000000e4c337460f70a0f54131cba",
    logIndex:"0xe0",removed:false,topics:[TRANSFER,SENDER,HOLDER],transactionHash:TX,transactionIndex:"0x27"};
  const transactions=Array.from({length:40},(_,i)=>"0x"+i.toString(16).padStart(64,"0"));transactions[39]=TX;
  return {log,receipt:{status:"0x1",blockNumber:BLOCK,blockHash:BH,transactionHash:TX,
    transactionIndex:"0x27",logs:[{...log}]},canonical:{number:BLOCK,hash:BH,transactions}};
}
function mock(f=fixture(),calls=[]){
  return async(method,params)=>{
    calls.push({method,params});
    if(method==="eth_chainId")return "0x1";
    if(method==="eth_getBlockByNumber")return params[0]==="finalized"?{number:HEAD}:f.canonical;
    if(method==="eth_getTransactionReceipt")return f.receipt;
    assert.equal(method,"eth_getLogs");
    const [filter]=params;
    assert.equal(filter.fromBlock,BLOCK);assert.equal(filter.toBlock,BLOCK);
    assert.equal(filter.address,PNDC);
    if(filter.topics[1]===HOLDER){assert.deepEqual(filter.topics,[TRANSFER,HOLDER]);return [];}
    assert.deepEqual(filter.topics,[TRANSFER,null,HOLDER]);return [f.log];
  };
}
test("complete historical archive control uses six bounded read-only calls and remains settlement-unverified",async()=>{
  const calls=[];const r=await runHistoricalControl(mock(fixture(),calls));
  assert.equal(r.status,"HISTORICAL_CONTROL_VERIFIED");assert.equal(r.rpcCalls,6);
  assert.equal(calls.length,6);assert.equal(r.block,24700145);assert.equal(r.finalized,26681362);
  assert.equal(r.rawAmount,"4424911487289546089478429882");assert.equal(r.receiver,RECEIVER);
  assert.equal(r.settlement,"UNVERIFIED");assert.equal(r.scoreNeutral,true);
});
test("reverted receipt, conflicting canonical hash, missing tx position, changed log amount or duplicate log index fail closed",async()=>{
  const changes=[
    f=>{f.receipt.status="0x0";},
    f=>{f.canonical.hash="0x"+"0".repeat(64);},
    f=>{f.canonical.transactions[39]="0x"+"1".repeat(64);},
    f=>{f.receipt.logs[0].data="0x"+"0".repeat(64);},
    f=>{f.receipt.logs.push({...f.receipt.logs[0]});},
    f=>{f.log.removed=true;},
    f=>{f.receipt.logs[0].removed=true;},
    f=>{f.receipt.logs[0].blockHash="0x"+"2".repeat(64);}
  ];
  for(const change of changes){const f=fixture();change(f);await assert.rejects(runHistoricalControl(mock(f)));}
});
test("private archive RPC rejects absent/demo keys and never calls transport",()=>{
  let called=0;const fake=()=>{called++;throw Error("unexpected");};
  for(const bad of [undefined,"docs-demo","demo","public","https://not-a-key.invalid","key with spaces"])assert.throws(()=>createPrivateArchiveRpc(bad,fake));
  assert.equal(called,0);
});
test("archive transport rejects a failed RPC without revealing its secret or upstream body",async()=>{
  const key="test_key_not_real_123456";
  const rpc=createPrivateArchiveRpc(key,async()=>{throw Error("upstream sensitive url "+key);});
  await assert.rejects(rpc("eth_chainId",[]),{message:"Archive RPC unavailable or invalid response"});
});
test("archive transport rejects mutating methods and enforces six-call ceiling",async()=>{
  let calls=0;const rpc=createPrivateArchiveRpc("test_key_not_real_123456",async(url,options)=>{
    calls++;assert.equal(options.redirect,"error");assert.equal(options.method,"POST");
    const req=JSON.parse(options.body);return new Response(JSON.stringify({jsonrpc:"2.0",id:req.id,result:"0x1"}));
  });
  await assert.rejects(rpc("eth_sendRawTransaction",[]),{message:"Archive RPC safety limit"});
  for(let i=0;i<6;i++)assert.equal(await rpc("eth_chainId",[]),"0x1");
  await assert.rejects(rpc("eth_chainId",[]),{message:"Archive RPC safety limit"});assert.equal(calls,6);
});
