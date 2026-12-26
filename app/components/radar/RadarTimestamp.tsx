import { radarDateParts, RADAR_TIME_LABEL } from "../../lib/date"

/** Keep clock digits together and retain the canonical UTC timestamp. */
export function RadarTimestamp({ value, stacked = false }: { value?: string | null; stacked?: boolean }) {
  const parts = radarDateParts(value)
  if (!parts) return <span>—</span>
  return (
    <time
      dateTime={parts.iso}
      title={parts.iso + " (UTC)"}
      className={stacked ? "flex w-full flex-col items-start gap-1 text-base leading-tight tabular-nums sm:text-xl" : "inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 tabular-nums"}
    >
      <span className="whitespace-nowrap">{parts.date}</span>
      <span className="whitespace-nowrap">{parts.time}</span>
      <span className={stacked ? "text-xs font-normal tracking-normal text-slate-400" : "whitespace-nowrap text-slate-400"}>{RADAR_TIME_LABEL}</span>
    </time>
  )
}
