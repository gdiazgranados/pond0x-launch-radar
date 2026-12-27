"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {execFileSync}=require("node:child_process");
const source=path.resolve(__dirname,"..");
function fixture(t){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),"radar-history-integration-"));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const w=path.join(root,"watcher"),data=path.join(root,"public","data");
 fs.mkdirSync(path.join(w,"lib"),{recursive:true});fs.mkdirSync(data,{recursive:true});
 for(const f of ["prune-snapshots.js","snapshot-compaction.js","historical-daily-summary.js","historical-monthly-summary.js","lib/runtime-data.js","lib/snapshot-policy.js","lib/historical-integrity.js"])
  fs.copyFileSync(path.join(source,f),path.join(w,f));
 const dependencies=path.join(source,"node_modules");
 // Use the original local npm-install, never a replacement package or network call.
 fs.symlinkSync(dependencies,path.join(w,"node_modules"),"dir");
 const git=(...args)=>execFileSync("git",args,{cwd:root,stdio:["ignore","pipe","pipe"]}).toString().trim();
 const run=(script,...args)=>execFileSync(process.execPath,[path.join(w,script),...args],{cwd:root,stdio:["ignore","pipe","pipe"]}).toString();
 const write=(name,value)=>fs.writeFileSync(path.join(data,name),JSON.stringify(value));
 const read=name=>JSON.parse(fs.readFileSync(path.join(data,name),"utf8"));
 return {root,w,data,git,run,write,read};
}
test("actual compaction and pruning scripts preserve unindexed or modified snapshots; exact published copy can be recovered",t=>{
 const f=fixture(t);f.git("init","-q");f.git("config","user.name","fixture");f.git("config","user.email","fixture@example.invalid");
 const ids=Array.from({length:13},(_,i)=>"2026-12-27_"+String(i+1).padStart(2,"0")+"0000");
 const snap=id=>path.join(f.root,"snapshots",id);
 for(const id of ids){
  fs.mkdirSync(path.join(snap(id),"assets"),{recursive:true});
  for(const name of ["manifest.json","urls.json","api.json","index.html","assets/bundle.js"])fs.writeFileSync(path.join(snap(id),name),id+" "+name);
 }
 f.git("add","snapshots");f.git("commit","-qm","published fixture");const commit=f.git("rev-parse","HEAD");f.git("update-ref","refs/remotes/origin/radar-data",commit);
 fs.writeFileSync(path.join(snap(ids[2]),"assets/bundle.js"),"locally different");
 f.write("historical-evidence-archive.json",{entries:ids.slice(1).map(id=>({snapshotId:id,scores:{radar:id===ids[11]?0:1},states:{decision:"QUIET"},provenance:{mode:"EXACT_SWEEP_ARCHIVE"}}))});
 f.write("snapshot-retention-policy.json",{evaluationStatus:"READY",snapshot:{dataSnapshotId:ids[12],aligned:true}});
 // All scripts operate on temporary fixtures only. No remote contains these paths.
 const runtime="--runtime="+f.root;
 fs.cpSync(f.data,path.join(f.root,"data"),{recursive:true});
 assert.match(f.run("snapshot-compaction.js",runtime,"--apply"),/actual reduction/);
 assert.equal(fs.existsSync(path.join(snap(ids[1]),"assets/bundle.js")),true);
 const dry=f.run("prune-snapshots.js",runtime);
 assert.match(dry,/DRY RUN ONLY/);assert.equal(fs.existsSync(snap(ids[1])),true);
 const result=f.run("prune-snapshots.js",runtime,"--apply");
 assert.match(result,/MISSING_EXACT_ARCHIVE/);assert.match(result,/BYTE_MISMATCH/);assert.match(result,/VERIFIED_DELETE/);
 assert.equal(fs.existsSync(snap(ids[0])),true);assert.equal(fs.existsSync(snap(ids[2])),true);assert.equal(fs.existsSync(snap(ids[12])),true);assert.equal(fs.existsSync(snap(ids[1])),false);
 const index=JSON.parse(fs.readFileSync(path.join(f.root,"data","historical-recovery-index.json"),"utf8"));
 assert.equal(index.records[ids[1]].commit,commit);assert.equal(index.records[ids[1]].fileCount,5);
 assert.equal(f.git("show",commit+":snapshots/"+ids[1]+"/assets/bundle.js"),ids[1]+" assets/bundle.js");
});
test("daily and monthly summary scripts retain a broader previous day/month",t=>{
 const f=fixture(t),date="2026-12-26";
 const earlier={date,sweepCount:24,firstObservedAt:date+"T00:00:00Z",lastObservedAt:date+"T23:00:00Z",maxScores:{radar:90}};
 f.write("historical-daily-summary.json",{days:[earlier]});
 f.write("historical-evidence-archive.json",{entries:[{generatedAt:date+"T23:00:00Z",snapshotId:"one",scores:{radar:1}}]});
 f.run("historical-daily-summary.js");
 assert.deepEqual(f.read("historical-daily-summary.json").days[0],earlier);
 const month={month:"2026-12",dayCount:2,firstDay:"2026-12-25",lastDay:date,sweepCount:48,maxScores:{radar:95}};
 f.write("historical-monthly-summary.json",{months:[month]});
 f.run("historical-monthly-summary.js");assert.deepEqual(f.read("historical-monthly-summary.json").months[0],month);
});
