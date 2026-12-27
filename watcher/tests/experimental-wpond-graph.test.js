const test = require("node:test")
const assert = require("node:assert/strict")
const fixture = require("../fixtures/wpond-distribution-20261227.json")
const {buildWpondGraph} = require("../lib/experimental-wpond-graph")
const copy = () => structuredClone(fixture)
test("archived collector counts: distinguish bounded recent sample from non-comparable baseline", () => {
  const g=buildWpondGraph(copy())
  assert.equal(g.latest.status,"REPORTED_SAMPLE")
  assert.equal(g.latest.distributorReferences,3)
  assert.deepEqual(g.latest.edges.map(e=>e.count),[0,0,0])
  assert.deepEqual(g.baseline.edges.map(e=>e.count),[36,145,455])
  assert.equal(g.baseline.outflows,600)
  assert.equal(g.scoreImpact,0)
  assert.equal(g.claims,"NOT_CONFIRMED")
  for (const k of ["exactAmounts","internalTransfers","settledClaims"]) assert.equal(g[k],null)
})
test("partial and stale-marked reports do not manufacture zero or recent evidence", () => {
  for(const change of [f=>f.latest.dataCoverage.distributor.coverageComplete=false,
    f=>f.latest.chainObservability.status="DEGRADED",
    f=>f.latest.status="STALE", f=>f.latest.dataCoverage.upstream.maxPagesReached=true,
    f=>f.latest.dataCoverage.distributor.cutoffTime="2026-12-20T00:00:00.000Z",
    f=>f.latest.chainObservability.upstreamTransactionsFetched=42]){
    const source=copy(); change(source); const g=buildWpondGraph(source)
    assert.equal(g.latest.status,"UNAVAILABLE")
    assert.deepEqual(g.latest.edges.map(e=>e.count),[null,null,null])
    assert.equal(g.baseline.outflows,600)
  }
})
test("invalid partition, missing lists, impossible funding and mismatched evidence fail closed",()=>{
  for(const change of [f=>f.latest.flowClassification.distributorOutflows=1,
    f=>f.latest.flowClassification.externalClaims=-1,
    f=>f.latest.recentExternalClaims=null,
    f=>f.latest.cycleAnalytics.liveFundingEventsAnalyzed=1,
    f=>f.latest.recentRewardWalletTransfers.push({}),
    f=>f.latest.flowClassification.rewardWalletTransfers=Number.MAX_SAFE_INTEGER+1]){
    const source=copy();change(source);assert.equal(buildWpondGraph(source).latest.status,"UNAVAILABLE")
  }
})
test("invalid source identity, schema or chronology cannot render evidence",()=>{
  for(const change of [f=>f.sourceCommit="main",f=>f.latest.entities.wpondMint="other",
    f=>f.latest.version="unknown", f=>f.baseline.generatedAt=f.latest.generatedAt,
    f=>f.latest.generatedAt="2026-02-30T00:00:00.000Z",f=>f.mode="live"]){
    const source=copy();change(source); assert.equal(buildWpondGraph(source),null)
  }
  assert.equal(buildWpondGraph(null),null)
})
test("bad baseline cannot masquerade as observed real historical graph",()=>{
  const source=copy();source.baseline.externalClaimsFound=456
  const g=buildWpondGraph(source)
  assert.deepEqual(g.baseline.edges.map(e=>e.count),[null,null,null])
  assert.deepEqual(g.latest.edges.map(e=>e.count),[0,0,0])
})
test("positive aggregate stays a candidate; never promotes to finality or exact token amounts",()=>{
  const f=copy()
  f.latest.flowClassification={distributorOutflows:2,rewardWalletTransfers:1,externalClaims:1}
  f.latest.recentRewardWalletTransfers=[{amount:1}]
  f.latest.recentExternalClaims=[{amount:2}]
  const g=buildWpondGraph(f)
  assert.deepEqual(g.latest.edges.map(e=>e.count),[0,1,1])
  assert.equal(g.claims,"NOT_CONFIRMED")
  assert.equal(g.settledClaims,null)
  assert.equal(g.exactAmounts,null)
})
