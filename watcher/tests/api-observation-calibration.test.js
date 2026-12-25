"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { observeApi, successful, compareApiResponses } = require("../lib/api-observation");
const { buildSemanticChangeScore } = require("../lib/semantic-change-score");
const { activationBackendSignals } = require("../lib/portal-activity");
const { evaluateEvidence } = require("../lib/evidence-events");
const url = "https://www.pond0x.com/api/solana/rpc";
const request = (method="getAccountInfo", params=["test-public-account"], id=1) => JSON.stringify({jsonrpc:"2.0",id,method,params});
const result = id => JSON.stringify({jsonrpc:"2.0",id,result:{context:{slot:123,apiVersion:"2"},value:{data:[],owner:"example",lamports:1,executable:false,rentEpoch:0,space:0}}});
function sample(status, requestBody, responseBody, props={}) {
  return {url, status, method:"POST", apiObservation:observeApi({url,method:"POST",status,requestBody,responseBody}), ...props};
}
test("reported 404 -> 200 historical sample is not comparable and score-neutral", () => {
  const old = {status:404,size:21,schemaFingerprint:"err",schemaPaths:["error"]};
  const current = sample(200,request(),result(1),{size:633,schemaFingerprint:"account",schemaPaths:["jsonrpc","result.context.slot","result.value.lamports"]});
  assert.equal(successful(old),false);
  assert.equal(successful(current),true);
  const drift = compareApiResponses(old,current,true);
  assert.equal(drift.classification,"HTTP_RESPONSE_CHANGE_UNVERIFIED");
  assert.equal(drift.requestComparable,false);
  assert.equal(drift.sizeDelta,612);
});
test("same read method and params, different IDs, 404 -> valid response qualifies only on distinct samples", () => {
  const old=sample(404,request(), '{"error":"not found"}');
  const current=sample(200,request("getAccountInfo",["test-public-account"],2),result(2));
  assert.equal(compareApiResponses(old,current,true).classification,"FUNCTIONAL_API_TRANSITION");
  assert.equal(compareApiResponses(old,current,false).classification,"HTTP_RESPONSE_CHANGE_UNVERIFIED");
  const different=sample(200,request("getAccountInfo",["other-account"]),result(1));
  assert.equal(compareApiResponses(old,different,true).requestComparable,false);
  assert.equal(JSON.stringify(current.apiObservation).includes("test-public-account"),false);
});
test("restricted, failed, probe and RPC errors do not qualify as live; mismatched response IDs and write calls excluded", () => {
  for(const status of [301,401,403,404,405,503]) assert.equal(successful(sample(status,request(),result(1))),false);
  assert.equal(successful(sample(200,request(),result(2))),false);
  assert.equal(successful(sample(200,request(),JSON.stringify({jsonrpc:"2.0",id:1,error:{code:-1,message:"failed"}}))),false);
  assert.equal(successful(sample(200,request("sendTransaction"),result(1))),false);
  assert.equal(successful({status:200,method:"HEAD"}),false);
  assert.equal(activationBackendSignals([{...sample(200,request(),result(1)),backendSignals:["account_object","eligible_true"]}]).length,0);
});
test("PoolVault declaration counted once, not an independent convergence signal", () => {
  const route="/api/aqua/poolvault/v1/access";
  const scored=buildSemanticChangeScore({bundleDiff:{comparable:true,addedApiRoutes:[route],addedRoutes:[route+"/"],addedBundles:Array(26).fill("js"),removedBundles:Array(29).fill("old")}});
  assert.equal(scored.components.semantic,13);
  assert.equal(scored.components.convergenceBonus,0);
  assert.equal(scored.highValueEvidence.length,1);
});
const now=Date.parse("2026-12-24T22:35:00Z"), at=new Date(now).toISOString(), prior="2026-12-24T21:35:00Z";
test("functional RPC event is one INFO observation with fresh comparable snapshots, not a claim",()=>{
  const old=sample(404,request(),'{"error":"not found"}'), current=sample(200,request(),result(1));
  const latest={snapshotId:"2026-12-24_223438",generatedAt:at,discovery:{sourceSnapshotId:"2026-12-24_223438",apiResponseDrift:{scoreNeutral:true,previousSnapshotId:"2026-12-24_213438",changedRoutes:[{route:"/api/solana/rpc",...compareApiResponses(old,current,true)}]}}};
  const first=evaluateEvidence({latest,now});
  const event=first.events.find(e=>e.kind==="FUNCTIONAL_API_TRANSITION");
  assert.ok(event?.decision.eligible); assert.equal(event.context.claimsAvailable,"NOT_CONFIRMED");
  assert.match(event.message,/score-neutral/);
  assert.ok(Number.isFinite(Date.parse(event.interval.startAt)));
  assert.equal(evaluateEvidence({latest,now,previous:first.state}).events.filter(e=>e.kind==="FUNCTIONAL_API_TRANSITION").length,0);
  latest.discovery.apiResponseDrift.changedRoutes[0].requestComparable=false;
  assert.equal(evaluateEvidence({latest,now}).events.filter(e=>e.kind==="FUNCTIONAL_API_TRANSITION").length,0);
});
test("18 route-origin observations grouped into 2 dependencies across 9 routes; no rows lost",()=>{
  const routes=["/","/mining","/swap","/spawn","/water","/pondsol","/solana/leaderboard","/friends","/solana/spare"];
  const endpoints=["https://api.web3modal.org/","https://pulse.walletconnect.org/"];
  const previous={pendingInfrastructureEndpoints:routes.flatMap(route=>endpoints.map(value=>({route,value,category:"api",present:true,at:prior,baselineAt:"2026-12-24T20:35:00Z"})))};
  const infrastructure={schemaVersion:1,checkedAt:at,baselineAt:prior,routes:routes.map(route=>({route,complete:true,apiEndpoints:endpoints}))};
  const event=evaluateEvidence({previous,infrastructure,now}).events.find(e=>e.kind==="INFRASTRUCTURE_CHANGE");
  assert.equal(event.evidence.changes.length,18); assert.equal(event.evidence.dependencyGroups.length,2); assert.equal(event.evidence.affectedRoutes.length,9);
  assert.equal(event.interval.startAt,"2026-12-24T20:35:00Z");
  assert.match(event.message,/Unique dependency transitions: 2; affected routes: 9; raw observations: 18/);
});
test("healthy independent home activity feed capture variation archived but not delivered; actual missing health is not suppressed",()=>{
  const previous={pendingInfrastructureEndpoints:[{route:"/",category:"api",value:"https://www.pond0x.com/api/activity",present:false,at:prior}]};
  const infrastructure={schemaVersion:1,checkedAt:at,baselineAt:prior,routes:[{route:"/",complete:true,apiEndpoints:[]}]};
  const latest={snapshotId:"2026-12-24_223438",generatedAt:at,portalActivity:{snapshotId:"2026-12-24_223438",httpStatus:200}};
  const event=evaluateEvidence({previous,infrastructure,latest,now}).events.find(e=>e.kind==="INFRASTRUCTURE_CHANGE");
  assert.equal(event.decision.eligible,false); assert.equal(event.evidence.changes.length,1);
  latest.portalActivity.httpStatus=503;
  assert.equal(evaluateEvidence({previous,infrastructure,latest,now}).events.find(e=>e.kind==="INFRASTRUCTURE_CHANGE").decision.eligible,true);
});
