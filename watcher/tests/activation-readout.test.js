"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {assessActivationReadout,normalizeActivationDecision,refreshActivationReadout}=require("../../app/lib/activation-readout.ts");
const {buildDecision}=require("../lib/activation-decision-engine");
const TIME=Date.parse("2026-12-22T03:35:46.404Z"),M=60000,iso=t=>new Date(t).toISOString();
const snapshot={snapshotId:"fixture-2026-12-21",generatedAt:iso(TIME),level:"CRITICAL",launchImminent:true,activationState:"IDLE",observability:{status:"HEALTHY",blindSpot:false}};
const heartbeat={lastSuccessAt:iso(TIME+1196),status:"success"};
const consistency={status:"CONSISTENT"};
const fixture={version:1,snapshotId:snapshot.snapshotId,checkedAt:iso(TIME+129),state:"WATCH",decisionStrength:20,
 scores:{semanticChange:10,correlation:10,evidenceConfidence:20,activationTimeline:30},gates:{activationTransition:false,runtimeEvidence:false,distributionEvidence:false,domainCount:1,highConfidenceEvidence:0}};
const now=TIME+2000;
const assess=(extra={})=>assessActivationReadout({snapshot,decision:fixture,heartbeat,consistency,now,...extra});
test("observed contradiction shape: CRITICAL + IDLE + WATCH reports producer WATCH, not launch",()=>{
 const r=assess();assert.equal(r.status,"FRESH");assert.equal(r.label,"WATCH");assert.equal(r.decision.state,"WATCH");
 assert.match(r.reason,/gates are not met/);assert.equal(snapshot.level,"CRITICAL");assert.equal(snapshot.activationState,"IDLE");
});
test("missing, unknown version, invalid schema, fabricated launch state and invalid score fail closed",()=>{
 for(const d of [null,{}, {...fixture,version:2},{...fixture,state:"CONFIRMED_LAUNCH"},{...fixture,decisionStrength:101},{...fixture,scores:{...fixture.scores,evidenceConfidence:"85"}},{...fixture,gates:{...fixture.gates,domainCount:-1}}]){
  const r=assess({decision:d});assert.equal(r.status,"UNAVAILABLE");assert.equal(r.label,"UNKNOWN");assert.equal(r.decision,null);
 }
});
test("snapshot identity and latest/history mismatch both fail closed even with fresh timestamp",()=>{
 for(const input of [{decision:{...fixture,snapshotId:"wrong"}},{consistency:{status:"HISTORY_FALLBACK"}},{consistency:{status:"HISTORY_LAG"}},{consistency:null}]){
  const r=assess(input);assert.equal(r.status,"MISMATCH");assert.equal(r.decision,null);
 }
});
test("stale or future-dated decision/snapshot/heartbeat cannot display current",()=>{
 const stale=assess({now:TIME+91*M});assert.equal(stale.status,"STALE");assert.equal(stale.label,"UNKNOWN");
 for(const input of [{decision:{...fixture,checkedAt:iso(now+3*M)}},{snapshot:{...snapshot,generatedAt:iso(now+3*M)}},{heartbeat:{...heartbeat,lastSuccessAt:iso(now+3*M)}}])assert.equal(assess(input).status,"STALE");
});
test("chronological or sweep interval conflicts reject",()=>{
 for(const input of [{decision:{...fixture,checkedAt:iso(TIME-1)}},{decision:{...fixture,checkedAt:iso(TIME+6*M)},heartbeat:{...heartbeat,lastSuccessAt:iso(TIME+7*M)},now:TIME+8*M},{heartbeat:{...heartbeat,lastSuccessAt:iso(TIME+10)}},{heartbeat:{...heartbeat,lastSuccessAt:iso(TIME+7*M)},now:TIME+8*M}]){
  assert.equal(assess(input).status,"MISMATCH");
 }
});
test("unsuccessful sweep, missing heartbeat, blind spot and absent clock never show current",()=>{
 assert.equal(assess({heartbeat:{...heartbeat,status:"running"}}).status,"UNVERIFIED");
 assert.equal(assess({heartbeat:null}).status,"UNAVAILABLE");
 assert.equal(assess({snapshot:{...snapshot,observability:{status:"BLIND_SPOT"}}}).status,"UNVERIFIED");
 assert.equal(assess({snapshot:{...snapshot,observability:{blindSpot:true}}}).status,"UNVERIFIED");
 assert.equal(assess({snapshot:{...snapshot,observability:undefined}}).status,"UNVERIFIED");
 assert.equal(assess({snapshot:{...snapshot,observability:{status:"DEGRADED"}}}).status,"UNVERIFIED");
 assert.equal(assess({now:null}).status,"UNAVAILABLE");
});
test("real existing producer output: WATCH, structural, runtime, convergence, critical candidate retain semantics",()=>{
 const events=[{type:"FLAG_UNLOCKED"}],variants=[
  {args:{semantic:10,correlation:10,confidence:20,activation:20,timeline:{}},state:"WATCH",label:"WATCH"},
  {args:{semantic:40,correlation:10,confidence:20,activation:20,timeline:{}},state:"STRUCTURAL_CHANGE",label:"STRUCTURAL CHANGE"},
  {args:{semantic:10,correlation:10,confidence:75,activation:40,timeline:{recent:{events,domains:["web"],domainCount:1}}},state:"RUNTIME_ACTIVATION",label:"RUNTIME TRANSITION OBSERVED"},
  {args:{semantic:10,correlation:60,confidence:85,activation:60,timeline:{recent:{events,domains:["web","api","recipients"],domainCount:3}}},state:"HIGH_CONFIDENCE_CONVERGENCE",label:"EVIDENCE CONVERGENCE"},
  {args:{semantic:90,correlation:95,confidence:95,activation:95,timeline:{recent:{events,domains:["web","api","recipients","distributor"],domainCount:4}}},state:"CRITICAL_ACTIVATION_CANDIDATE",label:"CRITICAL EVIDENCE CANDIDATE"}
 ];
 for(const {args,state,label} of variants){const produced=buildDecision({...args,latest:snapshot});assert.equal(produced.state,state);
  const r=assess({decision:{...produced,checkedAt:fixture.checkedAt}});assert.equal(r.status,"FRESH");assert.equal(r.label,label);assert.equal(r.decision.state,state);assert.doesNotMatch(r.label,/LAUNCH CONFIRMED|IMMINENT|CONDITIONS MET/i);
 }
});
test("malformed or contradictory promotion gates rejected; no new threshold engine",()=>{
 assert.equal(normalizeActivationDecision({...fixture,state:"CRITICAL_ACTIVATION_CANDIDATE",gates:{...fixture.gates,activationTransition:true,runtimeEvidence:true,distributionEvidence:false}}),null);
 assert.equal(normalizeActivationDecision({...fixture,state:"RUNTIME_ACTIVATION"}),null);
 assert.equal(normalizeActivationDecision({...fixture,state:"HIGH_CONFIDENCE_CONVERGENCE"}),null);
});
test("API normalization retains approved source fields only",()=>{
 const d=normalizeActivationDecision({...fixture,token:"fixture-key",strongestEvidence:[{private:"secret"}],scores:{...fixture.scores,secret:"hidden"},gates:{...fixture.gates,extra:"secret"}});
 assert.equal(d.state,"WATCH");assert.doesNotMatch(JSON.stringify(d),/fixture-key|secret|hidden/);
});
test("client cannot promote rejected server read, cached snapshots age out, failed fetch hides current",()=>{
 const server=assess();assert.equal(refreshActivationReadout(server,snapshot,heartbeat,consistency,now,null).status,"FRESH");
 assert.equal(refreshActivationReadout(server,snapshot,heartbeat,consistency,TIME+91*M,null).status,"STALE");
 assert.equal(refreshActivationReadout(server,snapshot,heartbeat,consistency,now,"request failed").status,"UNVERIFIED");
 const rejected={status:"MISMATCH",decision:fixture};assert.equal(refreshActivationReadout(rejected,snapshot,heartbeat,consistency,now,null).status,"MISMATCH");
 assert.equal(refreshActivationReadout(server,{...snapshot,snapshotId:"different"},heartbeat,consistency,now,null).status,"MISMATCH");
});
test("dashboard wiring uses existing artifact, explicit labels and strips unvalidated embedded decision",()=>{
 const base=path.join(__dirname,"../.."),read=f=>fs.readFileSync(path.join(base,f),"utf8");
 const api=read("app/api/radar/route.ts"),hook=read("app/hooks/useRadarData.ts"),page=read("app/page.tsx");
 assert.match(api,/"activation-decision\.json"/);assert.match(api,/assessActivationReadout\(\{ snapshot: current, decision: activationDecision, heartbeat, consistency/);
 assert.match(api,/readFreshness\.status === "COHERENT" && activationReadout\.status === "FRESH"/);
 assert.match(hook,/setActivationReadout\(json\.activationReadout \|\| null\)/);
 assert.match(page,/refreshActivationReadout\(serverActivationReadout, current, heartbeatData, snapshotConsistency, now, radarFetchError\)/);
 assert.match(page,/activationDecision: activationReadout\.decision \?\? undefined/);
 assert.doesNotMatch(page,/activation conditions met|critical launch modules aligned|weighted launch confidence/i);
 assert.doesNotMatch(read("app/lib/radar.ts"),/ACTIVATION CONDITIONS MET|HIGH-CONVICTION SETUP/);
});
