import { RadarTimestamp } from "./RadarTimestamp"
import type { PortalActivity } from "../../types/radar"

const numberFormat = new Intl.NumberFormat("en-US")
const uiLabels: Record<PortalActivity["uiState"], string> = {
  LOADED: "Loaded", LOADING: "Loading", PRESENT: "Present", NOT_OBSERVED: "Not observed",
}
const apiLabels: Record<PortalActivity["apiState"], string> = {
  OBSERVED: "Observed", HTTP_ERROR: "HTTP error", INCOMPLETE: "Incomplete capture", NOT_OBSERVED: "Not observed",
}

export function PortalActivityPanel({ activity }: { activity?: PortalActivity | null }) {
  return (
    <section className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5" aria-label="Portal Activity Intelligence">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Portal Activity Intelligence</h2>
          <p className="mt-1 text-xs text-slate-400">Public feed telemetry · independent of launch readiness</p>
        </div>
        <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200">SCORE NEUTRAL</span>
      </div>
      {!activity ? (
        <p className="mt-4 text-sm text-slate-400">Awaiting a captured activity feed in the next sweep.</p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
            {[
              ["Portal UI", uiLabels[activity.uiState]],
              ["Activity API", apiLabels[activity.apiState]],
              ["Visible feed rows", activity.uiState === "LOADED" ? numberFormat.format(activity.visibleRows) : "—"],
              ["Captured API items", activity.capturedItemCount == null ? "—" : numberFormat.format(activity.capturedItemCount)],
              ["Declared window cap", activity.maxItems == null ? "—" : numberFormat.format(activity.maxItems)],
              ["Rewards feed items", activity.categories.find(c => c.kind === "rewards")?.available !== true || activity.rewardsFeedItemCount == null ? "—" : numberFormat.format(activity.rewardsFeedItemCount)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 rounded-xl border border-white/10 bg-white/[0.025] p-3">
                <p className="text-xs text-slate-400">{label}</p>
                <p className="mt-1 break-words text-sm font-medium text-slate-100">{value}</p>
              </div>
            ))}
          </div>
          {activity.telemetryHealth && <p className="mt-3 text-xs text-amber-200">Telemetry coverage: {activity.telemetryHealth.state.replaceAll("_"," ")} · {activity.telemetryHealth.consecutiveSweeps} consecutive sweep(s). {activity.telemetryHealth.comparableCounts ? "Comparable rolling window" : "Count deltas unavailable"}. Unavailable does not mean zero.</p>}
          {activity.activityOnly && <p className="mt-3 text-xs text-cyan-200">Activity only · no scoring activation evidence in this sweep.</p>}
          {activity.asOf && <p className="mt-4 text-xs text-slate-400">Feed as of <RadarTimestamp value={activity.asOf} />{activity.retentionHours != null ? ` · ${activity.retentionHours}h rolling window` : ""}{activity.partial === true ? " · Partial" : activity.partial === false ? " · Complete reported window" : " · Coverage unknown"}</p>}
          {activity.categories.length > 0 && (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {activity.categories.map(category => {
                const delta = activity.partial === false && activity.telemetryHealth?.comparableCounts === true ? activity.categoryDeltas.find(item => item.kind === category.kind)?.delta : undefined
                return (
                  <div key={category.kind} className="rounded-xl border border-white/10 p-3">
                    <p className="text-xs font-medium text-slate-300">{category.label || category.kind}</p>
                    <p className="mt-1 text-xl tabular-nums text-slate-100">{category.available === true && category.reportedCount != null ? numberFormat.format(category.reportedCount) : "—"}</p>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-slate-400">
                      {category.available === false ? "Unavailable" : category.available === true ? "Listed" : "Availability unknown"}
                      {category.available === true && delta != null && delta !== 0 && <span className="text-cyan-200">{delta > 0 ? "+" : ""}{delta} vs capture</span>}
                      {activity.newlyObservedCategories.includes(category.kind) && <span className="text-amber-300">New category · review</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {activity.categories.length === 0 && <p className="mt-3 text-xs text-slate-400">No category counts captured; not evidence of zero activity.</p>}
          <p className="mt-3 text-xs leading-relaxed text-slate-400">Reported rolling-window counts and listed categories are not unique users, confirmed settlements, or proof of feature activation. Newly observed categories are reviewed without automatic score changes.</p>
        </>
      )}
    </section>
  )
}
