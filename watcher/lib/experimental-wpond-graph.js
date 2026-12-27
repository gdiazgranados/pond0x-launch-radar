// Offline, score-neutral projection of archived collector reports. This module
// does not fetch blockchain data and does not establish transaction finality.
const ENTITIES = Object.freeze({
  distributor: "AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT",
  upstream: "BbMgFxZGVq5x6WC1yFeVzgtyckMZgj5FjPwdppMtShf",
  rewardWallet: "1orFCnFfgwPzSgUaoK6Wr3MjgXZ7mtk8NGz9Hh4iWWL",
  mint: "3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq",
})
const count = n => Number.isSafeInteger(n) && n >= 0
const sha = s => typeof s === "string" && /^[a-f0-9]{40}$/.test(s)
const date = s => typeof s === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString() === s
function coverage(c, address, minutes, end) {
  return c?.address === address && c.horizonMinutes === minutes &&
    c.coverageComplete === true && c.maxPagesReached === false &&
    count(c.pagesFetched) && count(c.transactionsFetched) && date(c.cutoffTime) &&
    Math.abs(Date.parse(end) - Date.parse(c.cutoffTime) - minutes * 60_000) <= 120_000
}
function validPartition(total, reward, other) {
  return [total, reward, other].every(count) && reward <= total && total - reward === other
}
function edges(funding, reward, other) {
  return [
    {id:"funding", from:"upstream", to:"distributor", count:funding},
    {id:"reward-wallet", from:"distributor", to:"rewardWallet", count:reward},
    {id:"external-candidates", from:"distributor", to:"external", count:other},
  ]
}
function buildWpondGraph(source) {
  if (source?.mode !== "archived-radar-reports" || ![source.sourceCommit, source.latestBlob, source.baselineBlob].every(sha)) return null
  const l = source.latest, b = source.baseline
  if (!date(l?.generatedAt) || !date(b?.generatedAt) || Date.parse(b.generatedAt) >= Date.parse(l.generatedAt)) return null
  if (l.version !== "1.3.0" || b.version !== "1.0.0" ||
    l.entities?.claimDistributor !== ENTITIES.distributor || l.entities?.upstream !== ENTITIES.upstream ||
    l.entities?.rewardWallet !== ENTITIES.rewardWallet || l.entities?.wpondMint !== ENTITIES.mint) return null

  const f = l.flowClassification, d = l.dataCoverage, o = l.chainObservability
  const funding = l.cycleAnalytics?.liveFundingEventsAnalyzed
  const complete = l.status === "LIVE" && o?.status === "HEALTHY" &&
    o.blindSpot === false && o.degraded === false &&
    o.distributorCoverageComplete === true && o.upstreamCoverageComplete === true &&
    coverage(d?.distributor, ENTITIES.distributor, 1440, l.generatedAt) &&
    coverage(d?.upstream, ENTITIES.upstream, 1440, l.generatedAt) &&
    o.distributorTransactionsFetched === d.distributor.transactionsFetched &&
    o.upstreamTransactionsFetched === d.upstream.transactionsFetched
  // A positive report also has to agree with the presence/absence flags and
  // the bounded examples. Do not reconstruct totals from truncated arrays.
  const consistent = count(funding) && l.fundingStatus?.observedInFetchedSample === (funding > 0) &&
    validPartition(f?.distributorOutflows, f?.rewardWalletTransfers, f?.externalClaims) &&
    [[l.recentFundingEvents, funding],[l.recentRewardWalletTransfers, f?.rewardWalletTransfers],
     [l.recentExternalClaims, f?.externalClaims]].every(([rows, n]) =>
      Array.isArray(rows) && rows.length === Math.min(n, 20)) &&
    (d?.distributor?.transactionsFetched !== 0 || f.distributorOutflows === 0) &&
    (d?.upstream?.transactionsFetched !== 0 || funding === 0)
  const validLatest = complete && consistent
  const baselineValid = validPartition(b.distributorOutflowsFound,b.rewardWalletTransfersFound,b.externalClaimsFound) &&
    [b.fundingEventsFound,b.distributorTransactionsFetched,b.upstreamTransactionsFetched,b.pagesPerAddress,b.cyclesAnalyzed,b.correlatedCycles].every(count) &&
    b.correlatedCycles <= b.cyclesAnalyzed
  return {
    mode:"ARCHIVED_REPORTS",scoreImpact:0,claims:"NOT_CONFIRMED",
    sourceCommit:source.sourceCommit, latestBlob:source.latestBlob, baselineBlob:source.baselineBlob,
    entities:{...ENTITIES},
    latest:{
      at:l.generatedAt, status:validLatest?"REPORTED_SAMPLE":"UNAVAILABLE",
      cutoffAt:validLatest?d.distributor.cutoffTime:null,
      distributorReferences:validLatest?d.distributor.transactionsFetched:null,
      upstreamReferences:validLatest?d.upstream.transactionsFetched:null,
      outflows:validLatest?f.distributorOutflows:null,
      edges:validLatest?edges(funding,f.rewardWalletTransfers,f.externalClaims):edges(null,null,null),
    },
    baseline:{
      at:b.generatedAt,status:baselineValid?"REPORTED_SAMPLE":"UNAVAILABLE",
      distributorReferences:baselineValid?b.distributorTransactionsFetched:null,
      upstreamReferences:baselineValid?b.upstreamTransactionsFetched:null,
      outflows:baselineValid?b.distributorOutflowsFound:null,
      edges:baselineValid?edges(b.fundingEventsFound,b.rewardWalletTransfersFound,b.externalClaimsFound):edges(null,null,null),
    },
    // The published reports lack exact raw SPL amounts, token-account ownership
    // and finalized transaction metadata. Unknown is never converted to zero.
    exactAmounts:null,internalTransfers:null,settledClaims:null,
  }
}
module.exports = { buildWpondGraph }
