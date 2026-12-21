"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { PNDC, RECEIVER, TRANSFER, HOLDER, scanEthereumReceiver, projectSettlement } = require("../lib/mining-settlement");
const NOW = Date.parse("2026-12-21T20:46:00Z"), AT = "2026-12-21T20:35:43Z";
const OTHER = "0x" + "0".repeat(24) + "1".repeat(40);
const q = n => "0x" + n.toString(16);
const log = (from = OTHER, to = HOLDER, index = 0, amount = 123n) => ({ address: PNDC, removed: false, blockNumber: q(101), logIndex: q(index), transactionHash: "0x"+"a".repeat(64), topics: [TRANSFER,from,to], data:"0x"+amount.toString(16).padStart(64,"0") });
function rpc({ chain = "0x1", head = 102, rows = [] } = {}) {
  return async (method, params) => {
    if (method === "eth_chainId") return chain;
    if (method === "eth_getBlockByNumber") { assert.deepEqual(params,["finalized",false]); return { number: q(head) }; }
    assert.equal(method,"eth_getLogs"); const [f]=params; assert.equal(f.address,PNDC);
    return rows.filter(r=>BigInt(r.blockNumber)>=BigInt(f.fromBlock) && BigInt(r.blockNumber)<=BigInt(f.toBlock) && (f.topics[1] ? r.topics[1]===f.topics[1] : r.topics[2]===f.topics[2]));
  };
}
test("initial baseline never reports a historical event",async()=>{const r=await scanEthereumReceiver(rpc({rows:[log()]}),{now:NOW});assert.equal(r.status,"BASELINE");assert.equal(r.cursor,102);assert.equal(r.count,null);assert.deepEqual(r.events,[]);});
test("finalized exact PNDC in/out/self; self deduped and amounts exact",async()=>{const amount=4424911487289546089478429882n;const r=await scanEthereumReceiver(rpc({rows:[log(OTHER,HOLDER,0,amount),log(HOLDER,OTHER,1),log(HOLDER,HOLDER,2)]}),{afterBlock:100,now:NOW});assert.equal(r.status,"COVERED");assert.equal(r.count,3);assert.deepEqual(r.events.map(e=>e.direction),["in","out","self"]);assert.equal(r.events[0].rawAmount,amount.toString());assert.equal(r.events[0].to,RECEIVER);assert.equal(r.cursor,102);});
test("covered zero and backlog are distinct",async()=>{const r=await scanEthereumReceiver(rpc(),{afterBlock:100,now:NOW});assert.equal(r.status,"COVERED");assert.equal(r.count,0);const b=await scanEthereumReceiver(rpc({head:3001}),{afterBlock:100,now:NOW});assert.equal(b.status,"BACKLOG");assert.equal(b.cursor,1900);assert.equal(b.finalized,3001);});
test("wrong chain, removed log, wrong token, malformed log, RPC failure do not advance",async()=>{const cases=[rpc({chain:"0x2"}),rpc({rows:[{...log(),removed:true}]}),rpc({rows:[{...log(),address:RECEIVER}]}),rpc({rows:[{...log(),data:"0x123"}]}),async()=>{throw Error("RPC failure")},rpc({head:99})];for(const fn of cases){const r=await scanEthereumReceiver(fn,{afterBlock:100,now:NOW});assert.equal(r.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(r.cursor,100);assert.equal(r.count,null);}});
test("overflow and contradictory same-log data fail closed",async()=>{for(const rows of [Array.from({length:201},(_,i)=>log(OTHER,HOLDER,i)),[log(),log(OTHER,HOLDER,0,124n)]]){const r=await scanEthereumReceiver(rpc({rows}),{afterBlock:100,now:NOW});assert.equal(r.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(r.cursor,100);assert.equal(r.count,null);}});
function fixture() {return { now:NOW, drift:{schemaVersion:1,checkedAt:AT,networkIntelligence:{transport:"SUBSCRIPTION_CONFIRMED",publicProgress:{version:1,validFrames:18,runningWithReward:17,claiming:1,overflow:0}},blockengineCapture:{latest:{version:1,observedAt:AT,transport:"confirmed",sample:{frames:1,nonEmptyFrames:0,emptyFrames:1,overflow:0,overflowRows:0,overflowFrames:0},matched:0}}}, chain:{generatedAt:AT,chainObservability:{status:"HEALTHY"},dataCoverage:{distributor:{coverageComplete:true,horizonMinutes:1440}},windows:{"24h":{rewardTransfers:0}}},crossChain:{version:1,coverage:{distributor:{status:"COVERED",checkedAt:AT,events:0},debridge:{status:"COVERED",checkedAt:AT,events:0},wormhole:{status:"UNAVAILABLE_OR_INCOMPLETE",checkedAt:AT,events:null},wormholeMint:{status:"COVERED",checkedAt:AT,events:0}}}};}
test("sampled claim and covered zeros remain unverified; missing ETH receiver is unknown",()=>{const r=projectSettlement(fixture());assert.equal(r.settlement,"UNVERIFIED");assert.equal(r.scoreNeutral,true);assert.equal(r.sources.publicProgress.claimingFrames,1);assert.equal(r.sources.blockengineNonEmptyFrames.status,"COVERED_ZERO");assert.equal(r.sources.historicalDistributor24h.status,"COVERED_ZERO");assert.equal(r.sources.finalizedCrossChainRoutes.wormhole.count,null);assert.equal(r.sources.historicalEthereumReceiver.count,null);});
test("stale inputs, no pool frames, overflow and incomplete coverage are not zero",()=>{let f=fixture();f.now+=3*3600000;let r=projectSettlement(f);assert.equal(r.sources.publicProgress.status,"UNKNOWN");assert.equal(r.sources.blockengineNonEmptyFrames.count,null);assert.equal(r.sources.historicalDistributor24h.count,null);assert.equal(r.sources.finalizedCrossChainRoutes.distributor.count,null);f=fixture();f.drift.blockengineCapture.latest.sample.frames=0;f.drift.blockengineCapture.latest.sample.emptyFrames=0;f.drift.networkIntelligence.publicProgress.overflow=1;f.chain.dataCoverage.distributor.coverageComplete=false;r=projectSettlement(f);assert.equal(r.sources.blockengineNonEmptyFrames.count,null);assert.equal(r.sources.publicProgress.claimingFrames,null);assert.equal(r.sources.historicalDistributor24h.count,null);});
test("DLN candidate, bridge event, distribution and ETH movement cannot prove payout",async()=>{const f=fixture();f.drift.blockengineCapture.latest.sample.nonEmptyFrames=1;f.drift.blockengineCapture.latest.sample.emptyFrames=0;f.drift.blockengineCapture.latest.matched=1;f.crossChain.coverage.debridge.events=1;f.chain.windows["24h"].rewardTransfers=2;f.ethereum=await scanEthereumReceiver(rpc({rows:[log()]}),{afterBlock:100,now:NOW});const r=projectSettlement(f);assert.equal(r.sources.historicalEthereumReceiver.count,1);assert.equal(r.sources.dlnIndexMatches.count,1);assert.equal(r.settlement,"UNVERIFIED");});
test("explicit historical window is constrained by actual finalized head",async()=>{let calls=0;const underlying=rpc({head:3001,rows:[log()]});const r=await scanEthereumReceiver(async(m,p)=>{calls++;if(m==="eth_getLogs"){assert.equal(p[0].fromBlock,q(101));assert.equal(p[0].toBlock,q(101));}return underlying(m,p);},{afterBlock:100,throughBlock:101,now:NOW});assert.equal(r.status,"COVERED");assert.equal(r.cursor,101);assert.equal(r.target,101);assert.equal(r.finalized,3001);assert.equal(r.count,1);assert.equal(calls,4);const invalid=await scanEthereumReceiver(rpc({head:102}),{afterBlock:100,throughBlock:103,now:NOW});assert.equal(invalid.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(invalid.cursor,100);});
test("historical positive control does not project as recent settlement activity",async()=>{const f=fixture();f.ethereum=await scanEthereumReceiver(rpc({head:3001,rows:[log()]}),{afterBlock:100,throughBlock:101,now:NOW});assert.equal(f.ethereum.count,1);assert.equal(projectSettlement(f).sources.historicalEthereumReceiver.count,null);});

// Real public log observed in Alchemy's Ethereum eth_getLogs interactive response
// on 2026-12-21. Transport/finality are mocked; this is an offline replay, not a live smoke.
test("replay independently observed March 20 PNDC historical control without fresh attribution",async()=>{
  const actual={
    address:"0x423f4e6138e475d85cf7ea071ac92097ed631eea",
    blockHash:"0x917e26e2fb22a9ae93acf5af2c737a4a25b1a540798c6d783a268168a33045cd",
    blockNumber:"0x178e4f1",
    blockTimestamp:"0x69bd80c3",
    data:"0x00000000000000000000000000000000000000000e4c337460f70a0f54131cba",
    logIndex:"0xe0",
    removed:false,
    topics:[
      "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
      "0x000000000000000000000000663dc15d3c1ac63ff12e45ab68fea3f0a883c251",
      "0x00000000000000000000000093b666368cedf422897b1dca93936ba0d6b2f3e2"
    ],
    transactionHash:"0xdc11fc2afa27253c12a343f39ab8ff3681b95ecb860721a738aa1bc3157f931a",
    transactionIndex:"0x27"
  };
  const r=await scanEthereumReceiver(rpc({head:26681298,rows:[actual]}),{afterBlock:24700144,throughBlock:24700145,now:NOW});
  assert.equal(r.status,"COVERED");
  assert.equal(r.count,1);
  assert.deepEqual(r.events[0],{
    id:actual.transactionHash+":224",tx:actual.transactionHash,block:24700145,logIndex:224,
    direction:"in",from:"0x663dc15d3c1ac63ff12e45ab68fea3f0a883c251",to:RECEIVER,
    rawAmount:"4424911487289546089478429882",decimals:18
  });
  assert.equal(new Date(Number(BigInt(actual.blockTimestamp))*1000).toISOString(),"2026-03-20T17:15:47.000Z");
  const projection=projectSettlement({...fixture(),ethereum:r});
  assert.equal(projection.sources.historicalEthereumReceiver.status,"UNKNOWN");
  assert.equal(projection.settlement,"UNVERIFIED");
});
