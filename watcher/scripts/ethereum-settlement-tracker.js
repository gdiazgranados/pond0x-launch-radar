"use strict";
// Explicit single execution only. Checkpoint is local operator-owned state; never a production artifact.
const fs=require("node:fs/promises");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const {trackEthereumReceiver,createAlchemyTrackerRpc,readCheckpoint,MAX_BLOCKS}=require("../lib/ethereum-settlement-tracker");
async function runLocalTracker({file,rpc,maxBlocks=MAX_BLOCKS,now=Date.now()}){
  if(typeof file!=="string"||!file||!Number.isSafeInteger(maxBlocks)||maxBlocks<1||maxBlocks>MAX_BLOCKS)throw Error("Invalid explicit state path or block limit");
  const stateFile=path.resolve(file),lockFile=stateFile+".lock";
  // Deliberately fail on a leftover lock; inspect manually before removal.
  const lock=await fs.open(lockFile,"wx",0o600);
  let tmp;
  try{
    let prior=null;
    try{
      const s=await fs.lstat(stateFile);
      if(!s.isFile()||s.size>1024*1024)throw Error("Invalid state file");
      const obj=JSON.parse(await fs.readFile(stateFile,"utf8"));
      if(!obj||obj.version!==1||!obj.checkpoint)throw Error("Invalid state file");
      prior=readCheckpoint(obj.checkpoint);
    }catch(e){if(e.code!=="ENOENT")throw Error("Invalid state file; refusing to reset cursor");}
    const result=await trackEthereumReceiver(rpc,{checkpoint:prior,maxBlocks,now});
    // Record failure as UNKNOWN while keeping the last verified cursor; never replace it with an invented baseline.
    if(!result.checkpoint){if(result.evidence.status==="UNAVAILABLE_OR_INCOMPLETE")return result;throw Error("Missing checkpoint");}
    tmp=stateFile+"."+randomUUID()+".tmp";
    const output=await fs.open(tmp,"wx",0o600);
    try{await output.writeFile(JSON.stringify({version:1,checkpoint:result.checkpoint,evidence:result.evidence},null,2)+"\n");await output.sync();}finally{await output.close();}
    await fs.rename(tmp,stateFile);tmp=null;
    return result;
  }finally{
    if(tmp)await fs.rm(tmp,{force:true});
    await lock.close();await fs.unlink(lockFile);
  }
}
if(require.main===module)(async()=>{
  const args=process.argv.slice(2);
  if(args.length<1||args.length>2||args[0].startsWith("-"))throw Error("Usage");
  const blocks=args.length===2&&/^[0-9]+$/.test(args[1])?Number(args[1]):args.length===1?MAX_BLOCKS:NaN;
  const rpc=createAlchemyTrackerRpc(process.env.ALCHEMY_ETH_MAINNET_API_KEY);
  const result=await runLocalTracker({file:args[0],rpc,maxBlocks:blocks});
  console.log("ETHEREUM_SETTLEMENT_TRACKER",JSON.stringify(result.evidence));
  if(result.evidence.status==="UNAVAILABLE_OR_INCOMPLETE")process.exitCode=1;
})().catch(()=>{console.error("ETHEREUM_SETTLEMENT_TRACKER_FAILED: state locked, invalid state or inputs, missing authorized key, or local I/O error");process.exitCode=1;});
module.exports={runLocalTracker};
