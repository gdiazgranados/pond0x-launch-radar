"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {radarReadUrl,assessRadarRead,requiresFreshRadarRead}=require("../../app/lib/radar-read-freshness.ts");
const now=Date.parse("2026-12-19T18:53:00Z"), iso=ms=>new Date(ms).toISOString();
const all={latest:iso(now-4*60000),heartbeat:iso(now-4*60000+1000),ledger:iso(now-4*60000),infrastructure:iso(now-4*60000-1000),delivery:iso(now-4*60000+12000),telegram:iso(now-4*60000-500),heartbeatStatus:"success",...Object.fromEntries(["chain","system","distributor","mining","clear","recipients","sentinel"].map(f=>[f,iso(now-4*60000)]))};
test("short-lived stable raw URL avoids independently cached branch URLs",()=>{
 const base="https://raw.githubusercontent.com/gdiazgranados/pond0x-launch-radar/radar-data/data/";
 assert.equal(radarReadUrl(base,"/latest.json",now),radarReadUrl(base,"latest.json",now+1000));
 assert.notEqual(radarReadUrl(base,"latest.json",now),radarReadUrl(base,"latest.json",now+60000));
 assert.equal(new URL(radarReadUrl(base,"latest.json",now)).pathname,"/gdiazgranados/pond0x-launch-radar/radar-data/data/latest.json");
});
test("fresh same-sweep samples accepted, including slight asynchronous publication",()=>{
 assert.equal(assessRadarRead(all,now).status,"COHERENT");
});
test("stale ledger or mismatched delivery not represented as current",()=>{
 const stale=assessRadarRead({...all,ledger:iso(now-3*3600000)},now);
 assert.equal(stale.status,"STALE");assert.ok(stale.issues.includes("ledger older than current sweep"));
 assert.equal(assessRadarRead({...all,delivery:iso(now-65*60000)},now).status,"INCONSISTENT");
 assert.equal(assessRadarRead({...all,telegram:null},now).status,"MISSING");
 assert.equal(assessRadarRead({...all,heartbeatStatus:"running"},now).status,"INCONSISTENT");
});

test("all sweep-bound files bypass independent caches; historical baseline files retain their prior policy",()=>{
 for(const f of ["latest.json","activation-decision.json","heartbeat.json","evidence-ledger.json","infrastructure-drift.json","evidence-delivery-state.json","telegram-health.json","chain-intelligence.json","system-health.json","distributor-intelligence.json","mining-intelligence.json","clear-intelligence.json","reward-recipients.json","sentinel-state.json"])assert.equal(requiresFreshRadarRead(f),true);
 for(const f of ["history.json","chain-baseline.json","alerts-history.json","sentinel-events.json"])assert.equal(requiresFreshRadarRead(f),false)
});
test("each newly covered sweep artifact must be present and aligned",()=>{
 for(const f of ["chain","system","distributor","mining","clear","recipients","sentinel"]){
   assert.equal(assessRadarRead({...all,[f]:undefined},now).status,"MISSING");
   assert.equal(assessRadarRead({...all,[f]:iso(now-64*60000)},now).status,"INCONSISTENT");
   assert.equal(assessRadarRead({...all,[f]:iso(now-4*3600000)},now).status,"STALE");
 }
 const earlier=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,k==="heartbeatStatus"?v:iso(now-60*60000)]));
 assert.equal(assessRadarRead({...earlier,chain:iso(now-1000)},now).status,"INCONSISTENT");
});
