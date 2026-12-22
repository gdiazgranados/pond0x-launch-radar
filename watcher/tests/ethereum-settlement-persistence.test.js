"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {execFileSync}=require("node:child_process");
const {PNDC,RECEIVER,TRANSFER,HOLDER}=require("../lib/mining-settlement");
const {MAX_CU}=require("../lib/ethereum-settlement-tracker");
const {runPersistentTracker,publicView,decodeState,BUDGET_CU,ROLLING_MS,LEASE_MS,MAX_RESERVATIONS}=require("../lib/ethereum-settlement-persistence");
const {createResearchGitStore,BRANCH,STATE_PATH}=require("../lib/ethereum-settlement-git-store");
const NOW=Date.parse("2026-12-21T21:36:00Z"),q=n=>"0x"+n.toString(16),hash=n=>"0x"+n.toString(16).padStart(64,"0"),id=n=>"00000000-0000-0000-0000-"+n.toString(16).padStart(12,"0");
function memory(initial=null){
 let revision=0,value=structuredClone(initial);
 return {read:async()=>({revision,value:structuredClone(value)}),cas:async(expected,next)=>{if(revision!==expected)return false;value=structuredClone(next);revision++;return true;}};
}
function mock({head=111,clock=()=>NOW,fail=null,event=false}={}){
 let calls=[];
 const tx=hash(999),from="0x"+"0".repeat(24)+"1".repeat(40);
 const row={address:PNDC,removed:false,blockNumber:q(101),blockHash:hash(101),transactionHash:tx,transactionIndex:"0x0",logIndex:"0x0",topics:[TRANSFER,from,HOLDER],data:hash(1)};
 const rpc=async(method,params)=>{
   calls.push({method,params});
   if(fail===method)throw Error("secret fixture");
   if(method==="eth_chainId")return "0x1";
   if(method==="eth_getBlockByNumber"){
     const n=params[0]==="finalized"?head:Number(BigInt(params[0]));
     return {number:q(n),hash:hash(n),timestamp:q(Math.floor(clock()/1000)-900),transactions:event&&n===101?[tx]:[]};
   }
   if(method==="eth_getLogs"){const f=params[0];assert.ok(BigInt(f.toBlock)-BigInt(f.fromBlock)<10n);
     return event&&BigInt(f.fromBlock)<=101n&&BigInt(f.toBlock)>=101n&&f.topics[2]===HOLDER?[row]:[];
   }
   if(method==="eth_getTransactionReceipt")return {status:"0x1",transactionHash:tx,blockNumber:q(101),blockHash:hash(101),transactionIndex:"0x0",logs:[row]};
   throw Error("unexpected method");
 };
 return {rpc,calls};
}
const run=(store,m,n,clock=()=>NOW,extra={})=>runPersistentTracker({store,rpc:m.rpc,attemptId:id(n),clock,...extra});
const pending=()=>{
 let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};
};
test("quota is committed before first RPC; cursor survives restart and adjacent windows",async()=>{
 const store=memory(),first=mock({head:100});
 const rpc=async(...args)=>{const {value}=await store.read();assert.equal(value.evidence.status,"PENDING");assert.equal(value.reservations.length,1);return first.rpc(...args);};
 const a=await run(store,{rpc},1);assert.equal(a.outcome,"BASELINE");assert.equal(a.public.current,"UNKNOWN");assert.equal(a.public.reservedCu,MAX_CU);
 const restart=memory((await store.read()).value),m=mock();const b=await run(restart,m,2);
 assert.equal(b.outcome,"COVERED");assert.equal(b.public.current,"COVERED_ZERO");assert.equal(b.public.fromExclusive,100);assert.equal(b.public.toInclusive,111);assert.equal(b.public.count,0);assert.equal(b.public.reservedCu,2*MAX_CU);
 assert.equal(publicView((await restart.read()).value,NOW+91*60000).current,"UNKNOWN");
 const c=await run(restart,m,3);assert.equal(c.outcome,"NO_NEW_FINALIZED_BLOCKS");assert.equal(c.public.count,null);
});
test("positive verified coverage retains counts and cursor but discards raw logs",async()=>{
 const s=memory();await run(s,mock({head:100}),1);
 const r=await run(s,mock({event:true}),2);assert.equal(r.public.current,"OBSERVED");assert.equal(r.public.count,1);assert.equal(r.public.settlement,"UNVERIFIED");assert.equal(r.public.scoreNeutral,true);
 const raw=JSON.stringify((await s.read()).value);assert.doesNotMatch(raw,/events|transactionHash|rawAmount|secret fixture|token.*auth/i);assert.ok(!raw.includes(hash(999)));
});
test("simultaneous attempts only one sends RPCs",async()=>{
 const s=memory(),entered=pending(),release=pending(),a=mock(),b=mock();
 const task=run(s,{rpc:async(...args)=>{entered.resolve();await release.promise;return a.rpc(...args);}},1);
 await entered.promise;const second=await run(s,b,2);assert.equal(second.status,"BUSY");assert.equal(b.calls.length,0);
 release.resolve();assert.equal((await task).status,"COMMITTED");assert.equal((await s.read()).value.reservations.length,1);
});
test("RPC failures preserve last checkpoint, charge quota, remove stale zero and dedupe attempt id",async()=>{
 const s=memory();await run(s,mock({head:100}),1);await run(s,mock({head:111}),2);
 const failing=mock({head:122,fail:"eth_getLogs"});const r=await run(s,failing,3);
 assert.equal(r.outcome,"UNAVAILABLE_OR_INCOMPLETE");assert.equal(r.public.current,"UNKNOWN");assert.equal(r.public.count,null);assert.equal(r.public.reservedCu,3*MAX_CU);assert.equal((await s.read()).value.checkpoint.cursor,111);
 assert.doesNotMatch(JSON.stringify((await s.read()).value),/secret fixture/);
 const m=mock();assert.equal((await run(s,m,3)).status,"ALREADY_RESERVED");assert.equal(m.calls.length,0);
});
test("reservation CAS failure sends no RPC",async()=>{
 const s={read:async()=>({revision:0,value:null}),cas:async()=>false};const m=mock();assert.equal((await run(s,m,1)).status,"RESERVATION_CONFLICT");assert.equal(m.calls.length,0);
});
test("publication conflict retains pending reservation, no automatic RPC replay",async()=>{
 let now=NOW,clock=()=>now;const mem=memory();await run(mem,mock({head:100}),1);let cas=0;
 const s={read:mem.read,cas:async(...args)=>++cas===1?mem.cas(...args):false};
 const m=mock(),r=await run(s,m,2,clock);assert.equal(r.status,"PUBLISH_CONFLICT");assert.equal(cas,4);const calls=m.calls.length;assert.equal(calls,7);
 assert.equal((await mem.read()).value.checkpoint.cursor,100);assert.equal(publicView((await mem.read()).value,now).current,"UNKNOWN");
 const b=mock({clock});assert.equal((await run(mem,b,3,clock)).status,"BUSY");assert.equal(b.calls.length,0);
 now+=LEASE_MS+1;const c=await run(mem,b,3,clock);assert.equal(c.public.toInclusive,111);assert.equal(c.public.reservedCu,3*MAX_CU);assert.equal(m.calls.length,calls);
});
test("expired worker cannot send additional RPCs or overwrite newer checkpoint",async()=>{
 let now=NOW,clock=()=>now;const s=memory();await run(s,mock({head:100}),1);
 const entered=pending(),release=pending(),a=mock({head:111,clock}),b=mock({head:122,clock});
 const task=run(s,{rpc:async(...args)=>{entered.resolve();await release.promise;return a.rpc(...args);}},2,clock);
 await entered.promise;now+=LEASE_MS+1;const winner=await run(s,b,3,clock);assert.equal(winner.public.toInclusive,122);
 release.resolve();assert.equal((await task).status,"LEASE_LOST");assert.equal(a.calls.length,1);assert.equal((await s.read()).value.checkpoint.cursor,122);
});
test("reservation publication error fails closed without calling RPC",async()=>{
 const s={read:async()=>({revision:0,value:null}),cas:async()=>{throw Error("unconfirmed write");}};const m=mock();
 await assert.rejects(run(s,m,1));assert.equal(m.calls.length,0);
});
test("rolling budget exhausted caps reserved CU and expires without resetting checkpoint",async()=>{
 const s=memory();await run(s,mock({head:100}),1);
 const initial=(await s.read()).value;
 initial.reservations=Array.from({length:MAX_RESERVATIONS},(_,i)=>({id:id(i+100),at:NOW-MAX_RESERVATIONS+i+1}));
 initial.evidence.at=NOW;
 const full=memory(initial),m=mock();assert.equal(MAX_RESERVATIONS,905);assert.equal(MAX_RESERVATIONS*MAX_CU,4995600);assert.ok((MAX_RESERVATIONS+1)*MAX_CU>BUDGET_CU);
 assert.equal((await run(full,m,2)).status,"BUDGET_EXHAUSTED");assert.equal(m.calls.length,0);
 const clock=()=>NOW+ROLLING_MS+1;const r=await run(full,mock({clock}),2,clock);assert.equal(r.public.fromExclusive,100);assert.equal(r.public.reservedCu,MAX_CU);
});
test("malformed persisted state fails closed and public projection returns unknown",async()=>{
 const s=memory();await run(s,mock(),1);
 const raw=(await s.read()).value;raw.checkpoint.blockHash="invalid";
 const m=mock();await assert.rejects(run(memory(raw),m,2));assert.equal(m.calls.length,0);
 assert.equal(publicView(raw,NOW).current,"UNKNOWN");assert.equal(publicView(raw,NOW).reservedCu,null);
 assert.throws(()=>decodeState({...raw,version:77},NOW));
});
test("backlog is NOT reported current, then resumes from exact stored cursor",async()=>{
 const s=memory();await run(s,mock({head:100}),1);
 const a=await run(s,mock({head:130}),2,()=>NOW,{maxBlocks:10});assert.equal(a.outcome,"BACKLOG");assert.equal(a.public.current,"UNKNOWN");assert.equal(a.public.count,null);assert.equal((await s.read()).value.checkpoint.cursor,110);
 const b=await run(s,mock({head:130}),3);assert.equal(b.public.current,"COVERED_ZERO");assert.equal(b.public.fromExclusive,110);assert.equal(b.public.toInclusive,130);
});
function git(cwd,...args){return execFileSync("git",["-C",cwd,...args],{encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();}
test("real local bare Git: CAS, restart, preserved trees, no main, state deletion fails closed",async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),"settlement-git-test-")),remote=path.join(dir,"remote.git"),seed=path.join(dir,"seed"),one=path.join(dir,"one"),two=path.join(dir,"two");
 try{
  git(dir,"init","--bare",remote);git(dir,"init","-b",BRANCH,seed);git(seed,"config","user.name","Fixture");git(seed,"config","user.email","fixture@example.invalid");
  for(const file of ["data/heartbeat.json","snapshots/a.json"]){await fs.mkdir(path.dirname(path.join(seed,file)),{recursive:true});await fs.writeFile(path.join(seed,file),'{}\n');}
  git(seed,"add",".");git(seed,"commit","-m","seed");git(seed,"remote","add","origin",remote);git(seed,"push","origin",BRANCH);
  git(dir,"clone","-b",BRANCH,remote,one);git(dir,"clone","-b",BRANCH,remote,two);
  const a=createResearchGitStore({repoDir:one,clock:()=>NOW}),b=createResearchGitStore({repoDir:two,clock:()=>NOW});
  const old=await b.read();assert.equal(old.value,null);
  assert.equal((await run(a,mock({head:100}),1)).outcome,"BASELINE");
  const st=await a.read();assert.equal(await b.cas(old.revision,st.value),false);
  const r=await run(b,mock(),2);assert.equal(r.public.fromExclusive,100);assert.equal(r.public.toInclusive,111);assert.equal(r.public.reservedCu,2*MAX_CU);
  const state=await a.read();assert.equal(state.value.checkpoint.cursor,111);assert.equal(git(remote,"show",BRANCH+":data/heartbeat.json"),"{}");assert.equal(git(remote,"show",BRANCH+":snapshots/a.json"),"{}");
  assert.equal(git(remote,"for-each-ref","--format=%(refname)","refs/heads"),"refs/heads/"+BRANCH);
  assert.equal(git(remote,"rev-list","--count",BRANCH),"5");
  git(two,"fetch","origin",BRANCH);git(two,"reset","--hard","FETCH_HEAD");git(two,"config","user.name","Fixture");git(two,"config","user.email","fixture@example.invalid");git(two,"rm",STATE_PATH);git(two,"commit","-m","delete fixture state");git(two,"push","origin",BRANCH);
  const m=mock();await assert.rejects(run(a,m,3),/unexpectedly deleted/);assert.equal(m.calls.length,0);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
