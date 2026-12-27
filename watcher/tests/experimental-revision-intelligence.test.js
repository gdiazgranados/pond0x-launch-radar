"use strict";
const {test}=require("node:test"),assert=require("node:assert/strict");
const {buildExperimentalIntelligence:build}=require("../lib/experimental-revision-intelligence");
const fixture=require("../fixtures/revision-intelligence-20261227.json");
const input=()=>structuredClone(fixture);
test("real Dec 27 events distinguish two revisions, one dependency and three replaced bundles",()=>{
 const r=build(input());
 assert.equal(r.rewardPool.events.length,1);assert.equal(r.rewardPool.current.status,"OBSERVED");
 assert.equal(r.rewardPool.claims,"NOT_CONFIRMED");assert.equal(r.revisions.length,2);
 assert.equal(r.revisions[0].to,r.revisions[1].from);
 assert.deepEqual(r.revisions.map(x=>x.retired),[1,2]);
 assert.deepEqual(r.revisions.map(x=>x.bundleRoles.miner.retired),[0,1]);
 assert.deepEqual(r.revisions.map(x=>x.bundleRoles["session-provider"].retired),[1,1]);
 assert.ok(r.revisions.every(x=>x.coverage==="HASH_LINEAGE_VERIFIED"&&x.semantic.classification==="NO_RECORDED_STATIC_INDICATOR_DELTA"));
 assert.equal(r.correlations.length,2);assert.ok(r.correlations.every(x=>x.causation==="NOT_ESTABLISHED"));
});
test("out-of-order and duplicate identical events do not inflate the count",()=>{
 const x=input();x.events.reverse();x.events.push(x.events[0]);assert.equal(build(x).revisions.length,2);
});
test("conflicting event IDs are excluded rather than silently overwritten",()=>{
 const x=input();const e=structuredClone(x.events[0]);e.evidence.changes[1].after=9;x.events.push(e);
 const r=build(x);assert.equal(r.revisions.length,1);assert.deepEqual(r.conflictingEventIds,[e.id]);
});
test("missing or modified hash evidence does not infer role or static semantic change",()=>{
 const x=input();x.minerHistory[0].bundles[0].sha256="a".repeat(64);
 const r=build(x);assert.equal(r.revisions[0].coverage,"EVENT_ONLY");assert.equal(r.revisions[0].semantic,null);
});
test("mismatched replacement counts fail closed",()=>{
 const x=input();x.events[0].evidence.changes[1].before=2;
 assert.equal(build(x).revisions[0].coverage,"CONFLICT");
});
test("stale and incomplete dependency data never establish absence; recorded events remain",()=>{
 const x=input();x.now+=91*60000;assert.equal(build(x).rewardPool.current.status,"UNAVAILABLE_OR_STALE");
 x.now=fixture.now;x.infra.routes[0].complete=false;assert.equal(build(x).rewardPool.current.status,"INCOMPLETE");
 assert.equal(build(x).rewardPool.events.length,1);
});
test("exact dependency and route are required; actual collector removal label supported",()=>{
 const x=input(),g=x.events[1].evidence.dependencyGroups[0];g.kind="api_not_observed";
 assert.equal(build(x).rewardPool.events[0].transition,"api_not_observed");
 g.endpoint="https://example.com/api/solana/rewardpool";assert.equal(build(x).rewardPool.events.length,0);
});
test("malformed input preserves explicit unknown state and does not throw",()=>{
 const r=build({events:[null,{}],minerHistory:[null],infra:{routes:[null]},now:0});
 assert.equal(r.rewardPool.current.status,"UNAVAILABLE_OR_STALE");assert.equal(r.revisions.length,0);
});
