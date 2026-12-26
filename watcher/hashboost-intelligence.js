"use strict";
const fs = require("node:fs/promises");
const path = require("node:path");
const {empty,validateState,observe}=require("./lib/hashboost-intelligence");
const file=path.join(__dirname,"..","public","data","hashboost-intelligence.json");
async function main(){
  let previous;
  try {previous=validateState(JSON.parse(await fs.readFile(file,"utf8")));} catch(e){if(e.code!=="ENOENT")throw Error("Hash Boost state unreadable; refusing reset");previous=empty();}
  // Existing read-only Solana provider; no wallet or session credentials, no new workflow.
  const key=process.env.HELIUS_API_KEY;
  const endpoint=key?"https://mainnet.helius-rpc.com/?api-key="+encodeURIComponent(key):null;
  const rpc=async(method,params)=>{
    if(!endpoint) throw Error("Missing existing RPC configuration");
    const r=await fetch(endpoint,{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params}),signal:AbortSignal.timeout(6000),redirect:"error"});
    if(!r.ok)throw Error("RPC HTTP error");const j=await r.json();if(j.error||j.result==null)throw Error("RPC incomplete");return j.result;
  };
  const state=await observe({rpc,previous,runId:process.env.GITHUB_RUN_ID&&process.env.GITHUB_RUN_ATTEMPT?process.env.GITHUB_RUN_ID+"-"+process.env.GITHUB_RUN_ATTEMPT:null});
  await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file+".tmp",JSON.stringify(state,null,2)+"\n");await fs.rename(file+".tmp",file);
  console.log("Hash Boost observations:",state.report.status,JSON.stringify(state.report.coverage));
}
if(require.main===module)main().catch(()=>{console.error("Hash Boost observer failed; no launch consequence");process.exitCode=1;});
