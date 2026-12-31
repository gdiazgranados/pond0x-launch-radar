import { formatDate } from "../../lib/date"
import { ecosystemActivationView } from "../../lib/ecosystem-activation-view"
import type { EcosystemRow } from "../../lib/ecosystem-activation-view"

const labels:Record<EcosystemRow["state"],string> = {
  NOT_OBSERVED:"NOT ESTABLISHED",
  DECLARED_SURFACE:"CODE / ROUTE REFERENCE",
  PUBLIC_SURFACE_OBSERVED:"PUBLIC PAGE",
  PUBLIC_RUNTIME_REPORTED:"PUBLIC REPORTS",
  ON_CHAIN_ISSUANCE_OBSERVED:"ISSUANCE OBSERVED",
  UNATTRIBUTED_TRANSFER_OBSERVED:"TRANSFER · UNATTRIBUTED"
}
function tone(state:EcosystemRow["state"]) {
  if (state==="ON_CHAIN_ISSUANCE_OBSERVED"||state==="UNATTRIBUTED_TRANSFER_OBSERVED") return "border-teal-500/30 text-teal-200"
  if (state==="PUBLIC_RUNTIME_REPORTED"||state==="PUBLIC_SURFACE_OBSERVED") return "border-cyan-500/25 text-cyan-200"
  return "border-white/10 text-slate-300"
}

export function EcosystemActivationPanel({raw,now}:{raw:unknown;now:number|null}) {
  const view=ecosystemActivationView(raw,now)
  return <section aria-label="Ecosystem Activation Intelligence" className="mb-5 min-w-0 rounded-3xl border border-cyan-500/20 bg-[#080e13] p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div><h2 className="text-xl font-semibold text-cyan-200">Ecosystem Activation Intelligence</h2>
        <p className="mt-1 text-sm text-slate-400">Frontend, public runtime and on-chain evidence · observation only · score-neutral</p>
      </div>
      <span className="rounded-full border border-white/10 px-3 py-1 text-xs text-slate-300">{view.state}</span>
    </div>
    {view.checkedAt&&<p className="mt-2 text-xs text-slate-400">Last observation: {formatDate(view.checkedAt)}</p>}
    {view.rows.length>0&&<div className="mt-3 space-y-2">
      {view.rows.map(row=><details key={row.id} className="rounded-xl border border-white/10 bg-black/20 p-3">
        <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 text-sm font-semibold text-slate-100">
          <span>{row.label}</span>
          <span className={"rounded-full border px-2 py-1 text-[10px] "+tone(row.state)}>{labels[row.state]}</span>
        </summary>
        <p className="mt-2 break-words text-xs leading-relaxed text-slate-300">{row.detail}</p>
        {row.surfaces.map(s=><div key={s.route} className="mt-2 break-words text-xs text-slate-400"><span className="font-mono">{s.route}</span> · {s.status??"not probed"} · {formatDate(s.observedAt)}{s.firstSeenAt? " · first seen "+formatDate(s.firstSeenAt):""}</div>)}
        {row.evidence&&<div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Evidence: {formatDate(row.evidence.observedAt)}</span>
          {row.evidence.signature&&<a className="text-cyan-300 underline" href={"https://solscan.io/tx/"+row.evidence.signature} target="_blank" rel="noreferrer">Solscan</a>}
        </div>}
        <p className="mt-2 text-xs text-slate-400">Next proof required: {row.next}</p>
      </details>)}
    </div>}
    <p className="mt-3 text-xs leading-relaxed text-slate-400">
      {"A route, API response, reported counter or unclassified transfer is not proof of an activated product or a rewards distribution. No product-specific distribution is established by this module. Missing evidence does not mean the feature is absent. No additional RPC calls or alerts."}
    </p>
  </section>
}
