"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {progressHistory,normalizeValidProgress}=require("../lib/public-mining-progress");
const now=Date.UTC(2026,11,21,12),iso=n=>new Date(n).toISOString();
const valid={version:1,examined:4,validFrames:4,malformedValidFrames:0,runningWithReward:2,runningWithoutReward:0,joining:1,joiningWithReward:1,claiming:1,expired:0,otherStatus:0,sidFrames:4,sigFrames:0,bothIdFrames:0,noIdFrames:0,sidGroups:2,sigOnlyGroups:0,sidRunningClaimGroups:2,sigOnlyRunningClaimGroups:0,overflow:0,secret:"DO_NOT_RETAIN"};
const obs=(at,extra={})=>({generatedAt:iso(at),status:"IDLE",subscriptionConfirmed:true,validProgress:{...valid,...extra},wallet:"DO_NOT_RETAIN"});
test("archive bounded aggregate counts, redaction and repeated sample deduplication",()=>{
 assert.ok(normalizeValidProgress(valid));
 const rows=progressHistory([],obs(now),iso(now));
 assert.equal(rows.length,1);assert.equal(rows[0].state,"OBSERVED");assert.equal(rows[0].runningWithReward,2);
 assert.equal(progressHistory(rows,obs(now),iso(now+1000)).length,1);
 assert.doesNotMatch(JSON.stringify(rows),/DO_NOT_RETAIN/);
 const next=progressHistory(rows,obs(now+60000,{overflow:5}),iso(now+60000));assert.equal(next[1].state,"TRUNCATED");
});
test("missing or stale sample means unavailable, not zero",()=>{
 const stale=progressHistory([],obs(now-180000),iso(now));
 assert.equal(stale[0].validFrames,null);assert.equal(stale[0].state,"UNAVAILABLE");
 const bad=progressHistory([],obs(now,{validFrames:999}),iso(now));assert.equal(bad[0].claiming,null);
 const zero=Object.fromEntries(Object.keys(valid).filter(k=>typeof valid[k]==="number"&&k!=="version").map(k=>[k,0]));const none=progressHistory([],obs(now,zero),iso(now));assert.equal(none[0].state,"OBSERVED");assert.equal(none[0].validFrames,0);
});
test("cap at 168, expire older than seven days and reject malformed stored points",()=>{
 const history=Array.from({length:200},(_,i)=>({checkedAt:iso(now-(200-i)*60000),observedAt:null,state:"UNAVAILABLE",secret:"DO_NOT_RETAIN"}));
 const rows=progressHistory([...history,{checkedAt:iso(now),state:"OBSERVED",validFrames:4000}],null,iso(now));
 assert.equal(rows.length,168);assert.equal(rows.at(-1).state,"UNAVAILABLE");assert.doesNotMatch(JSON.stringify(rows),/DO_NOT_RETAIN/);
 assert.equal(progressHistory(rows,null,iso(now+8*86400000)).length,1);
});
