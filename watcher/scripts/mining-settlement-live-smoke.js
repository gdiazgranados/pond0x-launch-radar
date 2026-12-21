"use strict";
// Explicit one-off read-only verification. No credential, DB, writes or alert.
const assert = require("node:assert/strict");
const { scanEthereumReceiver } = require("../lib/mining-settlement");
const ENDPOINT = "https://ethereum-rpc.publicnode.com";
const KNOWN_BLOCK = 24700145;
const KNOWN_TX = "0xdc11fc2afa27253c12a343f39ab8ff3681b95ecb860721a738aa1bc3157f931a";
const KNOWN_AMOUNT = "4424911487289546089478429882";
const allowed = new Set(["eth_chainId", "eth_getBlockByNumber", "eth_getLogs"]);
let calls = 0;
async function rpc(method, params) {
  if (!allowed.has(method) || ++calls > 16) throw Error("RPC safety limit");
  const id = calls;
  const response = await fetch(ENDPOINT, { method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({jsonrpc:"2.0",id,method,params}), redirect:"error", signal:AbortSignal.timeout(9000) });
  if (!response.ok || !response.body) throw Error("public RPC unavailable");
  const reader = response.body.getReader(); const decoder = new TextDecoder(); let n = 0, body = "";
  try { for (;;) { const {done,value} = await reader.read(); if (done) {body+=decoder.decode();break;} n+=value.byteLength;if(n>1024*1024){await reader.cancel();throw Error("RPC response too large");}body+=decoder.decode(value,{stream:true}); } } finally {reader.releaseLock();}
  const j = JSON.parse(body);
  if (j.jsonrpc!=="2.0" || j.id!==id || j.error || !Object.hasOwn(j,"result") || j.result===null) throw Error("invalid RPC response");
  return j.result;
}
async function main(){
  // baseline uses real chain ID and finalized head. A bounded recent scan deliberately
  // starts ~300 finalized blocks before baseline; it is not a persistent cursor.
  const baseline=await scanEthereumReceiver(rpc);
  console.log("BASELINE",JSON.stringify(baseline));
  assert.equal(baseline.status,"BASELINE","Cannot verify finalized Ethereum head");
  // Historical positive control: explicit one-block window, checked against
  // the provider's actual finalized head.
  assert.ok(baseline.finalized>=KNOWN_BLOCK,"Historical block not finalized");
  const historical=await scanEthereumReceiver(rpc,{afterBlock:KNOWN_BLOCK-1,throughBlock:KNOWN_BLOCK});
  const positive=historical.events.find(e=>e.tx===KNOWN_TX && e.block===KNOWN_BLOCK && e.direction==="in" && e.rawAmount===KNOWN_AMOUNT);
  console.log("HISTORICAL_CONTROL",JSON.stringify({status:historical.status,block:KNOWN_BLOCK,count:historical.count,matchingEvent:positive??null}));
  const recentStart=Math.max(0,baseline.finalized-300);
  const recent=await scanEthereumReceiver(rpc,{afterBlock:recentStart});
  console.log("RECENT_FINALIZED_WINDOW",JSON.stringify({startExclusive:recentStart,...recent}));
  console.log("RPC_CALLS",calls);
  assert.equal(historical.status,"COVERED","Historical control unavailable or incomplete");
  assert.ok(positive,"Exact historical transaction/recipient/amount not found");
  assert.equal(recent.status,"COVERED","Recent coverage incomplete");
  console.log("LIVE_SMOKE_PASSED: historical positive control and recent finalized PNDC receiver window. Not proof of mining settlement.");
}
if(require.main===module)main().catch(e=>{console.error("LIVE_SMOKE_FAILED",e.message);process.exitCode=1;});
