import { IndicatorHelp } from "./IndicatorHelp"
import type { ReactNode } from "react"

export function SectionTitle({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
}) {
  return (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2 border-b border-white/10 pb-3">
      <div className="min-w-0">
        <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-300">
          {title} <IndicatorHelp label={title} />
        </h2>

        {subtitle ? <div className="mt-1 text-sm text-slate-400">{subtitle}</div> : null}
      </div>

      {right ? <div className="max-w-full [overflow-wrap:anywhere]">{right}</div> : null}
    </div>
  )
}