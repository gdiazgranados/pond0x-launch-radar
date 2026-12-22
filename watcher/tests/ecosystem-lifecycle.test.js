"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {normalizeSpawn,assessSpawn,assessPondwater,MAX_SAMPLES}=require("../lib/ecosystem-lifecycle");
const H=3600000, M=60000, T=Date.parse("2026-12-21T18:00:00.000Z");
const at=n=>new Date(T+n*M).toISOString();
function sample(min=0,percent="98.9%",extra={}){
 return {route:"/spawn",source:"PUBLIC_DOM",observedAt:at(min),complete:true,progressLabel:percent,uiState:"LOCKED",boostedLabel:"$297.7k partial",windowLabel:"69 minutes",...extra};
}
const norm=(...args)=>normalizeSpawn(sample(...args));
test("screenshot transcription: 98.9%, 1.1 pp remaining, partial boosted USD, declared 69 minutes; not live",()=>{
 const r=sample(0,"98.9%",{source:"USER_SCREENSHOT",secret:"never store"});
 const p=normalizeSpawn(r);assert.equal(p.progressBps,9890);assert.equal(p.announcedWindowMinutes,69);
 assert.deepEqual(p.boosted,{reportedUsd:297700,partial:true,approximate:true});
 const a=assessSpawn({observation:r,now:T});assert.equal(a.current,null);assert.equal(a.coverage,"UNKNOWN");assert.equal(a.etaMinutes,null);assert.equal(a.history.length,1);assert.doesNotMatch(JSON.stringify(a),/never store/);
});
test("same synthetic public DOM measurement projects 1.1 pp and no ETA from one sample",()=>{
 const r=assessSpawn({observation:sample(),now:T});assert.equal(r.current.progressPct,98.9);assert.equal(r.current.remainingPp,1.1);assert.equal(r.etaMinutes,null);assert.equal(r.velocityPpPerHour,null);assert.equal(r.settlement,"UNVERIFIED");assert.equal(r.scoreNeutral,true);
});
test("completion % does not prove opening",()=>{
 const locked=assessSpawn({observation:sample(0,"100%"),now:T});assert.equal(locked.current.uiState,"LOCKED");assert.deepEqual(locked.observations,[]);
 const unknown=assessSpawn({observation:sample(0,"100%",{uiState:undefined}),now:T});assert.equal(unknown.current.uiState,"UNKNOWN");
 const opened=assessSpawn({history:[norm()],observation:sample(60,"100%",{uiState:"OPEN"}),now:T+H});assert.equal(opened.current.uiState,"OPEN");assert.equal(opened.observations[0].type,"OPEN_OBSERVED");assert.equal(opened.etaMinutes,null);
});
test("positive consecutive locked increases generate indicative rate and linear ETA, not opening",()=>{
 const r=assessSpawn({history:[norm(0,"98.7%"),norm(60,"98.9%")],observation:sample(120,"99.1%"),now:T+2*H});
 assert.equal(r.velocityPpPerHour,.2);assert.equal(r.etaMinutes,270);assert.equal(r.etaBasis,"LINEAR_PROGRESS_EXTRAPOLATION_ONLY");
 assert.deepEqual(r.observations,[{type:"THRESHOLD_CROSSED_BETWEEN_SAMPLES",thresholdPct:99,from:at(60),to:at(120)}]);
 assert.equal(r.current.uiState,"LOCKED");
});
test("crossing 99.5 and 100 can only be localized to sampled interval",()=>{
 const r=assessSpawn({history:[norm(0,"99.45%")],observation:sample(60,"100%"),now:T+H});assert.deepEqual(r.observations.map(x=>x.thresholdPct),[99.5,100]);assert.equal(r.etaMinutes,null);
});
test("progress decrease does not claim cycle reset or payout and invalidates ETA",()=>{
 const r=assessSpawn({history:[norm(0,"98.9%"),norm(60,"99%")],observation:sample(120,"12%"),now:T+2*H});
 assert.equal(r.observations[0].type,"PROGRESS_DECREASE_OBSERVED");assert.equal(r.etaMinutes,null);assert.equal(r.velocityPpPerHour,null);
});
test("stale, incomplete, future, or overly separated observations fail closed",()=>{
 assert.equal(assessSpawn({observation:sample(),now:T+91*M}).current,null);
 assert.equal(assessSpawn({observation:sample(1),now:T}).history.length,0);
 const invalid=assessSpawn({history:[norm()],observation:sample(60,"99.5%",{complete:false}),now:T+H});
 assert.equal(invalid.current,null);assert.equal(invalid.history.at(-1).availability,"UNAVAILABLE");
 const gap=assessSpawn({history:[norm()],observation:sample(120,"99.5%"),now:T+2*H});
 assert.equal(gap.velocityPpPerHour,null);assert.equal(gap.etaMinutes,null);assert.deepEqual(gap.observations,[]);
});
test("duplicates neither imply progress nor extend freshness; conflict invalidates time point",()=>{
 const r=assessSpawn({history:[norm(),norm()],observation:sample(),now:T+91*M});
 assert.equal(r.history.length,1);assert.equal(r.current,null);
 const conflict=assessSpawn({history:[norm()],observation:sample(0,"98.8%"),now:T});
 assert.equal(conflict.current,null);assert.equal(conflict.history.length,1);assert.equal(conflict.history[0].availability,"UNAVAILABLE");
});
test("three repeated fresh samples are unchanged, not evidence of an outage",()=>{
 const r=assessSpawn({history:[norm(0),norm(60)],observation:sample(120),now:T+2*H});
 assert.equal(r.velocityPpPerHour,0);assert.equal(r.etaMinutes,null);
 assert.equal(r.observations[0].type,"UNCHANGED_THREE_SAMPLES_NOT_PROOF_OF_STALL");
});
test("source isolation, malformed values and route scoping",()=>{
 for(const label of ["101%","-1%","98.999%","98.9","NaN%"," 98.9%"])assert.equal(normalizeSpawn(sample(0,label)).availability,"UNAVAILABLE");
 assert.equal(normalizeSpawn(sample(0,"98.9%",{route:"/water"})),null);
 const a=norm(0,"98.9%",{boostedLabel:"$297.7k partial secret field",windowLabel:"never"});assert.equal(a.boosted,null);assert.equal(a.announcedWindowMinutes,null);
 const r=assessSpawn({history:[norm(0,"98.7%",{source:"USER_SCREENSHOT"}),norm(60,"98.9%")],observation:sample(120,"99.1%"),now:T+2*H});
 assert.equal(r.etaMinutes,null);assert.equal(r.velocityPpPerHour,.2);
});
test("history capped and stale points pruned; no unknown fields propagated",()=>{
 const h=Array.from({length:200},(_,i)=>({...norm(i),password:"private data"})).concat([{...norm(-8*24*60)}]);
 const r=assessSpawn({history:h,now:T+199*M});assert.equal(r.history.length,MAX_SAMPLES);assert.doesNotMatch(JSON.stringify(r),/private data/);
});
test("Pondwater loading and ready do not imply balances, rewards, production or staking",()=>{
 const input={route:"/water",complete:true,source:"PUBLIC_DOM",observedAt:at(0),uiState:"LOADING",lockedWpond:1000000};
 const r=assessPondwater(input,T);assert.equal(r.uiState,"LOADING");assert.equal(r.coverage,"FRESH_UI_OBSERVATION");assert.equal(r.lockedWpond,null);assert.equal(r.distributedPondSol,null);assert.equal(r.onChain,"UNVERIFIED");
 assert.equal(assessPondwater({...input,uiState:"READY"},T).lockedWpond,null);
 assert.equal(assessPondwater(input,T+91*M).uiState,"UNKNOWN");assert.equal(assessPondwater({...input,source:"USER_SCREENSHOT"},T).uiState,"UNKNOWN");
});
