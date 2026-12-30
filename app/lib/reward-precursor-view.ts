type PrecursorEvidence = {
  signature: string
  state: "PREPARED" | "TRANSFER_CONFIRMED"
  timestamp: number
  delaySeconds: number | null
}

export type RewardPrecursorView = {
  state: "AWAITING OBSERVATION" | "STALE / UNAVAILABLE" | "PARTIAL OBSERVATION" | "BATCH OBSERVED" | "ACCOUNTS PREPARED" | "TRANSFERS OBSERVED" | "NO MATCH OBSERVED"
  checkedAt: string | null
  coverage: "BOUNDED_PROVIDER_SAMPLE" | "PARTIAL" | null
  prepared: number | null
  matched: number | null
  recentTransfers: number | null
  evidence: PrecursorEvidence[]
}
const record = (value: unknown): Record<string, unknown> | null =>
  value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null
const count = (value: unknown): number | null =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= 256 ? value : null
const sig = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(value)

export function rewardPrecursorView(raw: unknown, now: number | null): RewardPrecursorView {
  const empty: RewardPrecursorView = {state:"AWAITING OBSERVATION",checkedAt:null,coverage:null,prepared:null,matched:null,recentTransfers:null,evidence:[]}
  const source = record(raw)
  if (!source) return empty
  const checkedAt = typeof source.checkedAt === "string" && Number.isFinite(Date.parse(source.checkedAt)) ? source.checkedAt : null
  const stale: RewardPrecursorView = {...empty,state:"STALE / UNAVAILABLE",checkedAt}
  if (source.version !== 1 || source.scoreNeutral !== true || source.status !== "EXPERIMENTAL" || !checkedAt || now === null || !Number.isFinite(now)) return stale
  const age = now - Date.parse(checkedAt)
  if (age > 90 * 60_000 || age < -2 * 60_000) return stale
  const coverage = source.coverage === "BOUNDED_PROVIDER_SAMPLE" || source.coverage === "PARTIAL" ? source.coverage : null
  const prepared = count(source.prepared), matched = count(source.matched), recentTransfers = count(source.recentTransferCount)
  if (!coverage || prepared === null || matched === null || recentTransfers === null || prepared + matched > 256) return stale
  // Never imply zero activity from a partial result or from other reward mechanisms.
  const visible = (n: number) => coverage === "PARTIAL" && n === 0 ? null : n
  const state = recentTransfers >= 2 && source.distributionState === "DISTRIBUTING_OBSERVED" ? "BATCH OBSERVED" :
    prepared > 0 ? "ACCOUNTS PREPARED" : matched > 0 || recentTransfers > 0 ? "TRANSFERS OBSERVED" :
    coverage === "PARTIAL" ? "PARTIAL OBSERVATION" : "NO MATCH OBSERVED"
  const evidence: PrecursorEvidence[] = []
  if (Array.isArray(source.correlations)) for (const rawRow of source.correlations.slice(0, 256)) {
    const row = record(rawRow)
    if (!row || (row.state !== "PREPARED" && row.state !== "TRANSFER_CONFIRMED")) continue
    const event = record(row.state === "TRANSFER_CONFIRMED" ? row.transfer : row.creation)
    if (!event || !sig(event.signature) || typeof event.timestamp !== "number" || !Number.isSafeInteger(event.timestamp) || event.timestamp <= 0 ||
        event.timestamp * 1000 > Date.parse(checkedAt)) continue
    const delaySeconds = row.state === "TRANSFER_CONFIRMED" && typeof row.delaySeconds === "number" && Number.isSafeInteger(row.delaySeconds) && row.delaySeconds >= 0 ? row.delaySeconds : null
    evidence.push({state:row.state,signature:event.signature,timestamp:event.timestamp,delaySeconds})
    if (evidence.length === 3) break
  }
  return {state,checkedAt,coverage,prepared:visible(prepared),matched:visible(matched),recentTransfers:visible(recentTransfers),evidence}
}
