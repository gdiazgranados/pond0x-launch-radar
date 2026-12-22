"use strict";
// Git CAS adapter: only a dedicated research branch, never main or radar-data.
// Future production use requires explicit code review, a protected single-writer ref,
// and the shared Radar writer concurrency group. No remote branch creation.
const {spawnSync}=require("node:child_process");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");
const {randomUUID}=require("node:crypto");
const {decodeState}=require("./ethereum-settlement-persistence");
const BRANCH="research/mining-settlement-state",REF="refs/heads/"+BRANCH;
const STATE_PATH="settlement-state/ethereum-v1.json";
const SHA=/^[0-9a-f]{40}$/;
function createResearchGitStore({repoDir,clock=Date.now}){
 const root=path.resolve(repoDir);
 // Do not forward provider keys or workflow secrets to git.
 const env={};
 for(const k of ["PATH","HOME","TMPDIR","TMP","TEMP","SYSTEMROOT","USERPROFILE","LANG","LC_ALL"])if(process.env[k]!==undefined)env[k]=process.env[k];
 Object.assign(env,{GIT_TERMINAL_PROMPT:"0",GIT_AUTHOR_NAME:"pond0x-settlement-research",GIT_AUTHOR_EMAIL:"settlement-research@users.noreply.github.com",GIT_COMMITTER_NAME:"pond0x-settlement-research",GIT_COMMITTER_EMAIL:"settlement-research@users.noreply.github.com"});
 function invoke(args,{input,index,acceptFailure=false}={}){
  const r=spawnSync("git",["-C",root,"-c","core.hooksPath="+os.devNull,"-c","commit.gpgsign=false",...args],{input,encoding:"utf8",timeout:30000,maxBuffer:2*1024*1024,env:{...env,...(index?{GIT_INDEX_FILE:index}:{})}});
  if(r.error||r.signal)throw Error("Research Git operation unavailable");
  if(r.status!==0&&!acceptFailure)throw Error("Research Git operation failed");
  return {ok:r.status===0,stdout:r.stdout};
 }
 async function read(){
  if(invoke(["rev-parse","--is-shallow-repository"]).stdout.trim()!=="false")throw Error("Full research history required");
  const scratch="refs/pond0x-settlement-research/"+randomUUID();
  try{
   invoke(["fetch","--no-tags","origin",REF+":"+scratch]);
   const revision=invoke(["rev-parse","--verify",scratch+"^{commit}"]).stdout.trim();
   if(!SHA.test(revision))throw Error("Invalid research revision");
   const row=invoke(["ls-tree",revision,"--",STATE_PATH]).stdout.trim();
   if(!row){
    // Refuse silent cursor reset if the file was deleted from known branch history.
    if(invoke(["log","-1","--format=%H",revision,"--",STATE_PATH]).stdout.trim())throw Error("Settlement state unexpectedly deleted");
    return {revision,value:null};
   }
   if(!/^100644 blob [a-f0-9]{40}\tsettlement-state\/ethereum-v1\.json$/.test(row))throw Error("Invalid research state entry");
   const buffer=invoke(["show",revision+":"+STATE_PATH]).stdout;
   if(Buffer.byteLength(buffer)>256*1024)throw Error("State too large");
   return {revision,value:JSON.parse(buffer)};
  }finally{invoke(["update-ref","-d",scratch],{acceptFailure:true});}
 }
 async function cas(expected,value){
  if(!SHA.test(expected))throw Error("Invalid expected research revision");
  const clean=decodeState(value,clock());
  if(value===null)throw Error("Refusing to erase research state");
  const existing=await read();
  if(existing.revision!==expected)return false;
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"pond0x-research-index-")),index=path.join(dir,"index");
  try{
   invoke(["read-tree",expected],{index});
   const blob=invoke(["hash-object","-w","--stdin"],{input:JSON.stringify(clean,null,2)+"\n"}).stdout.trim();
   if(!SHA.test(blob))throw Error("Invalid state blob");
   invoke(["update-index","--add","--cacheinfo","100644,"+blob+","+STATE_PATH],{index});
   const tree=invoke(["write-tree"],{index}).stdout.trim();
   if(!SHA.test(tree))throw Error("Invalid state tree");
   const next=invoke(["commit-tree",tree,"-p",expected,"-m","Persist bounded Ethereum settlement research state"],{index}).stdout.trim();
   if(!SHA.test(next))throw Error("Invalid state commit");
   // Direct child of expected; explicit lease prevents rewind/recreate or stale writes.
   // The update is fast-forward by construction, even though Git names the lease option force-with-lease.
   const pushed=invoke(["push","--porcelain","--force-with-lease="+REF+":"+expected,"origin",next+":"+REF],{acceptFailure:true});
   if(pushed.ok)return true;
   const observed=await read();
   if(observed.revision===next)return true;
   if(observed.revision!==expected)return false;
   throw Error("Research Git push outcome unconfirmed");
  }finally{await fs.rm(dir,{recursive:true,force:true});}
 }
 return {read,cas};
}
module.exports={createResearchGitStore,BRANCH,STATE_PATH};

