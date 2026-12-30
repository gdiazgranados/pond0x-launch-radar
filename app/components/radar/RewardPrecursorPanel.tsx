import { formatDate } from "../../lib/date"
import { rewardPrecursorView } from "../../lib/reward-precursor-view"

export function RewardPrecursorPanel({raw,now}:{raw:unknown;now:number|null}) {
  const view = rewardPrecursorView(raw,now)
  const observed = view.coverage !== null
  const tone = view.state === "BATCH OBSERVED" ? "border-emerald-400/40 text-emerald-200" :
    view.state === "ACCOUNTS PREPARED" ? "border-amber-400/40 text-amber-200" : "border-white/10 text-slate-300"
  return <section aria-label="Reward Precursor Intelligence" className="mb-5 min-w-0 rounded-3xl border border-cyan-500/20 bg-[#080e13] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-xl font-semibold text-cyan-200">Reward Precursor Intelligence</h2>
        <p className="mt-1 text-sm text-slate-400">Observed wPOND distributor account preparation and transfer fingerprint · score-neutral</p>
      </div>
      <span className={`rounded-full border px-3 py-1 text-xs ${tone}`}>{view.state}</span>
    </div>
    {view.checkedAt && <p className="mt-2 text-xs text-slate-400">Last observation: {formatDate(view.checkedAt)}</p>}
    {observed && <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
      <div className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-xs text-slate-400">Unmatched preparations</p><p className="mt-1 text-xl font-semibold">{view.prepared??"—"}</p></div>
      <div className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-xs text-slate-400">Preparation-to-transfer matches</p><p className="mt-1 text-xl font-semibold">{view.matched??"—"}</p></div>
      <div className="rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-xs text-slate-400">Transfers in last sweep’s 10-minute window</p><p className="mt-1 text-xl font-semibold">{view.recentTransfers??"—"}</p></div>
    </div>}
    {view.evidence.length>0 && <div className="mt-3 space-y-2 text-xs text-slate-300">
      {view.evidence.map(e=><div key={e.signature} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-white/10 p-2">
        <span>{e.state==="PREPARED"?"Account prepared":"Transfer observed"} · {formatDate(new Date(e.timestamp*1000).toISOString())}{e.delaySeconds!==null?` · ${e.delaySeconds}s after preparation`:""}</span>
        <a className="text-cyan-300 underline" href={`https://solscan.io/tx/${e.signature}`} target="_blank" rel="noreferrer">Solscan</a>
      </div>)}
    </div>}
    <p className="mt-3 text-xs leading-relaxed text-slate-400">
      {view.coverage==="PARTIAL"?"Partial sample; positive observations are subsets. Missing counts do not mean zero. ":view.coverage==="BOUNDED_PROVIDER_SAMPLE"?"Bounded distributor history, not continuous or complete historical coverage. ":"Waiting for a fresh validated observation. "}
      Uses existing 24-hour collector pages and up to seven days of retained observations, with no historical backfill. Preparation is not proof of eligibility or payment. Confirmed transfers are not confirmed mining rewards, Pondwater, Spawn or a launch signal. No additional RPC calls or Telegram alerts.
    </p>
  </section>
}
