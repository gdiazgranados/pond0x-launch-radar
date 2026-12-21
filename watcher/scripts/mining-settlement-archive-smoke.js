"use strict";
// Explicit one-off archive control for a user-authorized Alchemy Ethereum Free app.
// No default/demo credential, recurring workload, persistence, alert, or broad scan.
const assert = require("node:assert/strict");
const { PNDC, HOLDER, TRANSFER, RECEIVER, scanEthereumReceiver } = require("../lib/mining-settlement");
const BLOCK = 24700145;
const BLOCK_HEX = "0x178e4f1";
const BLOCK_HASH = "0x917e26e2fb22a9ae93acf5af2c737a4a25b1a540798c6d783a268168a33045cd";
const TX = "0xdc11fc2afa27253c12a343f39ab8ff3681b95ecb860721a738aa1bc3157f931a";
const SENDER = "0x663dc15d3c1ac63ff12e45ab68fea3f0a883c251";
const SENDER_TOPIC = "0x"+SENDER.slice(2).padStart(64,"0");
const RAW_AMOUNT = "4424911487289546089478429882";
const DATA = "0x00000000000000000000000000000000000000000e4c337460f70a0f54131cba";
const LOG_INDEX = 224;
const TX_INDEX = 39;
const MAX_CALLS = 6;
const METHODS = new Set(["eth_chainId","eth_getBlockByNumber","eth_getLogs","eth_getTransactionReceipt"]);
const lower = (v) => typeof v === "string" ? v.toLowerCase() : "";

function verifyHistoricalControl(scan, receipt, canonical) {
  // Require exact historical window; never interpret a historical scan as fresh activity.
  assert.ok(scan?.status === "COVERED" && scan.chain === "ethereum" && scan.token === PNDC &&
    scan.receiver === RECEIVER && scan.cursor === BLOCK && scan.target === BLOCK &&
    Number.isSafeInteger(scan.finalized) && scan.finalized > BLOCK &&
    Number.isSafeInteger(scan.count) && scan.count > 0 &&
    Array.isArray(scan.events) && scan.count === scan.events.length,"Historical receiver coverage incomplete");
  const matches = scan.events.filter(x=>x.tx===TX && x.block===BLOCK && x.logIndex===LOG_INDEX);
  assert.ok(matches.length===1 && matches[0].direction==="in" && matches[0].from===SENDER &&
    matches[0].to===RECEIVER && matches[0].rawAmount===RAW_AMOUNT && matches[0].decimals===18,
    "Exact historical receiver event missing or inconsistent");
  assert.ok(receipt?.status==="0x1" && lower(receipt.transactionHash)===TX &&
    receipt.blockNumber===BLOCK_HEX && lower(receipt.blockHash)===BLOCK_HASH &&
    receipt.transactionIndex==="0x27" && Array.isArray(receipt.logs),"Receipt not successful or inconsistent");
  const rows=receipt.logs.filter(log=>log?.logIndex==="0xe0");
  assert.ok(rows.length===1,"Receipt log index missing or duplicated");
  const [log]=rows;
  assert.ok(log.removed===false && lower(log.address)===PNDC && lower(log.transactionHash)===TX &&
    log.transactionIndex==="0x27" && log.blockNumber===BLOCK_HEX && lower(log.blockHash)===BLOCK_HASH &&
    lower(log.data)===DATA && Array.isArray(log.topics) && log.topics.length===3 &&
    log.topics.map(lower).join("|")===[TRANSFER,SENDER_TOPIC,HOLDER].join("|") &&
    BigInt(log.data).toString()===RAW_AMOUNT,"Receipt transfer does not match the historical event");
  assert.ok(canonical?.number===BLOCK_HEX && lower(canonical.hash)===BLOCK_HASH &&
    Array.isArray(canonical.transactions) && lower(canonical.transactions[TX_INDEX])===TX,
    "Canonical block does not contain the expected transaction");
  return { status:"HISTORICAL_CONTROL_VERIFIED",chain:"ethereum",block:BLOCK,blockHash:BLOCK_HASH,
    finalized:scan.finalized,tx:TX,logIndex:LOG_INDEX,rawAmount:RAW_AMOUNT,decimals:18,
    receiver:RECEIVER,coveredEvents:scan.count,settlement:"UNVERIFIED",scoreNeutral:true };
}

async function runHistoricalControl(rpc) {
  let calls=0;
  const bounded=async(method,params)=>{
    if (!METHODS.has(method)||++calls>MAX_CALLS) throw Error("Archive RPC safety limit");
    return rpc(method,params);
  };
  const scan=await scanEthereumReceiver(bounded,{afterBlock:BLOCK-1,throughBlock:BLOCK});
  if(scan.status!=="COVERED") throw Error("Historical directional log coverage incomplete");
  const [receipt,canonical]=await Promise.all([
    bounded("eth_getTransactionReceipt",[TX]),
    bounded("eth_getBlockByNumber",[BLOCK_HEX,false])
  ]);
  return {...verifyHistoricalControl(scan,receipt,canonical),rpcCalls:calls};
}

function createPrivateArchiveRpc(key,fetchImpl=fetch) {
  // The docs-demo key is for interactive documentation, never automated execution.
  if(typeof key!=="string"||! /^[A-Za-z0-9_-]{20,128}$/.test(key)||/^(docs-demo|demo|public)$/i.test(key))
    throw Error("Authorized private Alchemy Ethereum app API key required");
  let requests=0;
  return async(method,params)=>{
    if(!METHODS.has(method)||++requests>MAX_CALLS) throw Error("Archive RPC safety limit");
    const id=requests;
    try {
      const r=await fetchImpl("https://eth-mainnet.g.alchemy.com/v2/"+key,{
        method:"POST",headers:{"content-type":"application/json"},redirect:"error",
        body:JSON.stringify({jsonrpc:"2.0",id,method,params}),signal:AbortSignal.timeout(9000)
      });
      if(!r.ok||!r.body) throw Error("RPC unavailable");
      const reader=r.body.getReader(), decoder=new TextDecoder();let size=0,body="";
      try {
        for(;;){const {done,value}=await reader.read();if(done){body+=decoder.decode();break;}
          size+=value.byteLength;if(size>1024*1024){await reader.cancel();throw Error("RPC response limit");}
          body+=decoder.decode(value,{stream:true});}
      }finally{reader.releaseLock();}
      const obj=JSON.parse(body);
      if(obj.jsonrpc!=="2.0"||obj.id!==id||obj.error||!Object.hasOwn(obj,"result")||obj.result===null)
        throw Error("RPC invalid");
      return obj.result;
    }catch{throw Error("Archive RPC unavailable or invalid response");} // No upstream message, URL or key.
  };
}
if(require.main===module){
  (async()=>{const rpc=createPrivateArchiveRpc(process.env.ALCHEMY_ETH_MAINNET_API_KEY);
    console.log("ARCHIVE_CONTROL",JSON.stringify(await runHistoricalControl(rpc)));
  })().catch(()=>{console.error("ARCHIVE_CONTROL_FAILED: missing authorized private provider key, incomplete RPC coverage or inconsistent evidence");process.exitCode=1;});
}
module.exports={runHistoricalControl,verifyHistoricalControl,createPrivateArchiveRpc};
