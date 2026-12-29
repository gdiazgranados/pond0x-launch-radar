"use strict";
// Run locally only with an explicit operator allowlist and owner-provided data.
// Never commit the local capture file or replay output.
const fs=require("node:fs");
const {analyzeClaimPriority}=require("./lib/claim-priority-experiment");
function main(args){
  if(args.length!==2)throw Error("Usage: node watcher/claim-priority-replay.js <local chain state JSON> <local opt-in captures JSON>");
  const chainState=JSON.parse(fs.readFileSync(args[0],"utf8"));
  const input=JSON.parse(fs.readFileSync(args[1],"utf8"));
  if(!Array.isArray(input.consentedWallets)||!Array.isArray(input.observations))throw Error("INVALID_LOCAL_INPUT");
  const result=analyzeClaimPriority({chainState,consentedWallets:input.consentedWallets,observations:input.observations});
  console.log(JSON.stringify(result,null,2));
}
if(require.main===module)try{main(process.argv.slice(2));}catch(e){console.error(e.message);process.exitCode=1;}
module.exports={main};
