"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {EventEmitter}=require("node:events");
const {assetPath,inspectAsset,createMinerObserver,buildMinerVersionMonitor,MAX_HISTORY}=require("../lib/miner-version-monitor");
const ORIGIN="https://www.pond0x.com";
const path1="/_next/static/chunks/73637.23bd5f80b27c6880.js";
const path2="/_next/static/chunks/84668.84c687b1c0854714.js";
const provider="/_next/static/chunks/57060-8bb02fbea61e098d.js";
const route=version=>({route:"/mining", finalRoute:"/mining", complete:true, documentStatus:200, version});
const js=(version,extra="")=>Buffer.from('children:"'+version+'"; channel("peersx"); on("broadcast",{event:"valid"}); "peer_hash_validation"; "claim"; "CLAIMING"; "warped"; const key="DO_NOT_RETAIN_TOKEN"; '+extra);
const sample=(version,path=path1,extra="")=>({scriptsSeen:2,scriptsRead:2,skipped:0,complete:true,candidates:[inspectAsset(path,js(version,extra)),inspectAsset(provider,Buffer.from('fetch("/api/solana/mining/session"); const o={sid,sig,token};'))]});
const check=(version,capture,previous=null,offset=0)=>buildMinerVersionMonitor({route:route(version),capture,previous,checkedAt:new Date(Date.UTC(2026,11,21,12,offset)).toISOString()});
test("allowlisted public URLs only",()=>{
  assert.equal(assetPath(ORIGIN+path2),path2);
  assert.equal(assetPath(ORIGIN+"/_next/static/chunks/app/(pond)/mining/page-760dc2b36f63afc1.js"),"/_next/static/chunks/app/(pond)/mining/page-760dc2b36f63afc1.js");
  for(const url of [ORIGIN+path1+"?token=secret",ORIGIN+path1+"#secret","https://example.org"+path1,ORIGIN+"/api/mining/session",ORIGIN+"/_next/static/chunks/secret.js"])assert.equal(assetPath(url),null);
});
test("fingerprints version bundle, excludes unrelated assets, redacts literals",()=>{
  const b=inspectAsset(path2,js("xMiner v3.2",'xMiner::3.1::check_progress; "public-beta";'));
  assert.equal(b.kind,"miner");
  assert.deepEqual(b.labels,["xMiner v3.2"]);
  assert.equal(b.sha256.length,64);
  assert.ok(b.markers.includes("legacy_3_1_log"));
  assert.ok(b.markers.includes("valid_progress"));
  assert.ok(!JSON.stringify(b).includes("DO_NOT_RETAIN_TOKEN"));
  assert.equal(inspectAsset(path1,Buffer.from('channel("peersx"); "claim"')),null);
});
test("baseline then deduplicated observations, version change, stable persisted difference",()=>{
  const old=check("xMiner v3.1",sample("xMiner v3.1"));
  assert.equal(old.state,"BASELINE");
  assert.equal(old.history.length,1);
  const stable=check("xMiner v3.1",sample("xMiner v3.1"),old,1);
  assert.equal(stable.state,"STABLE"); assert.equal(stable.history.length,1);
  assert.equal(stable.history[0].firstObservedAt,old.history[0].firstObservedAt);
  assert.notEqual(stable.history[0].lastObservedAt,old.history[0].lastObservedAt);
  const changed=check("xMiner v3.2",sample("xMiner v3.2",path2,'"public-beta";'),stable,2);
  assert.equal(changed.state,"VERSION_CHANGED");
  assert.equal(changed.history.length,2);
  assert.equal(changed.lastChange.addedBundles,1);
  assert.equal(changed.lastChange.removedBundles,1);
  assert.deepEqual(changed.lastChange.addedMarkers,["public_beta_label"]);
  const next=check("xMiner v3.2",sample("xMiner v3.2",path2,'"public-beta";'),changed,3);
  assert.equal(next.state,"STABLE");assert.deepEqual(next.lastChange,changed.lastChange);
});
test("same displayed version with changed bytes creates independent revision; revert is recorded",()=>{
  const a=check("xMiner v3.2",sample("xMiner v3.2",path2));
  const b=check("xMiner v3.2",sample("xMiner v3.2",path2,"/* cosmetic edit */"),a,1);
  assert.equal(b.state,"BUNDLE_CHANGED");
  assert.deepEqual(b.lastChange.addedMarkers,[]);
  assert.deepEqual(b.lastChange.removedMarkers,[]);
  const c=check("xMiner v3.2",sample("xMiner v3.2",path2),b,2);
  assert.equal(c.history.length,3);
  assert.equal(c.history[0].revision,c.history[2].revision);
});
test("incomplete, wrong version or missing core does not erase known history",()=>{
  const a=check("xMiner v3.2",sample("xMiner v3.2",path2));
  for (const capture of [null,{...sample("xMiner v3.3",path2),complete:false},sample("xMiner v3.1"),{scriptsSeen:1,scriptsRead:1,skipped:0,complete:true,candidates:[]}]) {
    const b=check("xMiner v3.3",capture,a,1);
    assert.equal(b.state,"INCOMPLETE");assert.deepEqual(b.history,a.history);
    assert.equal(b.observedVersion,"xMiner v3.3");assert.equal(b.lastChange,null);
  }
  const c=buildMinerVersionMonitor({route:{...route("xMiner v3.3"),finalRoute:"/"},capture:sample("xMiner v3.3"),previous:a,checkedAt:"2026-12-21T12:01:00Z"});
  assert.equal(c.state,"INCOMPLETE");assert.equal(c.observedVersion,null);
});
test("history is bounded, ordered and never backdated",()=>{
  let prev=null;
  for(let i=0;i<MAX_HISTORY+4;i++)prev=check("xMiner v3.2",sample("xMiner v3.2",path2,"// "+i),prev,i);
  assert.equal(prev.history.length,MAX_HISTORY);
  assert.equal(check("xMiner v3.2",sample("xMiner v3.2",path2),prev,0).state,"INCOMPLETE");
});
test("observer scans normal script responses and never makes requests",async()=>{
  const page=new EventEmitter();
  const capture=createMinerObserver(page);
  function emit(url,body,status=200,resourceType="script"){page.emit("response",{url:()=>url,request:()=>({resourceType:()=>resourceType}),status:()=>status,headers:()=>({}),body:async()=>body})}
  emit(ORIGIN+path2,js("xMiner v3.2"));
  emit(ORIGIN+path2,js("xMiner v3.2")); // dedupe by path
  emit("https://thirdparty.example"+path1,js("xMiner v3.2"));
  emit(ORIGIN+provider,Buffer.from('"/api/solana/mining/session"; sid; sig;'));
  emit(ORIGIN+path1,js("xMiner v3.2"),200,"xhr");
  const result=await capture.finish();
  assert.equal(result.complete,true);assert.equal(result.scriptsSeen,2);assert.equal(result.scriptsRead,2);assert.equal(result.candidates.length,2);
  const b=check("xMiner v3.2",result);assert.equal(b.state,"BASELINE");
  assert.equal(page.listenerCount("response"),0);
});
test("static worker profile changes independently of fixed marker names and ambiguous literals remain unknown",()=>{
  const init='params:{t:0,v:32,i:1,m:16,p:1,l:32},difficulty:13';
  const old=check("xMiner v3.2",sample("xMiner v3.2",path2,init));
  assert.deepEqual(old.history[0].bundles.find(b=>b.kind==="miner").workerProfile,{t:0,v:32,i:1,m:16,p:1,l:32,difficulty:13});
  const changed=check("xMiner v3.2",sample("xMiner v3.2",path2,init.replace("difficulty:13","difficulty:14")),old,1);
  assert.equal(changed.lastChange.workerProfileChanged,true);
  assert.equal(changed.lastChange.currentWorkerProfile.difficulty,14);
  const ambiguous=inspectAsset(path2,js("xMiner v3.2",init+"; "+init.replace("difficulty:13","difficulty:14")));
  assert.equal(ambiguous.workerProfile,null);
});
test("failed script observation is incomplete; mixed version assets are not compared",async()=>{
  const page=new EventEmitter(),observed=createMinerObserver(page);
  page.emit("response",{url:()=>ORIGIN+path1,request:()=>({resourceType:()=>"script"}),status:()=>503});
  const capture=await observed.finish();
  assert.equal(capture.complete,false);assert.equal(capture.skipped,1);
  const mixed=sample("xMiner v3.2",path2);
  mixed.candidates.push(inspectAsset(path1,js("xMiner v3.1")));
  assert.equal(check("xMiner v3.2",mixed).state,"INCOMPLETE");
});


test("dedicated revision event requires a fresh comparable pair, not first baseline, stable capture or missing worker profile",()=>{
  const {evaluateEvidence}=require("../lib/evidence-events");
  const at=Date.UTC(2026,11,21,12,0);
  const init='params:{t:0,v:32,i:1,m:16,p:1,l:32},difficulty:13';
  const before=check("xMiner v3.1",sample("xMiner v3.1",path1,init));
  const after=check("xMiner v3.2",sample("xMiner v3.2",path2,init.replace("difficulty:13","difficulty:14")),before,1);
  const run=(m,previous={},extra={})=>evaluateEvidence({now:Date.parse(m.checkedAt),previous,infrastructure:{schemaVersion:1,checkedAt:m.checkedAt,baselineAt:before.checkedAt,routes:[route(m.observedVersion)],minerVersionMonitor:m,changes:[{route:"/mining",previousVersion:"xMiner v3.1",currentVersion:"xMiner v3.2"}]},...extra});
  const event=r=>r.events.find(e=>e.kind==="MINER_REVISION_CHANGED");
  assert.equal(event(run(before)),undefined);
  const changed=run(after);
  const e=event(changed);assert.ok(e);assert.equal(e.decision.eligible,true);
  assert.equal(changed.events.some(e=>e.kind==="INFRASTRUCTURE_CHANGE"),false);
  assert.ok(e.evidence.changes.some(c=>c.kind==="static_worker_parameter"&&c.target==="difficulty"&&c.before===13&&c.after===14));
  assert.match(e.message,/difficulty: 13 → 14/);
  assert.doesNotMatch(JSON.stringify(e),/DO_NOT_RETAIN_TOKEN/);
  assert.equal(event(run(after,changed.state)),undefined);
  assert.equal(event(run(after,{}, {chainOnly:true})),undefined);
  assert.equal(event(run(after,{}, {now:at+4*3600000})),undefined);
  const stable=check("xMiner v3.2",sample("xMiner v3.2",path2,init.replace("difficulty:13","difficulty:14")),after,2);
  assert.equal(event(run(stable)),undefined);
  const unknown=check("xMiner v3.2",sample("xMiner v3.2",path2,"// worker not captured"),after,2);
  assert.ok(event(run(unknown)));
  assert.equal(event(run(unknown)).evidence.changes.some(c=>c.kind==="static_worker_parameter"),false);
  assert.equal(event(run({...after,skipped:1})),undefined);
});
