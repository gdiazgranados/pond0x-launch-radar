"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const {verifyRecovery,guardCandidates,safeSummaryReplacement}=require("../lib/historical-integrity");
const {historicalSweepDetail}=require("../lib/historical-sweep-detail");
function setup(t) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"radar-integrity-"));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const run=(...args)=>execFileSync("git",args,{cwd:root,stdio:["ignore","pipe","pipe"]}).toString().trim();
 run("init","-q");run("config","user.name","fixture");run("config","user.email","fixture@example.invalid");
 const id="2026-12-27_093515",snapshotsDir=path.join(root,"snapshots"),dir=path.join(snapshotsDir,id);
 fs.mkdirSync(path.join(dir,"assets"),{recursive:true});
 for(const f of ["manifest.json","urls.json","api.json","index.html","assets/bundle.js"])fs.writeFileSync(path.join(dir,f),"example "+f);
 run("add",".");run("commit","-qm","fixture");run("update-ref","refs/remotes/origin/radar-data",run("rev-parse","HEAD"));
 return {root,snapshotsDir,id,dir,run};
}
test("identical published tree is recoverable without changing branch or files",t=>{
 let f=setup(t),r=verifyRecovery(f);
 assert.equal(r.verified,true);assert.equal(r.fileCount,5);assert.match(r.treeSha256,/^[a-f0-9]{64}$/);assert.equal(f.run("status","--porcelain"),"");
});
test("changed bytes, untracked extra file, and compacted tree fail closed",t=>{
 const f=setup(t),file=path.join(f.dir,"assets/bundle.js");
 fs.writeFileSync(file,"different");assert.equal(verifyRecovery(f).reason,"BYTE_MISMATCH");
 fs.writeFileSync(file,"example assets/bundle.js");fs.writeFileSync(path.join(f.dir,"extra"),"new");
 assert.equal(verifyRecovery(f).reason,"TREE_MISMATCH");
 fs.unlinkSync(path.join(f.dir,"extra"));fs.unlinkSync(file);assert.equal(verifyRecovery(f).reason,"TREE_MISMATCH");
});
test("missing core and absent remote ref fail closed",t=>{
 const f=setup(t);fs.unlinkSync(path.join(f.dir,"api.json"));assert.equal(verifyRecovery(f).reason,"CORE_INCOMPLETE");
 f.run("update-ref","-d","refs/remotes/origin/radar-data");assert.equal(verifyRecovery(f).reason,"RECOVERY_UNVERIFIED");
});
test("quiet is not presumed from missing historical evidence, and target keep wins",()=>{
 const ids=["current","unknown","approx","protected","verified"],valid={provenance:{mode:"EXACT_SWEEP_ARCHIVE"}};
 const r=guardCandidates({snapshotIds:ids,keep:new Set(["current"]),archiveBySnapshot:new Map([["approx",{}],["protected",valid],["verified",valid]]),verify:id=>({verified:id==="verified",reason:"BYTE_MISMATCH"})});
 assert.deepEqual(r.deletable,["verified"]);assert.equal(r.blocked.unknown,"MISSING_EXACT_ARCHIVE");assert.equal(r.blocked.approx,"MISSING_EXACT_ARCHIVE");assert.equal(r.blocked.protected,"BYTE_MISMATCH");
});
test("partial daily and monthly rebuilds cannot overwrite broader history",()=>{
 const p={sweepCount:24,first:"01",last:"23"};
 assert.equal(safeSummaryReplacement(p,{sweepCount:20,first:"03",last:"23"},"first","last"),false);
 assert.equal(safeSummaryReplacement(p,{sweepCount:24,first:"03",last:"25"},"first","last"),false);
 assert.equal(safeSummaryReplacement(p,{sweepCount:25,first:"01",last:"24"},"first","last"),true);
 assert.equal(safeSummaryReplacement(null,p,"first","last"),true);
});
test("historical detail uses exact snapshot and allowlisted fresh aggregates",()=>{
 const time="2026-12-27T09:35:58.321Z",latest={snapshotId:"s",generatedAt:time},entry={snapshotId:"s",generatedAt:time,provenance:{mode:"EXACT_SWEEP_ARCHIVE"}};
 const progress={checkedAt:time,observedAt:time,state:"OBSERVED",validFrames:13,runningWithReward:12,joiningWithReward:0,claiming:1,overflow:0,secret:"excluded"};
 const infra={checkedAt:time,publicMiningProgressHistory:[progress],minerVersionMonitor:{checkedAt:time,state:"STABLE",scriptsSeen:52,scriptsRead:52,skipped:0,history:[{revision:"a".repeat(64),lastObservedAt:time}]}};
 const out=historicalSweepDetail({latest,archive:{entries:[entry]},infra});
 assert.equal(out.publicMiningProgress.claiming,1);assert.equal(out.publicRevision.revision,"a".repeat(64));assert.equal(out.decisionEvidence,entry);assert.doesNotMatch(JSON.stringify(out),/secret/);
 const missing=historicalSweepDetail({latest:{snapshotId:"other"},archive:{entries:[entry]},infra:{...infra,checkedAt:"2026-12-27T10:35:58.321Z"}});
 assert.deepEqual(missing,{version:1,decisionEvidence:null,publicMiningProgress:null,publicRevision:null});
});

test("absent infrastructure and absent monitor never obstruct evidence publication",()=>{
 const expected={version:1,decisionEvidence:null,publicMiningProgress:null,publicRevision:null};
 assert.deepEqual(historicalSweepDetail({latest:{},archive:{},infra:{}}),expected);
 assert.deepEqual(historicalSweepDetail({latest:{},archive:{},infra:null}),expected);
});
