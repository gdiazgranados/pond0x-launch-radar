"use client"

import { RadarNavigation } from "../components/radar/RadarNavigation"
import { BoostIntelligencePanel } from "../components/radar/BoostIntelligencePanel"
import { PortalActivityPanel } from "../components/radar/PortalActivityPanel"
import { MiningIntelligencePanel } from "../components/radar/MiningIntelligencePanel"
import { useRadarData } from "../hooks/useRadarData"

function snapshotTime(value?: string) {
  const date = value ? new Date(value) : null
  if (!date || !Number.isFinite(date.getTime())) return "Not available"
  const [day, time] = date.toISOString().split("T")
  return `${day} · ${time.slice(0, 8)} UTC`
}

export function StatisticsDashboard() {
  const { data, miningIntelligence, readFreshness, loading, error } = useRadarData()
  const hasData = Boolean(data || miningIntelligence)
  const stale = readFreshness?.status !== "COHERENT"
  const statusLabel = loading ? "Loading" : error ? "Read failed" : readFreshness?.status === "COHERENT" ? "Coherent" : readFreshness?.status === "STALE" ? "Stale" : readFreshness?.status === "INCONSISTENT" ? "Inconsistent" : "Coverage unverified"

  return (
    <main className="min-h-screen bg-[#020406] text-white">
      <div className="mx-auto w-full max-w-[1600px] space-y-4 px-4 py-6 sm:px-6 lg:px-8 2xl:px-10">
        <header className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#071019] to-[#04070b] p-4 sm:p-5">
          <RadarNavigation active="statistics" />
          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.45fr)]">
            <div className="min-w-0">
              <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ecosystem Statistics</h1>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
                Observational data on portal activity, mining, Boost payments and reward metadata. These independent statistics do not contribute to the launch score or confirm eligibility, claim availability or a release.
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-white/10 bg-black/20 p-4" aria-live="polite">
              <p className="text-xs text-slate-400">Radar data read</p>
              <p className={`mt-1 text-lg font-semibold ${!loading && !error && !stale ? "text-emerald-300" : "text-amber-200"}`}>{statusLabel}</p>
              <p className="mt-3 text-xs text-slate-400">Latest snapshot (UTC)</p>
              <p className="mt-1 text-sm text-slate-200 tabular-nums">{snapshotTime(data?.generatedAt)}</p>
            </div>
          </div>
          {!loading && (error || stale) && (
            <div role="status" className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-sm text-amber-200">
              {error
                ? hasData ? "The latest read failed. Showing previously loaded observations; current activity is not verified." : "Statistics could not be loaded. The page will retry automatically while visible."
                : "Read freshness or coverage is not verified. Treat the displayed observations as historical or incomplete, not a current condition."}
              {readFreshness?.issues?.length ? (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer">Read coverage details</summary>
                  <ul className="mt-2 list-disc space-y-1 pl-5">{readFreshness.issues.map((issue) => <li key={issue}>{issue}</li>)}</ul>
                </details>
              ) : null}
            </div>
          )}
        </header>
        {loading ? (
          <p role="status" className="rounded-2xl border border-white/10 p-5 text-sm text-slate-300">Loading the latest observed statistics…</p>
        ) : (
          <>
            <BoostIntelligencePanel report={data?.boostIntelligence} payments={data?.hashBoostIntelligence} />
            <PortalActivityPanel activity={data?.portalActivity} />
            {miningIntelligence ? <MiningIntelligencePanel mining={miningIntelligence} /> : (
              <section className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
                <h2 className="text-lg font-semibold">Observed wPOND Claim Activity</h2>
                <p className="mt-2 text-sm text-slate-400">No mining intelligence data available. Missing data is not zero activity.</p>
              </section>
            )}
            <section aria-labelledby="research-heading" className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
              <h2 id="research-heading" className="text-lg font-semibold">Research under validation</h2>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <article className="min-w-0 rounded-xl border border-white/10 p-4">
                  <h3 className="text-sm font-semibold text-slate-100">Passport &amp; badges</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">A public badge catalog is not a membership census. Holder-level totals, badge eligibility and coverage require a separately verified public data source. No private Passport sessions are collected.</p>
                </article>
                <article className="min-w-0 rounded-xl border border-white/10 p-4">
                  <h3 className="text-sm font-semibold text-slate-100">Swap-to-Boost relationship</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">No verified causal relationship or multiplier. A portal swap, a Boost payment and a credited mining reward are distinct observations and must not be treated as equivalent.</p>
                </article>
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  )
}
