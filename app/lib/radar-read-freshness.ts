// Small status artifacts must agree; larger historical/analytical files retain their existing cache policy.
const FRESH_RADAR_FILES = new Set(["latest.json","heartbeat.json","evidence-ledger.json","infrastructure-drift.json","evidence-delivery-state.json","telegram-health.json"])
export function requiresFreshRadarRead(file: string): boolean { return FRESH_RADAR_FILES.has(file) }
// One short-lived cache key per server response, not a unique URL per visitor.
export function radarReadUrl(base: string, file: string, now: number): string {
  const url = new URL(base.replace(/\/+$/, "") + "/" + file.replace(/^\/+/, ""))
  url.searchParams.set("radar_refresh", String(Math.floor(now / 60_000)))
  return url.toString()
}
export type RadarReadFreshness = {
  status: "COHERENT" | "STALE" | "INCONSISTENT" | "MISSING"
  checkedAt: string
  issues: string[]
}
type ReadTimes = {
  latest?: unknown
  heartbeat?: unknown
  ledger?: unknown
  infrastructure?: unknown
  delivery?: unknown
  telegram?: unknown
  heartbeatStatus?: unknown
}
export function assessRadarRead(times: ReadTimes, now: number): RadarReadFreshness {
  const issues: string[] = []
  const parse = (v: unknown) => typeof v === "string" ? Date.parse(v) : NaN
  const fields = ["latest", "heartbeat", "ledger", "infrastructure", "delivery", "telegram"] as const
  const values = fields.map(field => ({ field, at: parse(times[field]) }))
  const missing = values.filter(v => !Number.isFinite(v.at))
  const stale = values.filter(v => Number.isFinite(v.at) && (now-v.at > 90*60_000 || v.at-now > 2*60_000))
  const anchor = Math.max(...[parse(times.latest), parse(times.heartbeat)].filter(Number.isFinite))
  // A full observation and publication need not have identical timestamps.
  // Allow five minutes to finish delivery after the full sweep.
  const behind = values.filter(v => Number.isFinite(v.at) && Number.isFinite(anchor) && anchor-v.at > 5*60_000)
  for (const v of missing) issues.push(v.field + " timestamp missing")
  for (const v of stale) issues.push(v.field + " outside freshness window")
  for (const v of behind) issues.push(v.field + " older than current sweep")
  if (times.heartbeatStatus !== "success") issues.push("Heartbeat not successful")
  const status = missing.length ? "MISSING" : stale.length ? "STALE" : behind.length || times.heartbeatStatus !== "success" ? "INCONSISTENT" : "COHERENT"
  return {status, checkedAt:new Date(now).toISOString(), issues}
}
