import { formatDate } from "../../lib/date"
type WorkerProfile = {t:number;v:number;i:number;m:number;p:number;l:number;difficulty:number}
const profileText = (p:WorkerProfile|null|undefined) => p ? ["t="+p.t,"v="+p.v,"i="+p.i,"m="+p.m,"p="+p.p,"l="+p.l,"difficulty="+p.difficulty].join(" · ") : "Not observed"
type Bundle = {path:string;sha256:string;bytes:number;kind:"miner"|"session-provider";labels:string[];markers:string[];workerProfile?:WorkerProfile|null}
type Revision = {version:string;revision:string;firstObservedAt:string;lastObservedAt:string;bundles:Bundle[];markers:string[]}
type Change = {detectedAt:string;reason:string;fromVersion:string;toVersion:string;addedBundles:number;removedBundles:number;addedMarkers:string[];removedMarkers:string[];workerProfileChanged?:boolean;previousWorkerProfile?:WorkerProfile|null;currentWorkerProfile?:WorkerProfile|null}
export type MinerVersionMonitor = {
  schemaVersion:1;checkedAt:string;state:string;observedVersion:string|null;
  scriptsSeen:number;scriptsRead:number;skipped:number;history:Revision[];lastChange:Change|null;scope:string
}
const markerLabels:Record<string,string> = {
  peersx:"Peersx",blockengine:"Blockengine",valid_progress:"Valid progress",peerjoin:"Peer join",
  peer_hash_validation:"Hash validation",http_mining:"HTTP mining",session_endpoint:"Session endpoint",
  session_progress:"Session progress",worker_reference:"Worker reference",argon2_literal:"Argon2 literal",
  sid:"SID",sig:"SIG",claim:"Claim",claiming:"Claiming",running:"Running",queued:"Queued",expired:"Expired",
  public_beta_label:"Public-beta label",warped_label:"Warped label",eth_label:"ETH label",
  dln_order_shape:"DLN order shape",legacy_3_1_log:"Legacy 3.1 log",worker_restart:"Worker restart",rig_health:"Rig Health"
}
const label = (marker:string) => markerLabels[marker] ?? marker
const time = (value:string) => formatDate(value)
export function MinerVersionPanel({report,observedVersion,now}:{report?:MinerVersionMonitor|null;observedVersion?:string|null;now:number|null}) {
  const history=report?.history??[]
  const latest=history.at(-1)
  const age=now===null?NaN:now-Date.parse(report?.checkedAt??"")
  const fresh=Number.isFinite(age)&&age>=-120000&&age<=2*60*60*1000
  const state=!report?"AWAITING FIRST SWEEP":!fresh?"NO FRESH SAMPLE":report.state.replaceAll("_"," ")
  const current=report?.observedVersion??(!report?observedVersion:null)
  const good=fresh&&report?.state!=="INCOMPLETE"&&!!latest
  const change=report?.lastChange
  return <div className="mt-4 min-w-0 rounded-xl border border-cyan-400/20 bg-slate-950/30 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold text-white">xMiner Version Monitor</h3>
      <span className={good?"text-xs text-emerald-300":"text-xs text-amber-300"}>{state}</span>
    </div>
    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="min-w-0 rounded-lg border border-white/10 p-3">
        <p className="text-xs text-slate-400">Page version</p>
        <p className="mt-1 text-xl font-semibold text-cyan-300">{current??"—"}</p>
        {report&&<p className="mt-1 text-xs text-slate-400">{time(report.checkedAt)}{!fresh?" · stale":""}</p>}
      </div>
      <div className="min-w-0 rounded-lg border border-white/10 p-3">
        <p className="text-xs text-slate-400">Last compared revision</p>
        <p className="mt-1 break-all font-mono text-lg">{latest?latest.revision.slice(0,12):"—"}</p>
        <p className="mt-1 text-xs text-slate-400">{latest?latest.version+" · "+latest.bundles.length+" bundle(s)":"Fingerprint baseline pending"}</p>
      </div>
      <div className="min-w-0 rounded-lg border border-white/10 p-3">
        <p className="text-xs text-slate-400">Revision history</p>
        <p className="mt-1 text-xl font-semibold">{history.length}</p>
        <p className="mt-1 text-xs text-slate-400">Last 64 observed revisions</p>
      </div>
    </div>
    {report&&<p className="mt-2 text-xs text-slate-400">Eligible scripts read: {report.scriptsRead}/{report.scriptsSeen} · skipped: {report.skipped}{report.state==="INCOMPLETE"?" · last complete baseline retained":""}</p>}
    {change&&<div className="mt-3 rounded-lg border border-amber-400/20 p-3 text-sm">
      <div className="flex flex-wrap justify-between gap-2"><strong className="text-amber-300">Last {change.reason==="VERSION_CHANGED"?"version":"bundle"} change</strong><span className="text-xs text-slate-400">{time(change.detectedAt)}</span></div>
      <p className="mt-1">{change.fromVersion} → {change.toVersion} · +{change.addedBundles} / −{change.removedBundles} bundle fingerprints</p>
      <p className="mt-1 text-xs text-slate-400">Marker differences: {change.addedMarkers.length===0&&change.removedMarkers.length===0?"none":""}</p>
      {change.addedMarkers.length>0&&<p className="mt-1 break-words text-xs text-emerald-300">Added: {change.addedMarkers.map(label).join(", ")}</p>}
      {change.removedMarkers.length>0&&<p className="mt-1 break-words text-xs text-amber-300">No longer observed: {change.removedMarkers.map(label).join(", ")}</p>}
      {change.workerProfileChanged&&<p className="mt-1 break-words text-xs text-amber-300">Static worker parameters: {profileText(change.previousWorkerProfile)} → {profileText(change.currentWorkerProfile)}</p>}
    </div>}
    {latest&&<>
      <div className="mt-3 flex flex-wrap gap-2" aria-label="Markers in last complete revision">
        {latest.markers.map(marker=><span key={marker} className="rounded-md border border-white/10 px-2 py-1 text-xs text-slate-300">{label(marker)}</span>)}
      </div>
      {latest.bundles.filter(b=>b.workerProfile).map(b=><p key={b.path} className="mt-2 break-words text-xs text-slate-400">Static worker parameters: {profileText(b.workerProfile)}</p>)}
      <details className="mt-3">
        <summary className="cursor-pointer text-sm text-cyan-300">Bundle fingerprints and revision history</summary>
        <div className="mt-2 space-y-2">
          {[...history].reverse().map((item,i)=><details key={item.revision+":"+item.firstObservedAt+":"+i} className="rounded-lg border border-white/10 p-2">
            <summary className="cursor-pointer break-words text-xs">{item.version} · {item.revision.slice(0,12)} · {time(item.firstObservedAt)}</summary>
            <p className="mt-1 text-xs text-slate-400">Last observed: {time(item.lastObservedAt)}</p>
            {item.bundles.map(bundle=><div key={bundle.path} className="mt-2 min-w-0 border-t border-white/10 pt-2 text-xs">
              <p className="break-all font-mono text-slate-300">{bundle.path}</p>
              <p className="break-all font-mono text-slate-400">SHA-256: {bundle.sha256}</p>
              <p className="text-slate-400">{bundle.kind} · {bundle.bytes.toLocaleString()} bytes</p>
              <p className="break-words text-slate-400">{bundle.markers.map(label).join(", ")||"No allowlisted markers"}</p>
            </div>)}
          </details>)}
        </div>
      </details>
    </>}
    <p className="mt-3 text-xs text-slate-400">Hourly public-client samples only. Hashes identify observed files; textual markers do not prove live backend behavior, chain migration or payout. No raw sources, wallet sessions or additional database writes.</p>
  </div>
}
