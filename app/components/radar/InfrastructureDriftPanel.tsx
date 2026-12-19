import { NetworkIntelligencePanel, type NetworkIntelligence } from "./NetworkIntelligencePanel"

type PeerTrafficPoint = { at: string; flatMessages: number; withSignatureField: number; reportedPeersMin: number; reportedPeersMax: number }
const peerRange = (p: PeerTrafficPoint) => p.reportedPeersMin === p.reportedPeersMax ? p.reportedPeersMin.toLocaleString() : `${p.reportedPeersMin.toLocaleString()}–${p.reportedPeersMax.toLocaleString()}`

export type InfrastructureReport = {
  checkedAt: string
  status: string
  baselineAt: string | null
  scope: string
  routes: { route: string; documentStatus: number | null; complete: boolean; walletGate: boolean; version: string | null; apiEndpoints: string[]; socketOrigins: string[] }[]
  chainContext?: { status: string; checkedAt: string | null; activityState: string; rewardTransfersInAlertWindow: number | null; relationship: string }
  changes: { route: string; api: {added: string[]; removed: string[]}; sockets: {added: string[]; removed: string[]} }[]
  peerTrafficHistory?: PeerTrafficPoint[]
  networkIntelligence?: NetworkIntelligence
  miningCoverage: { state: string; consecutiveSilentSweeps: number; reasons: string[]; observatory?: { visibility?: string | null; flatPeerTraffic?: PeerTrafficPoint | null } | null }
  alertCandidates: {type: string; severity: string; route?: string}[]
}

export function InfrastructureDriftPanel({ report, now }: { report: InfrastructureReport | null; now: number | null }) {
  const stale = report && now !== null && now - Date.parse(report.checkedAt) > 2 * 60 * 60 * 1000
  const verified = ["LIVE_CONFIRMED","PUBLIC_PROGRESS_OBSERVED"].includes(report?.miningCoverage.state??"") && !stale
  const peer = report?.miningCoverage.observatory?.flatPeerTraffic
  const peerHistory = report?.peerTrafficHistory ?? []
  return <section className="mb-5 rounded-3xl border border-white/10 bg-[#071019] p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-white">Infrastructure Drift Monitor</h2>
      <span className={verified ? "text-emerald-300 text-sm" : "text-amber-300 text-sm"}>{!report ? "AWAITING FIRST SWEEP" : stale ? "STALE COVERAGE" : report.status}</span>
    </div>
    {!report ? <p className="mt-2 text-sm text-slate-400">No infrastructure sweep has been published yet; mining visibility is unverified.</p> : <>
      <p className="mt-2 text-xs text-slate-400">{report.scope} Checked {new Date(report.checkedAt).toLocaleString()}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">PUBLIC ROUTES</p><p className="mt-1 text-2xl">{report.routes.filter(r => r.complete).length}/{report.routes.length}</p></div>
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">MINING COVERAGE</p><p className="mt-1 text-sm font-semibold">{report.miningCoverage.state}</p></div>
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">CONSECUTIVE SILENT SWEEPS</p><p className="mt-1 text-2xl">{report.miningCoverage.consecutiveSilentSweeps}</p></div>
      </div>
      <div className="mt-4 rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">PONDSTREAM REPORTED PEERS (NOT MINERS)</p>
        <p className="mt-1 text-2xl text-cyan-300">{peer ? peerRange(peer) : "—"}</p>
        {peer && <p className="mt-1 text-xs text-slate-400">{peer.flatMessages} flat messages · {peer.withSignatureField} with a signature field · {new Date(peer.at).toLocaleString()}{stale ? " · STALE" : ""}</p>}
        <p className="mt-2 text-xs text-slate-400">Upstream counter with unverified meaning; not a measure of active miners or hashrate.</p>
        {peerHistory.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-sm text-cyan-300">{peerHistory.length} recent peer observations</summary>
          <div className="mt-2 space-y-1">{[...peerHistory].reverse().slice(0,12).map(p => <div key={p.at} className="flex justify-between gap-3 text-xs"><span>{new Date(p.at).toLocaleString()}</span><span>{peerRange(p)}</span></div>)}</div>
        </details>}
      </div>
      {report.networkIntelligence && <NetworkIntelligencePanel data={report.networkIntelligence} stale={!!stale}/> }
      {report.chainContext && <p className="mt-3 text-xs text-slate-400">On-chain context: {report.chainContext.status} · {report.chainContext.activityState}. {report.chainContext.relationship}</p>}
      {report.miningCoverage.reasons.map(reason => <p key={reason} className="mt-2 text-sm text-amber-300">{reason}</p>)}
      <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-xs">
        <thead className="text-slate-400"><tr><th className="py-2">Route</th><th>Status</th><th>API endpoints</th><th>Socket origins</th><th>Observed version</th></tr></thead>
        <tbody>{report.routes.map(route => <tr key={route.route} className="border-t border-white/10"><td className="py-2">{route.route}</td><td>{route.documentStatus ?? "Unknown"}{route.walletGate ? " · wallet gated" : ""}</td><td>{route.apiEndpoints.length}</td><td>{route.socketOrigins.length}</td><td>{route.version || "—"}</td></tr>)}</tbody>
      </table></div>
      {report.changes.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm text-cyan-300">{report.changes.length} route changes since previous comparable sweep</summary>
        {report.changes.map(change => <div key={change.route} className="mt-2 break-all text-xs text-slate-300"><strong>{change.route}</strong>{[...change.api.added, ...change.sockets.added].map(item => <p key={"+"+item}>+ {item}</p>)}{[...change.api.removed, ...change.sockets.removed].map(item => <p key={"-"+item}>− {item}</p>)}</div>)}
      </details>}
      {report.alertCandidates.length > 0 && <p className="mt-3 text-xs text-amber-300">{report.alertCandidates.length} monitoring alert candidates (observation only; not Telegram delivery confirmation).</p>}
    </>}
  </section>
}
