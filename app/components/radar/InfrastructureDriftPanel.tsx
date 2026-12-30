import { RewardsIntelligencePanel, type RewardsIntelligence } from "./RewardsIntelligencePanel"
import { formatDate } from "../../lib/date"
import { MiningSessionLifecyclePanel, type MiningSessionLifecycle } from "./MiningSessionLifecyclePanel"
import { NetworkIntelligencePanel, type NetworkIntelligence } from "./NetworkIntelligencePanel"
import { MinerVersionPanel, type MinerVersionMonitor } from "./MinerVersionPanel"

type MiningHistoryPoint = { checkedAt: string; observedAt: string | null; state: "OBSERVED" | "TRUNCATED" | "UNAVAILABLE"; validFrames: number | null; runningWithReward: number | null; joiningWithReward: number | null; claiming: number | null; overflow: number | null }
type PeerTrafficPoint = { at: string; flatMessages: number; withSignatureField: number; reportedPeersMin: number; reportedPeersMax: number }
const peerRange = (p: PeerTrafficPoint) => p.reportedPeersMin === p.reportedPeersMax ? p.reportedPeersMin.toLocaleString() : `${p.reportedPeersMin.toLocaleString()}–${p.reportedPeersMax.toLocaleString()}`

type BlockengineObservation = { observedAt: string; sample: {frames:number;nonEmptyFrames:number;maxPoolSize:number;orderRows:number;candidateCount:number;rowShapes?:{nativeWarped:number;nativeEth:number;nativeOther:number;unrecognized:number}}; matched:number; matches:{status:string;source:string;destination:string;state?:string;destinationReference?:boolean;token?:string}[] }
const dlAssetLabel:Record<string,string>={PNDC:"PNDC",PORK:"PORK",WARP_WPOND:"Warp wPOND (Ethereum)",WPOND:"wPOND (Solana)",WORMHOLE_PNDC:"Wormhole PNDC (Solana)",other:"Other / unknown"};
type BlockengineCapture = {state:string;checkedAt:string;latest:BlockengineObservation|null;firstNonEmpty:BlockengineObservation|null;lastNonEmpty:BlockengineObservation|null;firstDlnMatch:BlockengineObservation|null;lastDlnMatch:BlockengineObservation|null}
export type InfrastructureReport = {
  runtimeConvergence?: {scoreImpact: number; state: string; claimingFrames: number|null; runningClaimGroups: number|null; maxPoolSize: number|null; skewSeconds: number|null; orderMatchState: string; settlementState: string; distributionState: string; trackedTransfers5m: number|null; interpretation: string}
  blockengineCapture?: BlockengineCapture
  rewardsIntelligence?: RewardsIntelligence | null
  minerVersionMonitor?: MinerVersionMonitor
  checkedAt: string
  status: string
  baselineAt: string | null
  scope: string
  routes: { route: string; documentStatus: number | null; complete: boolean; walletGate: boolean; version: string | null; apiEndpoints: string[]; socketOrigins: string[] }[]
  chainContext?: { status: string; checkedAt: string | null; activityState: string; rewardTransfersInAlertWindow: number | null; relationship: string }
  changes: { route: string; api: {added: string[]; removed: string[]}; sockets: {added: string[]; removed: string[]} }[]
  peerTrafficHistory?: PeerTrafficPoint[]
  publicMiningProgressHistory?: MiningHistoryPoint[]
  networkIntelligence?: NetworkIntelligence
  miningSessionLifecycle?: MiningSessionLifecycle
  miningCoverage: { state: string; consecutiveSilentSweeps: number; reasons: string[]; observatory?: { visibility?: string | null; flatPeerTraffic?: PeerTrafficPoint | null } | null }
  alertCandidates: {type: string; severity: string; route?: string}[]
}

export function InfrastructureDriftPanel({ report, now }: { report: InfrastructureReport | null; now: number | null }) {
  const stale = report && now !== null && (now - Date.parse(report.checkedAt) > 90 * 60 * 1000 || Date.parse(report.checkedAt) - now > 120000)
  const verified = ["LIVE_CONFIRMED","PUBLIC_PROGRESS_OBSERVED"].includes(report?.miningCoverage.state??"") && !stale
  const peer = report?.miningCoverage.observatory?.flatPeerTraffic
  const peerHistory = report?.peerTrafficHistory ?? []
  const progressHistory = report?.publicMiningProgressHistory ?? []
  const recentProgress = progressHistory.filter(p=>now!==null&&Date.parse(p.checkedAt)>=now-24*60*60*1000&&Date.parse(p.checkedAt)<=now)
  const capture=report?.blockengineCapture
  const probeFresh=!!capture?.latest&&now!==null&&now-Date.parse(capture.latest.observedAt)>=-120000&&now-Date.parse(capture.latest.observedAt)<2*60*60*1000
  const hasPoolFrame=probeFresh&&(capture?.latest?.sample.frames??0)>0
  return <section className="mb-5 rounded-3xl border border-white/10 bg-[#071019] p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold text-white">Infrastructure Drift Monitor</h2>
      <span className={verified ? "text-emerald-300 text-sm" : "text-amber-300 text-sm"}>{!report ? "AWAITING FIRST SWEEP" : stale ? "STALE COVERAGE" : report.status}</span>
    </div>
    {!report ? <p className="mt-2 text-sm text-slate-400">No infrastructure sweep has been published yet; mining visibility is unverified.</p> : <>
      <p className="mt-2 text-xs text-slate-400">{report.scope} Checked {formatDate(report.checkedAt)}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">PUBLIC ROUTES</p><p className="mt-1 text-2xl">{report.routes.filter(r => r.complete).length}/{report.routes.length}</p></div>
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">MINING COVERAGE</p><p className="mt-1 text-sm font-semibold">{report.miningCoverage.state}</p></div>
        <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">CONSECUTIVE SILENT SWEEPS</p><p className="mt-1 text-2xl">{report.miningCoverage.consecutiveSilentSweeps}</p></div>
      </div>
      <MinerVersionPanel report={report.minerVersionMonitor} observedVersion={report.routes.find(r=>r.route==="/mining")?.version} now={now}/>
      <div className="mt-4 rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">PONDSTREAM REPORTED PEERS (NOT MINERS)</p>
        <p className="mt-1 text-2xl text-cyan-300">{peer ? peerRange(peer) : "—"}</p>
        {peer && <p className="mt-1 text-xs text-slate-400">{peer.flatMessages} flat messages · {peer.withSignatureField} with a signature field · {formatDate(peer.at)}{stale ? " · STALE" : ""}</p>}
        <p className="mt-2 text-xs text-slate-400">Upstream counter with unverified meaning; not a measure of active miners or hashrate.</p>
        {peerHistory.length > 0 && <details className="mt-3"><summary className="cursor-pointer text-sm text-cyan-300">{peerHistory.length} recent peer observations</summary>
          <div className="mt-2 space-y-1">{[...peerHistory].reverse().slice(0,12).map(p => <div key={p.at} className="flex justify-between gap-3 text-xs"><span>{formatDate(p.at)}</span><span>{peerRange(p)}</span></div>)}</div>
        </details>}
      </div>
      <div className="mt-4 min-w-0 rounded-xl border border-white/10 p-3">
        <h3 className="text-sm font-semibold text-white">Public mining sample history</h3>
        <p className="mt-2 text-sm text-slate-300">{progressHistory.length ? `${recentProgress.filter(p=>p.state==="OBSERVED").length} observed · ${recentProgress.filter(p=>p.state==="TRUNCATED").length} truncated · ${recentProgress.filter(p=>p.state==="UNAVAILABLE").length} unavailable samples in the last 24h` : "Awaiting first archived sweep"}</p>
        <p className="mt-1 text-xs text-slate-400">Up to 168 hourly sweep observations over seven days; gaps are not backfilled. Counts represent frames in a bounded sample, not unique miners, cumulative rewards, or payouts.</p>
        {progressHistory.length > 0 && <details className="mt-3">
          <summary className="cursor-pointer text-sm text-cyan-300">View recent sample history ({progressHistory.length})</summary>
          <div role="region" aria-label="Mining sample history" tabIndex={0} className="mt-2 overflow-x-auto"><table className="w-full text-left text-xs">
            <thead className="text-slate-400"><tr>{["Sweep time","Coverage","Valid frames","Running + reward","Joining + reward","Claiming"].map(h=><th key={h} className="whitespace-nowrap px-2 py-2">{h}</th>)}</tr></thead>
            <tbody>{progressHistory.slice().reverse().map(p=><tr key={p.checkedAt} className="border-t border-white/10"><td className="whitespace-nowrap px-2 py-2">{formatDate(p.checkedAt)}</td><td className="px-2">{p.state}</td>{[p.validFrames,p.runningWithReward,p.joiningWithReward,p.claiming].map((v,i)=><td key={i} className="px-2">{v??"—"}</td>)}</tr>)}</tbody>
          </table></div>
        </details>}
      </div>
      <RewardsIntelligencePanel data={report.rewardsIntelligence} checkedAt={report.checkedAt} now={now}/>
      {capture && <div className="mt-4 min-w-0 rounded-xl border border-white/10 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-semibold">Blockengine · DLN evidence</h3><span className="text-xs text-amber-300">{probeFresh?capture.state.replaceAll("_"," "):"NO FRESH SAMPLE"}</span></div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="min-w-0 rounded-lg border border-white/10 p-2"><p className="text-xs text-slate-400">Max pool size in sample</p><p className="text-xl">{hasPoolFrame?capture.latest?.sample.maxPoolSize:"—"}</p></div>
          <div className="min-w-0 rounded-lg border border-white/10 p-2"><p className="text-xs text-slate-400">Order-shaped rows</p><p className="text-xl">{hasPoolFrame?capture.latest?.sample.orderRows:"—"}</p></div>
          <div className="min-w-0 rounded-lg border border-white/10 p-2"><p className="text-xs text-slate-400">DLN API matches</p><p className="text-xl text-cyan-300">{hasPoolFrame?capture.latest?.matched:"—"}</p></div>
        </div>
        <p className="mt-2 text-xs text-slate-400">First nonempty observation: {capture.firstNonEmpty?formatDate(capture.firstNonEmpty.observedAt):"Not yet observed"}</p>
        <p className="mt-1 text-xs text-slate-400">Last nonempty observation: {capture.lastNonEmpty?formatDate(capture.lastNonEmpty.observedAt)+" · max "+capture.lastNonEmpty.sample.maxPoolSize+" rows":"Not yet observed"}</p>
        {capture.lastNonEmpty?.sample.rowShapes&&<p className="mt-1 text-xs text-slate-400">Last nonempty sample rows · native warped label: {capture.lastNonEmpty.sample.rowShapes.nativeWarped} · native eth label: {capture.lastNonEmpty.sample.rowShapes.nativeEth} · other native: {capture.lastNonEmpty.sample.rowShapes.nativeOther} · unrecognized: {capture.lastNonEmpty.sample.rowShapes.unrecognized}. Labels only, not attributed assets or miners.</p>}
        <p className="mt-1 text-xs text-slate-400">Last DLN match: {capture.lastDlnMatch?formatDate(capture.lastDlnMatch.observedAt)+" · "+capture.lastDlnMatch.matched+" API match(es)":"Not yet observed"}</p>
        {capture.lastDlnMatch?.matches.filter(m=>m.status==="matched").map((m,i)=><p key={i} className="mt-1 text-xs text-cyan-300">DLN API · {m.source==="1"?"Ethereum":"Solana"} → {m.destination==="1"?"Ethereum":"Solana"} · requested asset: {dlAssetLabel[m.token??"other"]??"Unknown"} · {m.state??"unknown state"} · destination reference {m.destinationReference?"present":"not established"}</p>)}
        <p className="mt-2 text-xs text-slate-400">Hourly bounded samples, not continuous monitoring. Empty or unavailable does not establish absence of mining or rewards. API matches do not prove on-chain finality or a mining payout.</p>
      </div>}
      {report.runtimeConvergence && <div className="mt-4 rounded-xl border border-white/10 p-3">
        <h3 className="text-sm font-semibold">Runtime Convergence Intelligence</h3>
        <p className="mt-1 text-xs text-cyan-200">{stale ? "STALE SAMPLE" : report.runtimeConvergence.state.replaceAll("_"," ")} · SCORE NEUTRAL</p>
        {!stale && <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-4">
          <p>Claim frames: {report.runtimeConvergence.claimingFrames ?? "—"}</p>
          <p>Running/claim groups: {report.runtimeConvergence.runningClaimGroups ?? "—"}</p>
          <p>Max pool rows: {report.runtimeConvergence.maxPoolSize ?? "—"}</p>
          <p>Sample skew: {report.runtimeConvergence.skewSeconds == null ? "—" : report.runtimeConvergence.skewSeconds+"s"}</p>
          <p className="col-span-2">Order: {report.runtimeConvergence.orderMatchState.replaceAll("_"," ")}</p>
          <p className="col-span-2">Settlement: {report.runtimeConvergence.settlementState.replaceAll("_"," ")}</p>
          <p className="col-span-2">Tracked distributor transfers (5m): {report.runtimeConvergence.trackedTransfers5m ?? "—"}</p>
        </div>}
        <p className="mt-2 text-xs text-slate-400">{report.runtimeConvergence.interpretation}</p>
      </div>}
      <MiningSessionLifecyclePanel report={report.miningSessionLifecycle} stale={!!stale}/>
      {report.networkIntelligence && <NetworkIntelligencePanel data={report.networkIntelligence} stale={!!stale}/> }
      {report.chainContext && <p className="mt-3 text-xs text-slate-400">On-chain context: {report.chainContext.status} · {report.chainContext.activityState}. {report.chainContext.relationship}</p>}
      {report.miningCoverage.reasons.map(reason => <p key={reason} className="mt-2 text-sm text-amber-300">{reason}</p>)}
      <div role="region" aria-label="Infrastructure route comparison" tabIndex={0} className="mt-4 overflow-x-auto"><table className="w-full text-left text-xs">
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
