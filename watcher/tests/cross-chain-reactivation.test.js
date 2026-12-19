"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {A,TRANSFER,SPL,emptyState,observe,ethEvents,solEvents,classifySol,deliver,validateState}=require("../cross-chain-reactivation");
const hash="0x"+"a".repeat(64), from="0x"+"0".repeat(24)+"b".repeat(40), topic=a=>"0x"+a.slice(2).toLowerCase().padStart(64,"0");
const txSig="C".repeat(88), account="B".repeat(44);
function ethMock(head=100,logs=[]){return async(m,p)=>{
 if(m==="eth_chainId")return "0x1";
 if(m==="eth_getBlockByNumber")return {number:"0x"+head.toString(16)};
 if(m==="eth_getLogs")return logs.filter(l=>l.address===p[0].address&&Number(l.blockNumber)>=Number(p[0].fromBlock)&&Number(l.blockNumber)<=Number(p[0].toBlock)&&(p[0].topics[1]===l.topics[1]||p[0].topics[2]===l.topics[2]));
 throw Error("unexpected");
};}
function solMock(head=100,refs=[],tx){return async(m,p)=>{
 if(m==="getSlot")return head;
 if(m==="getTokenAccountsByOwner")return {context:{slot:head},value:[{pubkey:account,account:{owner:SPL,data:{parsed:{info:{mint:A.wpond,owner:A.distributor}}}}}]};
 if(m==="getSignaturesForAddress")return p[0]===A.wormholeMint?refs:[];
 if(m==="getTransaction")return tx;
 throw Error("unexpected");
};}
const log={address:A.pndc,removed:false,transactionHash:hash,blockNumber:"0x65",logIndex:"0x0",data:"0x100",topics:[TRANSFER,from,topic(A.wormhole)]};
test("first observation establishes baseline without alerts",async()=>{
 const s=await observe(emptyState(),ethMock(),solMock(),"1-1");
 assert.equal(s.deliveries.length,0);for(const k of Object.keys(s.coverage))assert.equal(s.coverage[k].status,"BASELINE");
 assert.equal(s.cursors.wormhole.position,100);
});
test("finalized Ethereum new evidence reserved once, overlaps cannot duplicate",async()=>{
 let s=await observe(emptyState(),ethMock(),solMock(),"1-1");
 s=await observe(s,ethMock(110,[log,log]),solMock(110),"2-1");
 assert.equal(s.deliveries.length,1);assert.equal(s.deliveries[0].counts.wormhole,1);assert.equal(s.deliveries[0].status,"RESERVED");
 assert.match(s.deliveries[0].message,/etherscan.io\/tx/);
 s=await observe(s,ethMock(110,[log]),solMock(110),"3-1");
 assert.equal(s.deliveries.length,1);assert.equal(s.deliveries[0].status,"UNCONFIRMED");
});
test("Ethereum scan caps backlog and never silently skips",async()=>{
 const r=await ethEvents(ethMock(10000),"wormhole",100,10000);
 assert.equal(r.position,1900);assert.equal(r.status,"BACKLOG");
});
test("Solana exact parsed mint inside CPI; unrelated mint ignored",async()=>{
 const tx={slot:101,meta:{err:null,innerInstructions:[{instructions:[{programId:SPL,parsed:{type:"mintTo",info:{mint:A.wormholeMint}}},{programId:SPL,parsed:{type:"burn",info:{mint:A.wpond}}}]}]},transaction:{message:{instructions:[]}}};
 const r=await solEvents(solMock(110,[{signature:txSig,slot:101,err:null}],tx),"wormholeMint",100,110,[A.wormholeMint]);
 assert.equal(r.events.length,1);assert.equal(r.events[0].kind,"mint");assert.equal(r.position,110);
});
test("distributor exact token account only, internal distinguished",()=>{
 const tx={slot:101,meta:{err:null,innerInstructions:[]},transaction:{message:{instructions:[{programId:SPL,parsed:{type:"transfer",info:{source:account,destination:"D".repeat(44)}}},{programId:SPL,parsed:{type:"transferChecked",info:{mint:A.wormholeMint,source:account}}},{programId:SPL,parsed:{type:"transfer",info:{source:account,destination:account}}}]}}};
 const r=classifySol(tx,{signature:txSig,position:101},"distributor",[account]);
 assert.deepEqual(r.map(x=>x.kind),["out","internal"]);
});
test("RPC error preserves affected cursor independently, does not mean quiet",async()=>{
 const s=await observe(emptyState(),ethMock(),solMock(),"1-1");
 const bad=await observe(s,async()=>{throw Error("secret");},solMock(120),"2-1");
 assert.equal(bad.cursors.wormhole.position,100);assert.equal(bad.coverage.wormhole.status,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(bad.cursors.wormholeMint.position,120);assert.doesNotMatch(JSON.stringify(bad),/secret/);
});
test("Solana incomplete pagination preserves cursor",async()=>{
 const refs=Array.from({length:30},(_,i)=>({signature:"C".repeat(86)+"AB"[i%2]+"D",slot:150-i,err:null}));
 await assert.rejects(solEvents(solMock(160,refs),"wormholeMint",100,160,[A.wormholeMint]),/page|coverage/);
});
test("Telegram sends only current reserved evidence, no retries on uncertainty",async()=>{
 let s=await observe(emptyState(),ethMock(),solMock(),"1-1");
 s=await observe(s,ethMock(110,[log]),solMock(110),"2-1");
 let calls=0;
 const f=async(_url,opts)=>{calls++;const body=JSON.parse(opts.body);assert.match(body.text,/not proof/);return {ok:true,json:async()=>({ok:true,result:{message_id:123}})};};
 assert.equal(await deliver(s,"1-1","fake","fake",f),false);
 assert.equal(await deliver(s,"2-1","fake","fake",f),true);
 assert.equal(await deliver(s,"2-1","fake","fake",f),false);
 assert.equal(calls,1);assert.equal(s.deliveries[0].status,"SENT");
});
test("missing credentials and network failures are explicit without automatic retry",async()=>{
 let s=await observe(emptyState(),ethMock(),solMock(),"1-1");
 s=await observe(s,ethMock(110,[log]),solMock(110),"2-1");
 const copy=structuredClone(s);
 await deliver(s,"2-1",null,null);assert.equal(s.deliveries[0].status,"NOT_SENT_MISSING_CREDENTIALS");
 await deliver(copy,"2-1","fake","fake",async()=>{throw Error("secret");});assert.equal(copy.deliveries[0].status,"UNCONFIRMED");assert.doesNotMatch(JSON.stringify(copy),/secret/);
});
test("corrupt state fails closed",()=>assert.throws(()=>validateState({version:1,cursors:{wormhole:{position:-1}},coverage:{},deliveries:[]})));
