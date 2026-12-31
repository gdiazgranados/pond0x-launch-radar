"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {buildEcosystemActivation} = require("../lib/ecosystem-activation");
const {ecosystemActivationView} = require("../../app/lib/ecosystem-activation-view.ts");
const at="2026-12-31T00:00:14.896Z", snap="2026-12-30_235913", now=Date.parse(at);
const sig="DuFzAPrYKYwtNCykVZqR4KJwhii6RbrabawwgokcyUXehxgVfDiFnQDdjrj4A67a7Wqy31S9vTCH7tnH6iw5nDT";
const distributor="AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT", mint="3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq";
const recipient="2Fb6w27jungs6fEmPd2GHLFvkt4YZoHgLgZshMx1VBrq";
const when="2026-12-30T23:59:33.005Z";
const route=(route,lastStatus)=>({route,lastStatus,probed:true,lastSeenAt:when,lastSnapshotId:snap,firstSeenAt:"2026-12-24T12:00:00.000Z"});
const doc=(route)=>({route,finalRoute:route,complete:true,documentStatus:200});
function fixture() {
  return {generatedAt:at,snapshotId:snap,routeApi:{snapshotId:snap,checkedAt:when,liveRoutes:[route("/water",200),route("/spawn",200),route("/mining",200),route("/swap",200)],
    dormantApiRoutes:[route("/api/aqua/poolvault/v1/access",404),route("/api/pro/extra",401),route("/api/geoff/plan",401)]},
    infra:{checkedAt:when,routes:[doc("/water"),doc("/spawn"),doc("/mining"),doc("/swap")],minerVersionMonitor:{checkedAt:when,observedVersion:"xMiner v3.2"},
      miningCoverage:{observatory:{generatedAt:when,validProgress:{validFrames:15}}}},
    clear:{status:"LIVE_OBSERVATION",scoreNeutral:true,generatedAt:when,activity:{issuanceObserved:true,issuanceEvents:[{signature:sig,timestamp:"2026-12-30T14:20:58.000Z",paperAmount:1.3,ccpuAmount:2.6}]}},
    chain:{status:"LIVE",generatedAt:when,entities:{claimDistributor:distributor,wpondMint:mint},dataCoverage:{distributor:{coverageComplete:true}},recentExternalClaims:[]},
    discovery:{checkedAt:when,sourceSnapshotId:snap,portalActivity:{snapshotId:snap,asOf:when,apiState:"OBSERVED",partial:false,telemetryHealth:{state:"COMPLETE"},categories:[{kind:"rewards",available:true,reportedCount:0}]}}}
}
const row=(r,id)=>r.rows.find(x=>x.id===id);
test("public 200 does not establish lock, register, reward or launch activation",()=>{
  const f=fixture(), before=JSON.stringify(f), r=buildEcosystemActivation(f);
  assert.equal(JSON.stringify(f),before); assert.equal(r.scoreNeutral,true);
  for (const id of ["pondwater","spawn","swap-rewards"]) assert.equal(row(r,id).state,"PUBLIC_SURFACE_OBSERVED");
  assert.ok(r.rows.every(x=>x.distribution==="NOT_ESTABLISHED"));
  assert.equal(row(r,"poolvault").state,"DECLARED_SURFACE");
  assert.equal(row(r,"poolvault").surfaces[0].status,404);
  assert.equal(row(r,"geoff-keys").state,"NOT_OBSERVED");
});
test("xMiner public progress remains a report and v3.2 does not establish v5",()=>{
  const r=buildEcosystemActivation(fixture());
  const x=row(r,"miner");
  assert.equal(x.state,"PUBLIC_RUNTIME_REPORTED"); assert.match(x.detail,/xMiner v3\.2/); assert.equal(x.evidence.count,15);
});
test("issuance includes valid evidence and cannot become a reward distribution",()=>{
  const f=fixture(); let r=buildEcosystemActivation(f);
  assert.equal(row(r,"clear").state,"ON_CHAIN_ISSUANCE_OBSERVED"); assert.equal(row(r,"clear").evidence.signature,sig);
  f.clear.activity.issuanceEvents[0].signature="invalid";
  r=buildEcosystemActivation(f); assert.notEqual(row(r,"clear").state,"ON_CHAIN_ISSUANCE_OBSERVED");
});
test("positive wPOND transfers remain unclassified, wrong mint/sender cannot qualify",()=>{
  const f=fixture(); const t={signature:sig,mint,from:distributor,to:recipient,amount:1234,timestamp:Math.floor(now/1000)-60};
  f.chain.recentExternalClaims=[t];
  let r=buildEcosystemActivation(f);
  assert.equal(row(r,"distributor").state,"UNATTRIBUTED_TRANSFER_OBSERVED");assert.equal(row(r,"distributor").distribution,"NOT_ESTABLISHED");
  assert.equal(row(r,"pondwater").state,"PUBLIC_SURFACE_OBSERVED");
  for (const bad of [{mint:"other"},{from:recipient},{amount:0},{timestamp:Math.floor(now/1000)+60}]) {
    f.chain.recentExternalClaims=[{...t,...bad}]; r=buildEcosystemActivation(f);
    assert.notEqual(row(r,"distributor").state,"UNATTRIBUTED_TRANSFER_OBSERVED");
  }
});
test("stale, future and wrong-snapshot inputs do not invent positive evidence",()=>{
  const f=fixture();
  f.routeApi.snapshotId="old"; f.infra.checkedAt="2026-12-30T20:00:00Z";
  f.clear.generatedAt="2026-12-30T20:00:00Z";f.chain.generatedAt="2026-12-31T01:00:00Z";f.discovery.sourceSnapshotId="old";
  const r=buildEcosystemActivation(f);assert.equal(r.coverage,"UNAVAILABLE"); assert.ok(r.rows.every(x=>x.state==="NOT_OBSERVED"));
  assert.deepEqual(ecosystemActivationView(r,now).rows,[]);
});
test("incomplete portal data never displays zero and missing chain coverage is not absence",()=>{
  const f=fixture(); f.discovery.portalActivity.partial=true; f.chain.dataCoverage.distributor.coverageComplete=false;
  const r=buildEcosystemActivation(f);
  assert.equal(row(r,"swap-rewards").evidence,null); assert.match(row(r,"distributor").detail,/incomplete/);
});
test("UI rejects stale reports and unsupported or forged execution states",()=>{
  const r=buildEcosystemActivation(fixture());
  assert.equal(ecosystemActivationView(r,now).rows.length,r.rows.length);
  assert.deepEqual(ecosystemActivationView(r,now+91*60_000).rows,[]);
  assert.deepEqual(ecosystemActivationView(r,now-3*60_000).rows,[]);
  const x=row(r,"pondwater");x.state="ON_CHAIN_ISSUANCE_OBSERVED";x.evidence={kind:"ISSUANCE",signature:sig,observedAt:when};
  assert.ok(!ecosystemActivationView(r,now).rows.some(x=>x.id==="pondwater"));
});
test("hourly workflow enables precursor at the actual chain collector, not only manual workflow",()=>{
  const root=path.join(__dirname,"../..");
  const workflow=fs.readFileSync(path.join(root,".github/workflows/radar.yml"),"utf8");
  assert.match(workflow,/run: node watcher\/chain-intelligence\.js\s+env:\s+HELIUS_API_KEY:[^\n]*\n\s+REWARD_PRECURSOR_EXPERIMENT: '1'/);
  const radar=fs.readFileSync(path.join(root,"watcher/radar.js"),"utf8");
  assert.ok(radar.indexOf("result.ecosystemActivation =")>radar.indexOf("const result = buildDetectionResult("));
  assert.ok(radar.indexOf("result.ecosystemActivation =")<radar.lastIndexOf("await persistDetectionOutputs("));
});
