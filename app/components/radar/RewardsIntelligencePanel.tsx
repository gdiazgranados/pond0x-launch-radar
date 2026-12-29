import { formatDate } from "../../lib/date"
import { isFreshRewardsObservation } from "../../lib/xminer-rewards-freshness"
type Mining = {
  state:string; frames:number; examined:number; malformed:number; overflow:number; identifiedFrames:number; noIdFrames:number;
  sidGroups:number; sigOnlyGroups:number; groups:number; runningGroups:number; claimingGroups:number; bothGroups:number;
  valueGroups:number; conflictingGroups:number; boostBuckets:number[]; rewardBuckets:number[];
  slashFieldGroups:number; positiveSlashGroups:number; explicitDriftGroups:number; explicitSlashGroups:number;
}
type Queue = {
  state:string; poolEvents:number; malformedPoolEvents:number; emptyPoolEvents:number; overflowEvents:number;
  latest:{poolSize:number; examinedRows:number; overflowRows:number; reportedClaimed:number; reportedFinalizing:number; reportedCanceled:number; reportedOtherStatus:number; unrecognized:number; txFieldRows:number}|null
}
export type RewardsIntelligence = {version:1; observedAt:string; sampleWindowMs:number|null; scoreImpact:0; mining:Mining|null; queue:Queue|null}
const boostLabels=["0–<1","1–<100","100–<300","300–<600","600+"]
const rewardLabels=["0–<1","1–<1M","1M–<100M","100M–<1B","1B+"]
function Metric({label,value}:{label:string;value:number|string|null|undefined}){
  return <div className="rounded-lg border border-white/10 p-2"><p className="text-xs text-slate-400">{label}</p><p className="mt-1 text-lg text-slate-100">{value??"—"}</p></div>
}
function Distribution({title,labels,values,total}:{title:string;labels:string[];values:number[];total:number}){
  return <div className="min-w-0"><h4 className="text-xs font-medium text-slate-300">{title}</h4>{labels.map((label,i)=><div key={label} className="mt-2 grid grid-cols-[minmax(0,5rem)_minmax(0,1fr)_2rem] items-center gap-2 text-xs"><span>{label}</span><div className="h-2 overflow-hidden rounded bg-white/10"><div className="h-full bg-cyan-500" style={{width:total?100*values[i]/total+"%":"0%"}}/></div><span className="text-right tabular-nums">{values[i]}</span></div>)}</div>
}
export function RewardsIntelligencePanel({data,checkedAt,now}:{data?:RewardsIntelligence|null;checkedAt:string;now:number|null}){
 const fresh=isFreshRewardsObservation(data,checkedAt,now);
 const m=fresh?data?.mining:null,q=fresh?data?.queue:null,s=q?.latest;
 return <section aria-label="xMiner Rewards Intelligence" className="mt-4 min-w-0 rounded-xl border border-cyan-400/20 p-3 text-slate-200">
   <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold text-white">xMiner REWARDS Intelligence</h3><span className="text-xs text-cyan-300">OBSERVATIONAL · SCORE NEUTRAL</span></div>
   <p className="mt-1 text-xs text-slate-400">{data&&!fresh?"STALE / INVALID · ":""}{data?formatDate(data.observedAt)+" · "+(data.sampleWindowMs==null?"window unknown":data.sampleWindowMs/1000+"s configured window"):"Awaiting a compatible fresh Observatory sample."}</p>
   <h4 className="mt-4 text-sm font-semibold">Mining · {m?.state.replaceAll("_"," ")??"UNAVAILABLE"}</h4>
   {m?<><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
     <Metric label="Valid frames" value={m.frames}/><Metric label="Observed ID groups" value={m.groups}/><Metric label="Running + reward groups" value={m.runningGroups}/><Metric label="Claiming groups" value={m.claimingGroups}/>
     <Metric label="SID groups" value={m.sidGroups}/><Metric label="SIG-only groups" value={m.sigOnlyGroups}/><Metric label="Both running & claiming" value={m.bothGroups}/><Metric label="ID frame coverage" value={m.frames?(100*m.identifiedFrames/m.frames).toFixed(1)+"%":null}/>
   </div><p className="mt-2 text-xs text-slate-400">{m.noIdFrames} frames without ID · {m.malformed} malformed · {m.overflow} overflow observations · {m.conflictingGroups} conflicting groups excluded from distributions. SID preferred; no equivalence or cross-sample join assumed.</p>
   <div className="mt-4 grid gap-4 sm:grid-cols-2"><Distribution title="Boost (reported raw units)" labels={boostLabels} values={m.boostBuckets} total={m.valueGroups}/><Distribution title="Reward (reported raw units)" labels={rewardLabels} values={m.rewardBuckets} total={m.valueGroups}/></div>
   <p className="mt-2 text-xs text-slate-400">One representative observation per eligible group ({m.valueGroups}); not cumulative reward, USD, token balance or settlement.</p>
   <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><Metric label="Explicit DRIFTING status" value={m.explicitDriftGroups}/><Metric label="Explicit SLASHING status" value={m.explicitSlashGroups}/><Metric label="Groups with slashes field" value={m.slashFieldGroups}/><Metric label="Positive slashes field" value={m.slashFieldGroups?m.positiveSlashGroups:null}/></div>
   <p className="mt-2 text-xs text-amber-200">Reported labels/fields only. Network drifting, slash badges and affected devices are unverified. Zero observed labels is not proof of absence.</p></>:<p className="mt-2 text-xs text-slate-400">No fresh compatible mining aggregate; zero activity cannot be inferred.</p>}
   <h4 className="mt-4 text-sm font-semibold">Queue · {q?.state.replaceAll("_"," ")??"UNAVAILABLE"}</h4>
   {q&&<p className="mt-1 text-xs text-slate-400">{q.poolEvents} accepted pool frames · {q.emptyPoolEvents} empty · {q.malformedPoolEvents} malformed · {q.overflowEvents} overflow events.</p>}
   {!q&&<p className="mt-2 text-xs text-slate-400">No fresh compatible queue aggregate; zero activity cannot be inferred.</p>}
   {s&&<><div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"><Metric label="Latest pool rows" value={s.poolSize}/><Metric label="Examined rows" value={s.examinedRows}/><Metric label="Reported claimed" value={s.reportedClaimed}/><Metric label="Reported finalizing" value={s.reportedFinalizing}/><Metric label="Reported canceled" value={s.reportedCanceled}/><Metric label="Other status" value={s.reportedOtherStatus}/><Metric label="Unrecognized rows" value={s.unrecognized}/><Metric label="Overflow rows" value={s.overflowRows}/></div><p className="mt-2 text-xs text-slate-400">Latest observed frame only; no summation across broadcasts, no verified unique orders or settlements.</p></>}
   <p className="mt-3 text-xs text-slate-400">Bounded, non-random sample. Population coverage, active devices, unique miners, hashrate and payout totals cannot be inferred.</p>
 </section>
}
