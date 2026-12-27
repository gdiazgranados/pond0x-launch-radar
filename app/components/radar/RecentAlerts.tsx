import { SectionTitle } from "./SectionTitle"
import { getLevelPalette, getSignalType, probabilityClass } from "../../lib/radar"
import { formatDate } from "../../lib/date"
import type { AlertItem } from "../../types/radar"

function getAlertProbability(level?: string | null) {
  if (level === "VERY HIGH") return "VERY HIGH"
  if (level === "HIGH") return "HIGH"
  if (level === "MEDIUM") return "MEDIUM"
  return "LOW"
}

function getAlertTimestamp(alert: AlertItem) {
  return alert.sentAt || alert.generatedAt || null
}

export function RecentAlerts({
  alerts,
}: {
  alerts: AlertItem[]
}) {
  return (
    <section className="mt-5 rounded-2xl border border-white/10 bg-[#05070a] p-5">
      <SectionTitle
        title="Archived legacy alerts (retired notifier)"
        subtitle="Historical records only, including known test messages. For current verified Telegram sends, see Evidence & Telegram."
        right={
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-400">
            {alerts.length} total
          </span>
        }
      />

      {alerts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-5 text-sm text-slate-500">
          No legacy alert records.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {alerts.slice(0, 6).map((alert, i) => {
            const alertPalette = getLevelPalette(alert.level)
            const alertSignalType = getSignalType(alert)
            const knownTest = /^test(?:_|-)/i.test(alert.id || "")
            const alertProbability = getAlertProbability(alert.level)
            const alertTimestamp = getAlertTimestamp(alert)

            const rawScore = Number(alert.rawScore ?? alert.score ?? 0)
            const hasExplicitScorePercent =
              alert.scorePercent !== undefined && alert.scorePercent !== null
            const scorePercent = Math.max(
              0,
              Math.min(
                100,
                Number(hasExplicitScorePercent ? alert.scorePercent : rawScore)
              )
            )

            const movementPct = Number(alert.movementPct ?? 0)
            const movementPercent = Number(
              alert.movementPercent ?? alert.movementPct ?? 0
            )

            return (
              <div
                key={`${alert.id || "alert"}-${alertTimestamp || "no-ts"}-${i}`}
                className="rounded-xl border border-white/10 bg-black/20 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${alertPalette.dot}`} />
                      <span className="min-w-0 text-sm font-medium text-white [overflow-wrap:anywhere]">
                        {knownTest ? "TEST — " : ""}{alert.summary || "Alert event"}
                      </span>
                    </div>
                    <div className="mt-2 text-xs text-slate-500">
                      {alertTimestamp ? formatDate(alertTimestamp) : "—"}
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${alertPalette.badge}`}
                  >
                    {alert.level || "LOW"}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-2 text-xs text-slate-400">
                  <div>
                    Signal: <span className="text-cyan-300">{alertSignalType}</span>
                  </div>

                  <div>
                    Historical heuristic:{" "}
                    <span
                      className={`rounded-full border px-2 py-0.5 ${probabilityClass(
                        alertProbability
                      )}`}
                    >
                      {alertProbability}
                    </span>
                  </div>

                  <div>
                    Intensity: <span className="text-white">{scorePercent}/100</span>
                    <span className="ml-2 text-xs text-slate-500">
                      historical activity points: {rawScore}
                    </span>
                  </div>

                  <div>
                    Movement: <span className="text-emerald-300">{movementPercent}%</span>
                    <span className="ml-2 text-xs text-slate-500">raw: {movementPct}%</span>
                  </div>
                </div>

                <div className="mt-4 text-sm text-slate-400">
                  {alert.insight || "No alert insight available."}
                </div>

                {!!alert.focusAreas?.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {alert.focusAreas.map((area, areaIndex) => (
                      <span
                        key={`${area}-${areaIndex}`}
                        className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-slate-300"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                ) : null}

                {!!alert.signals?.length ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {alert.signals.map((signal, signalIndex) => (
                      <span
                        key={`${signal}-${signalIndex}`}
                        className="rounded-full border border-cyan-500/20 bg-cyan-500/10 px-2.5 py-1 text-xs text-cyan-300"
                      >
                        {signal}
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
