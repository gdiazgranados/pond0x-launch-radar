"use strict";
const fs=require("node:fs");
const {buildExperimentalIntelligence}=require("./lib/experimental-revision-intelligence");
if(require.main===module){
 try{
  const [input]=process.argv.slice(2);
  if(!input||process.argv.length!==3)throw Error("Usage: node watcher/experimental-revision-intelligence.js <local-input.json>");
  const value=JSON.parse(fs.readFileSync(input,"utf8"));
  if(!Number.isFinite(value.now))throw Error("Supply a numeric observation time; no implicit live clock.");
  console.log(JSON.stringify(buildExperimentalIntelligence(value),null,2));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
