import type { InfrastructureReport } from "./InfrastructureDriftPanel"
import { RadarTimestamp } from "./RadarTimestamp"
import { rewardPoolDependency } from "../../lib/statistics-evidence"

export function RewardPoolDependencyPanel({ report, staleRead }: { report?: InfrastructureReport | null; staleRead: boolean }) {
  const result = rewardPoolDependency(report, Date.now(), staleRead)
  const labels = { OBSERVED: "Dependency observed", NOT_OBSERVED: "Not observed in complete route sample", INCOMPLETE: "Incomplete route sample", UNAVAILABLE_OR_STALE: "Unavailable or stale" }
  return <section aria-labelledby="rewardpool-heading" className="min-w-0 rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="rewardpool-heading" className="text-lg font-semibold text-slate-100">Reward Pool dependency</h2>
      <span className={result.status === "OBSERVED" ? "text-sm text-cyan-200" : "text-sm text-amber-200"}>{labels[result.status]}</span>
    </div>
    <p className="mt-3 text-sm text-slate-300 break-all">{result.route} → /api/solana/rewardpool</p>
    <p className="mt-2 text-xs text-slate-400">Route sample: {result.complete ? "Complete" : "Incomplete / unknown"} · Checked <RadarTimestamp value={result.checkedAt} /></p>
    <p className="mt-2 text-xs leading-relaxed text-slate-400">Existing unauthenticated infrastructure capture only. Dependency presence is not evidence of an HTTP success response, funding, eligibility, rewards, payout or launch. No change to the launch score or alerts.</p>
  </section>
}
