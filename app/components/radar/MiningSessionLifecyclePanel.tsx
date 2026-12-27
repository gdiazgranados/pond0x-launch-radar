import { formatDate } from "../../lib/date"
type TimingRange = {count:number;minMs:number|null;maxMs:number|null;minMarkerDelta:number|null;maxMarkerDelta:number|null;positiveRewardRetained:number}
type Counts = {validFrames:number;joining:number;joiningWithReward:number;runningWithReward:number;runningWithoutReward:number;claiming:number;expired:number;overflow:number}
type Timing = {observedMs:number;eligibleFrames:number;missingMarker:number;repeatedMarker:number;olderMarker:number;conflictingGroups:number;orderedPairs:number;lastHashComparable:number;lastHashChanged:number;heightComparable:number;heightAdvanced:number;transitions:Record<string,TimingRange>}
type Sample = {checkedAt:string;observedAt:string|null;state:string;counts:Counts|null;timing:Timing|null}
export type MiningSessionLifecycle={version:1;scoreImpact:0;checkedAt:string;recoveryGrace:{state:string;historicalApproxMinutes:number};latest:Sample;history:Sample[]}
const number=(n:number|null|undefined)=>n==null?"—":n.toLocaleString()
const readable=(s:string)=>s.replaceAll("_TO_"," → ").replaceAll("_"," ")
const range=(min:number|null,max:number|null)=>min==null||max==null?"—":min===max?number(min):number(min)+"–"+number(max)

export function MiningSessionLifecyclePanel({report,stale}:{report?:MiningSessionLifecycle;stale:boolean}){
 const point=stale?null:report?.latest;
 const c=point?.counts,t=point?.timing;
 const history=report?.history??[];
 const pairs=Object.entries(t?.transitions??{}).filter(([,v])=>v.count>0);
 const recent=history.filter(p=>p.timing&&p.state!=="TRUNCATED");
 const totals=new Map<string,number>();
 for(const p of recent)for(const [k,v] of Object.entries(p.timing?.transitions??{}))if(v.count)totals.set(k,(totals.get(k)??0)+v.count);
 return <section className="mt-4 rounded-2xl border border-cyan-400/20 bg-[#07131c] p-4" aria-label="Mining Session Lifecycle Intelligence">
  <div className="flex flex-wrap items-center justify-between gap-2">
    <h3 className="text-base font-semibold text-white">Mining Session Lifecycle Intelligence</h3>
    <span className="text-xs text-amber-300">OBSERVATION ONLY · SCORE +0</span>
  </div>
  <p className="mt-2 text-xs text-slate-400">Public reported states, not verified miners or payouts. The client displays MINING for JOINING when reward is positive. The historical ~20-minute reconnect grace has not been verified in v3.2.</p>
  <p className="mt-2 text-sm text-cyan-300">{stale?"STALE OBSERVATION":point?readable(point.state):"AWAITING LIFECYCLE SWEEP"}</p>
  {point?.observedAt&&<p className="mt-1 text-xs text-slate-400">Sample: {formatDate(point.observedAt)}</p>}
  <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
    {[["JOINING",c?.joining],["RUNNING",c?c.runningWithReward+c.runningWithoutReward:null],["CLAIMING",c?.claiming],["EXPIRED",c?.expired]].map(([label,val])=><div key={String(label)} className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-2xl">{number(val as number|null|undefined)}</p></div>)}
  </div>
  <p className="mt-2 text-xs text-slate-400">JOINING with rewards: {number(c?.joiningWithReward)} · RUNNING with rewards: {number(c?.runningWithReward)} · valid frames: {number(c?.validFrames)}.</p>
  <div className="mt-3 grid gap-2 sm:grid-cols-3">
    <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">OBSERVED WINDOW</p><p className="mt-1 text-xl">{t?(t.observedMs/1000).toFixed(2)+" s":"—"}</p><p className="mt-1 text-xs text-slate-400">Not continuous coverage.</p></div>
    <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">ORDERED PAIRS</p><p className="mt-1 text-xl">{number(t?.orderedPairs)}</p><p className="mt-1 text-xs text-slate-400">Same SID or same SIG only; increasing no.</p></div>
    <div className="rounded-xl border border-white/10 p-3"><p className="text-xs text-slate-400">RECOVERY GRACE</p><p className="mt-1 text-xl text-amber-300">Unverified</p><p className="mt-1 text-xs text-slate-400">No measured v3.2 expiry threshold.</p></div>
  </div>
  {t&&<p className="mt-2 text-xs text-slate-400">Marker missing / repeated / older: {t.missingMarker} / {t.repeatedMarker} / {t.olderMarker} · conflicts: {t.conflictingGroups} · lastHash changes: {t.lastHashChanged}/{t.lastHashComparable} comparisons · lastBlockNumber increased: {t.heightAdvanced}/{t.heightComparable} comparisons. No mapping to Solana slots or lamports is established.</p>}
  {pairs.length>0&&point?.state!=="TRUNCATED"?<div role="region" aria-label="Mining session transitions" tabIndex={0} className="mt-3 overflow-x-auto"><table className="min-w-full text-left text-xs"><thead className="text-slate-400"><tr><th>Reported transition</th><th>Count</th><th>Arrival gap (ms)</th><th>Δ no (raw)</th><th>Positive reward retained</th></tr></thead><tbody>{pairs.map(([k,v])=><tr key={k} className="border-t border-white/10"><td className="py-2 pr-2">{readable(k)}</td><td>{v.count}</td><td>{range(v.minMs,v.maxMs)}</td><td>{range(v.minMarkerDelta,v.maxMarkerDelta)}</td><td>{v.positiveRewardRetained}</td></tr>)}</tbody></table></div>:<p className="mt-3 text-xs text-slate-400">No verified ordered state change in the displayed sample. Missing observations do not mean zero activity or session expiry.</p>}
  {recent.length>0&&<details className="mt-3"><summary className="cursor-pointer text-sm text-cyan-300">{recent.length} timing-enabled samples retained (up to 7 days)</summary><p className="mt-2 text-xs text-slate-400">Total observed transitions, not unique sessions. Gaps between sweeps are excluded.</p>{[...totals].map(([k,v])=><div key={k} className="mt-1 flex justify-between gap-2 text-xs"><span>{readable(k)}</span><span>{v}</span></div>)}</details>}
 </section>
}
