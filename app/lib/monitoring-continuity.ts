// A published successful heartbeat is the only evidence of a completed sweep.
// This is display-only: no scoring, alerts, scheduling or provider reads.
const MINUTE = 60_000
const FRESH_LIMIT = 90 * MINUTE
type Heartbeat = { lastRunAt?: unknown; status?: unknown; lastSuccessAt?: unknown; scheduleMinutes?: unknown }
export function publishedSuccess(heartbeat: Heartbeat | null | undefined, now: number): string | null {
  const at = heartbeat?.lastSuccessAt
  if (heartbeat?.status !== "success" || typeof at !== "string" || !Number.isFinite(now)) return null
  const ms = Date.parse(at)
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== at || ms > now) return null
  return at
}
export function selectPublishedHeartbeat<T extends Heartbeat>(current: T | null, incoming: T | null, now: number): T | null {
  const prior = publishedSuccess(current, now), next = publishedSuccess(incoming, now)
  if (!next) return prior ? current : null
  return !prior || next >= prior ? incoming : current
}
const tones = {
  UNKNOWN: {label:"UNKNOWN", tone:"text-slate-300",badge:"border-slate-500/30 bg-slate-500/10 text-slate-200",dot:"bg-slate-400"},
  FRESH: {label:"FRESH",tone:"text-emerald-300",badge:"border-emerald-500/30 bg-emerald-500/10 text-emerald-200",dot:"bg-emerald-400"},
  LAGGING: {label:"LAGGING",tone:"text-yellow-300",badge:"border-yellow-500/30 bg-yellow-500/10 text-yellow-200",dot:"bg-yellow-400"},
  STALE: {label:"STALE",tone:"text-red-300",badge:"border-red-500/30 bg-red-500/10 text-red-200",dot:"bg-red-400"},
} as const
export function assessMonitoringContinuity(heartbeat: Heartbeat | null | undefined, now: number) {
  const lastSuccessAt = publishedSuccess(heartbeat, now)
  const cadence = heartbeat?.scheduleMinutes
  const scheduleMinutes = typeof cadence === "number" && Number.isSafeInteger(cadence) && cadence >= 5 && cadence <= 90 ? cadence : 60
  if (!lastSuccessAt) return {heartbeat:tones.UNKNOWN,lastSuccessAt,nextExpectedAt:null,ageMinutes:null,estimatedUnobservedIntervals:null,scheduleMinutes}
  const ms = Date.parse(lastSuccessAt)
  const elapsed = now - ms
  const status = elapsed > FRESH_LIMIT ? "STALE" : elapsed > (scheduleMinutes + 15)*MINUTE ? "LAGGING" : "FRESH"
  return {heartbeat:tones[status],lastSuccessAt,nextExpectedAt:new Date(ms+scheduleMinutes*MINUTE).toISOString(),ageMinutes:Math.floor(elapsed/MINUTE),estimatedUnobservedIntervals:status==="STALE"?Math.floor(elapsed/(scheduleMinutes*MINUTE)):0,scheduleMinutes}
}

// Do not label a snapshot LIVE unless both it and its successful publication
// are current and consistent. A badge cannot establish monitoring coverage.
export function displayedSnapshotLabel(generatedAt: unknown, heartbeat: Heartbeat | null | undefined, now: number, consistency: string | undefined) {
  const publication = assessMonitoringContinuity(heartbeat, now)
  const snapshot = assessMonitoringContinuity({status:"success", lastSuccessAt:generatedAt, scheduleMinutes:publication.scheduleMinutes}, now)
  if (snapshot.heartbeat.label === "STALE" || publication.heartbeat.label === "STALE") return "STALE"
  if (snapshot.heartbeat.label === "UNKNOWN" || publication.heartbeat.label === "UNKNOWN") return "UNVERIFIED"
  if (consistency !== "CONSISTENT" || Date.parse(snapshot.lastSuccessAt!) > Date.parse(publication.lastSuccessAt!)) return "UNVERIFIED"
  if (snapshot.heartbeat.label === "LAGGING" || publication.heartbeat.label === "LAGGING") return "LAGGING"
  return "LIVE"
}
