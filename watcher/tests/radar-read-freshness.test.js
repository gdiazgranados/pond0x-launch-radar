"use strict";
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {radarReadUrl,assessRadarRead,requiresFreshRadarRead}=require("../../app/lib/radar-read-freshness.ts");
const now=Date.parse("2026-12-19T18:53:00Z"), iso=ms=>new Date(ms).toISOString();
const all={latest:iso(now-4*60000),heartbeat:iso(now-4*60000+1000),ledger:iso(now-4*60000),infrastructure:iso(now-4*60000-1000),delivery:iso(now-4*60000+12000),telegram:iso(now-4*60000-500),heartbeatStatus:"success"};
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

test("refresh is bounded to six status artifacts; heavy historical files keep prior cache policy",()=>{for(const f of ["latest.json","heartbeat.json","evidence-ledger.json","infrastructure-drift.json","evidence-delivery-state.json","telegram-health.json"])assert.equal(requiresFreshRadarRead(f),true);for(const f of ["history.json","reward-recipients.json","chain-intelligence.json","clear-intelligence.json"])assert.equal(requiresFreshRadarRead(f),false)});
