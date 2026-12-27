"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const CORE = ["manifest.json","urls.json","api.json","index.html"];
const safeId = id => typeof id === "string" && /^\d{4}-\d{2}-\d{2}_\d{6}$/.test(id);
const git = (root,args) => execFileSync("git",args,{cwd:root,stdio:["ignore","pipe","pipe"],maxBuffer:16*1024*1024});
const hash = b => createHash("sha256").update(b).digest("hex");
function treeFiles(root,commit,prefix) {
  const records=git(root,["ls-tree","-r","-z",commit,"--",prefix]).toString().split("\0").filter(Boolean);
  const files=new Map();
  for(const row of records) {
    const i=row.indexOf("\t"), [mode,type,oid]=row.slice(0,i).split(" ");
    if(i<0||type!=="blob"||mode!=="100644"&&mode!=="100755") throw Error("Unsupported Git tree entry");
    files.set(row.slice(i+1).slice(prefix.length+1),oid);
  }
  return files;
}
function localFiles(dir,sub="",out=new Map()) {
  for(const e of fs.readdirSync(path.join(dir,sub),{withFileTypes:true})) {
    const rel=path.posix.join(sub,e.name);
    if(e.isDirectory())localFiles(dir,rel,out);
    else if(e.isFile())out.set(rel,fs.readFileSync(path.join(dir,rel)));
    else throw Error("Unsupported local entry");
  }
  return out;
}
function verifyRecovery({root,snapshotsDir,id,commit,ref="refs/remotes/origin/radar-data"}) {
  if(!safeId(id))return {verified:false,reason:"INVALID_ID"};
  try {
    const tip=git(root,["rev-parse","--verify",ref+"^{commit}"]).toString().trim();
    const source=commit||tip;
    if(!/^[0-9a-f]{40,64}$/.test(source))throw Error("Invalid commit");
    git(root,["merge-base","--is-ancestor",source,tip]);
    const prefix="snapshots/"+id,dir=path.join(snapshotsDir,id);
    const local=localFiles(dir),remote=treeFiles(root,source,prefix);
    if(!CORE.every(k=>local.has(k)))return {verified:false,reason:"CORE_INCOMPLETE"};
    if(!local.size||local.size!==remote.size)return {verified:false,reason:"TREE_MISMATCH"};
    const algorithm=git(root,["rev-parse","--show-object-format"]).toString().trim();
    if(!["sha1","sha256"].includes(algorithm))throw Error("Unsupported object format");
    const files=[];
    for(const [name,bytes] of [...local.entries()].sort(([a],[b])=>a.localeCompare(b))) {
      const oid=remote.get(name);
      if(!oid)return {verified:false,reason:"TREE_MISMATCH"};
      const actual=createHash(algorithm).update("blob "+bytes.length+"\0").update(bytes).digest("hex");
      if(actual!==oid)return {verified:false,reason:"BYTE_MISMATCH"};
      files.push([name,hash(bytes)]);
    }
    return {verified:true,commit:source,path:prefix,fileCount:files.length,treeSha256:hash(JSON.stringify(files)),scope:"EXACT_CURRENT_LOCAL_TREE",verifiedAt:new Date().toISOString()};
  }catch{return {verified:false,reason:"RECOVERY_UNVERIFIED"};}
}
function guardCandidates({snapshotIds,keep,archiveBySnapshot,verify}) {
  const recovered={},blocked={},deletable=[];
  for(const id of snapshotIds) {
    if(keep.has(id))continue;
    const entry=archiveBySnapshot.get(id);
    if(entry?.provenance?.mode!=="EXACT_SWEEP_ARCHIVE"){blocked[id]="MISSING_EXACT_ARCHIVE";continue;}
    const r=verify(id);
    if(!r.verified){blocked[id]=r.reason;continue;}
    recovered[id]=r;deletable.push(id);
  }
  return {recovered,blocked,deletable};
}
function safeSummaryReplacement(previous,next,firstKey,lastKey,countKey="sweepCount") {
  if(!previous)return true;
  if(!next||!Number.isSafeInteger(next[countKey])||!Number.isSafeInteger(previous[countKey]))return false;
  if(!previous[firstKey]||!previous[lastKey]||!next[firstKey]||!next[lastKey])return false;
  return next[countKey]>=previous[countKey]&&next[firstKey]<=previous[firstKey]&&next[lastKey]>=previous[lastKey];
}
module.exports={verifyRecovery,guardCandidates,safeSummaryReplacement,CORE};
