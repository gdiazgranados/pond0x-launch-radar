"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {runControlledSmoke}=require("../scripts/ethereum-settlement-incremental-smoke");
const {PNDC,TRANSFER,HOLDER}=require("../lib/mining-settlement");
const now=Date.parse("2026-12-21T21:36:00Z"),q=n=>"0x"+n.toString(16),hash=n=>"0x"+n.toString(16).padStart(64,"0");
function rpc({bad=false,advance=false}={}){
 let calls=0,heads=0;
 return async(m,p)=>{
   calls++;assert.ok(calls<=20);
   if(m==="eth_chainId")return "0x1";
   if(m==="eth_getBlockByNumber"){
      const n=p[0]==="finalized"?(++heads===1||!advance?100:132):Number(BigInt(p[0]));
      return {number:q(n),hash:hash(n),timestamp:q(Math.floor(now/1000)-900),transactions:[]};
   }
   assert.equal(m,"eth_getLogs");assert.equal(p[0].address,PNDC);assert.equal(p[0].topics[0],TRANSFER);
   assert.ok(p[0].topics[1]===HOLDER||p[0].topics[2]===HOLDER);
   assert.equal(BigInt(p[0].toBlock)-BigInt(p[0].fromBlock),4n);
   if(bad)throw Error("fixture provider unavailable");
   return [];
 };
}
test("bounded replay covers two consecutive five-block windows and exact baseline hash",async()=>{
 const r=await runControlledSmoke(rpc(),{now});
 assert.equal(r.status,"LIVE_INCREMENTAL_VERIFIED");assert.equal(r.coveredBlocks,10);
 assert.equal(r.rpcCalls,14);assert.equal(r.events,0);assert.equal(r.windows[0].current,"UNKNOWN");assert.equal(r.windows[1].current,"COVERED_ZERO");assert.equal(r.settlement,"UNVERIFIED");
});
test("head advancement preserves exact replay coverage, not current zero",async()=>{
 const r=await runControlledSmoke(rpc({advance:true}),{now});
 assert.equal(r.windows[1].current,"UNKNOWN");assert.equal(r.windows[1].status,"BACKLOG");
 assert.equal(r.coveredBlocks,10);assert.equal(r.rpcCalls,15);
});
test("failed directional coverage cannot verify replay",async()=>{
 await assert.rejects(runControlledSmoke(rpc({bad:true}),{now}));
});
