// Display adapter for the existing producer artifact; never recomputes the
// activation decision, changes scores, or treats a candidate as a launch.
import type { ActivationDecision } from "../types/radar"

export type ActivationReadStatus = "FRESH" | "STALE" | "MISMATCH" | "UNAVAILABLE" | "UNVERIFIED"
export type ActivationReadout = {
  status: ActivationReadStatus
  label: string
  reason: string
  decision: ActivationDecision | null
}

const states = {
  QUIET: ["QUIET", "The producer found no fresh decision-grade activation evidence; absence is not proof of inactivity."],
  WATCH: ["WATCH", "Evidence warrants monitoring, but the producer's runtime or convergence gates are not met."],
  STRUCTURAL_CHANGE: ["STRUCTURAL CHANGE", "A structural change was observed, without sufficient runtime confirmation."],
  RUNTIME_ACTIVATION: ["RUNTIME TRANSITION OBSERVED", "The producer reports an observed feature-state transition, not a confirmed launch or payout."],
  HIGH_CONFIDENCE_CONVERGENCE: ["EVIDENCE CONVERGENCE", "Multiple evidence domains converge; this is not a confirmed launch or payout."],
  CRITICAL_ACTIVATION_CANDIDATE: ["CRITICAL EVIDENCE CANDIDATE", "The producer's multi-domain candidate warrants investigation; launch and payout remain unverified."],
} as const

type Row = Record<string, unknown>
const record = (v: unknown): Row | null => v && typeof v === "object" && !Array.isArray(v) ? v as Row : null
const at = (v: unknown) => typeof v === "string" && Number.isFinite(Date.parse(v)) ? Date.parse(v) : NaN
const finitePct = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 100
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0
const msg = (v: unknown) => typeof v === "string" ? v.slice(0, 800) : undefined
const MAX_AGE = 90 * 60_000
const MAX_SKEW = 5 * 60_000
const FUTURE_TOLERANCE = 2 * 60_000

function unavailable(status: Exclude<ActivationReadStatus, "FRESH">, reason: string): ActivationReadout {
  return { status, label: "UNKNOWN", reason, decision: null }
}

export function normalizeActivationDecision(raw: unknown): ActivationDecision | null {
  const d = record(raw), s = record(d?.scores), g = record(d?.gates)
  if (!d || d.version !== 1 || typeof d.snapshotId !== "string" || !/^[A-Za-z0-9_.:+-]{1,100}$/.test(d.snapshotId) ||
      typeof d.checkedAt !== "string" || !Number.isFinite(at(d.checkedAt)) ||
      typeof d.state !== "string" || !Object.hasOwn(states, d.state) ||
      !finitePct(d.decisionStrength) || !s || !finitePct(s.semanticChange) ||
      !finitePct(s.correlation) || !finitePct(s.evidenceConfidence) || !finitePct(s.activationTimeline) ||
      !g || typeof g.activationTransition !== "boolean" || typeof g.runtimeEvidence !== "boolean" ||
      typeof g.distributionEvidence !== "boolean" || !count(g.domainCount) || !count(g.highConfidenceEvidence)) return null

  // Validate semantic flags, not thresholds or scores. The versioned producer
  // remains the only place that determines its numerical promotion gates.
  if ((d.state === "RUNTIME_ACTIVATION" || d.state === "CRITICAL_ACTIVATION_CANDIDATE") &&
      (!g.activationTransition || !g.runtimeEvidence)) return null
  if (d.state === "CRITICAL_ACTIVATION_CANDIDATE" && !g.distributionEvidence) return null
  if (d.state === "HIGH_CONFIDENCE_CONVERGENCE" && !g.runtimeEvidence) return null

  return {
    version: 1, snapshotId: d.snapshotId, checkedAt: d.checkedAt, state: d.state, decisionStrength: d.decisionStrength,
    scores: { semanticChange: s.semanticChange, correlation: s.correlation, evidenceConfidence: s.evidenceConfidence, activationTimeline: s.activationTimeline },
    gates: { activationTransition: g.activationTransition, runtimeEvidence: g.runtimeEvidence, distributionEvidence: g.distributionEvidence, domainCount: g.domainCount, highConfidenceEvidence: g.highConfidenceEvidence },
    reasons: Array.isArray(d.reasons) ? d.reasons.slice(0, 8).filter((v): v is string => typeof v === "string").map(v => v.slice(0, 500)) : [],
    interpretation: msg(d.interpretation), caution: msg(d.caution),
  }
}

export function assessActivationReadout({ snapshot, decision, heartbeat, consistency, now }: {
  snapshot: unknown; decision: unknown; heartbeat: unknown; consistency: unknown; now: number | null
}): ActivationReadout {
  const row = record(snapshot), d = normalizeActivationDecision(decision), hb = record(heartbeat), sync = record(consistency)
  if (now === null || !Number.isFinite(now) || !row || !d) return unavailable("UNAVAILABLE", "A validated current decision or observation clock is missing.")
  if (d.snapshotId !== row.snapshotId || sync?.status !== "CONSISTENT") return unavailable("MISMATCH", "The decision and selected latest/history snapshot do not agree.")
  const snapshotAt = at(row.generatedAt), decisionAt = at(d.checkedAt), completedAt = at(hb?.lastSuccessAt)
  if (![snapshotAt, decisionAt, completedAt].every(Number.isFinite)) return unavailable("UNAVAILABLE", "Decision, snapshot or successful-sweep time is missing.")
  if ([snapshotAt, decisionAt, completedAt].some(t => now - t > MAX_AGE || t - now > FUTURE_TOLERANCE)) return unavailable("STALE", "Decision, snapshot or completed sweep is outside the freshness window.")
  if (snapshotAt > decisionAt || decisionAt - snapshotAt > MAX_SKEW || decisionAt > completedAt || completedAt - decisionAt > MAX_SKEW)
    return unavailable("MISMATCH", "Decision and successful-sweep timestamps do not align.")
  const obs = record(row.observability)
  if (hb?.status !== "success" || obs?.blindSpot === true || obs?.status !== "HEALTHY")
    return unavailable("UNVERIFIED", "A successful sweep with healthy web visibility is not established.")
  const [label, reason] = states[d.state as keyof typeof states]
  return { status: "FRESH", label, reason, decision: d }
}

// The API already checks the original heartbeat and snapshot, before the hook
// normalizes them or keeps an older heartbeat. Never promote a rejected server
// observation, and recheck freshness locally even if network refresh stopped.
export function refreshActivationReadout(serverReadout: unknown, snapshot: unknown, heartbeat: unknown, consistency: unknown, now: number | null, fetchError: unknown): ActivationReadout {
  if (fetchError) return unavailable("UNVERIFIED", "The latest Radar refresh failed; current activation is unverified.")
  const r = record(serverReadout)
  if (r?.status !== "FRESH") {
    const status = r?.status
    if (status === "STALE") return unavailable(status, "The server reported a stale decision.")
    if (status === "MISMATCH") return unavailable(status, "The server could not align the decision with the current sweep.")
    if (status === "UNVERIFIED") return unavailable(status, "The server could not verify a successful sweep with usable visibility.")
    return unavailable("UNAVAILABLE", "No validated producer decision is available.")
  }
  return assessActivationReadout({ snapshot, decision: r.decision, heartbeat, consistency, now })
}
