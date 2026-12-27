import { SectionTitle } from "./SectionTitle"
import { buildLinePoints } from "../../lib/radar"

export function TrendGraph({
  values,
}: {
  values: number[]
}) {
  const safeValues = values
    .map((value) => Number(value ?? 0))
    .filter((value) => Number.isFinite(value))

  const width = 600
  const height = 120
  const maxValue = Math.max(...safeValues, 1)
  const points = buildLinePoints(safeValues, width, height, maxValue)

  return (
    <section className="mt-5 rounded-2xl border border-white/10 bg-[#05070a] p-5">
      <SectionTitle title="Trend Graph" subtitle="Movement score evolution" />

      {safeValues.length > 0 ? (
        <div className="overflow-x-auto">
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full"
            role="img"
            aria-label="Trend graph of movement score evolution"
          >
            <polyline fill="none" stroke="#22d3ee" strokeWidth="2" vectorEffect="non-scaling-stroke" points={points} />
          </svg>
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-5 text-sm text-slate-500">
          No chart data available yet.
        </div>
      )}
    </section>
  )
}