import { formatDate } from "../../lib/date"
type Comparison = { fromAt:string; toAt:string; elapsedMs:number; lowerDelta:number; upperDelta:number; direction:string }
type AlignedPoint = {at:string;chainAt:string;reportedPeersMin:number;reportedPeersMax:number;recognizedMinerSignals:number;transfers5m:number;transfers1h:number;wpond5m:number;wpond1h:number;skewSeconds:number}
export type NetworkIntelligence = {
  version:number; checkedAt:string; transport:string; mining:string; recognizedMinerSignals:number|null;
  publicProgress?: {validFrames:number;runningWithReward:number;claiming:number;sidFrames:number;sigFrames:number;overflow:number;correlation?:{matchedTuples:number;candidatePairs:number;repeatedMarkerPairs:number;directPairs:number;ambiguousTuples:number;conflictingPairs:number;incomplete:boolean;valueOnly?:{matchedTuples:number;mutualPairs:number;repeatedPositiveRewardPairs:number;ambiguousTuples:number}}|null}|null;
  counter:{pattern:string;comparisons:number;up:number;down:number;unchanged:number;overlap:number;lastComparison:Comparison|null;interpretation:string};
  distribution:{state:string;checkedAt:string|null;transfers5m:number|null;transfers1h:number|null;wpond5m:number|null;wpond1h:number|null};
  alignment:{state:string;skewSeconds:number|null;windowSeconds:number;alignedSamples:number;interpretation:string};
  alignedHistory:AlignedPoint[];
}
const human = (s:string) => s.replaceAll("_"," ")
const signed = (n:number) => n>0 ? `+${n.toLocaleString()}` : n.toLocaleString()
const signedRange = (a:number,b:number) => a===b?signed(a):`${signed(a)} to ${signed(b)}`
const range = (a:number,b:number) => a===b?a.toLocaleString():`${a.toLocaleString()}–${b.toLocaleString()}`
const value = (n:number|null) => n===null?"—":n.toLocaleString()

export function NetworkIntelligencePanel({data,stale}:{data:NetworkIntelligence;stale:boolean}) {
  const d = data.distribution
  const c = data.counter
  return <section className="mt-4 rounded-2xl border border-cyan-400/20 bg-[#07131c] p-4" aria-label="Pond0x Network Intelligence">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold text-white">Network Intelligence</h3>
      <span className="text-xs text-amber-300">{stale?"STALE OBSERVATION":"OBSERVATION ONLY"}</span>
    </div>
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      <div className="rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">PONDSTREAM TRANSPORT</p>
        <p className={data.transport==="SUBSCRIPTION_CONFIRMED"&&!stale?"mt-1 font-semibold text-emerald-300":"mt-1 font-semibold text-amber-300"}>{human(data.transport)}</p>
        <p className="mt-2 text-xs text-slate-400">Transport only; not mining coverage.</p>
      </div>
      <div className="rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">LEGACY IDENTIFIED MINER SIGNALS</p>
        <p className="mt-1 text-2xl">{value(data.recognizedMinerSignals)}</p>
        <p className="mt-1 text-xs text-slate-400">Legacy decoder only · not a census of miners.</p>
      </div>
      <div className="rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">TRACKED wPOND DISTRIBUTOR</p>
        <p className="mt-1 text-2xl">{value(d.transfers5m)} <span className="text-sm text-slate-400">transfers / 5m</span></p>
        <p className="mt-1 text-xs text-slate-400">{value(d.transfers1h)} transfers / 1h · {human(d.state)}</p>
        {d.checkedAt && <p className="mt-1 text-xs text-slate-400">{formatDate(d.checkedAt)}</p>}
      </div>
    </div>
    <div className="mt-3 grid gap-3 md:grid-cols-2">
      <div className="rounded-xl border border-white/10 p-3 min-w-0"><p className="text-xs text-slate-400">xMINER PUBLIC PROGRESS</p><p className="mt-1 text-2xl text-cyan-300">{value(stale?null:data.publicProgress?.runningWithReward??null)}</p><p className="mt-1 text-xs text-slate-400">{stale?"Stale sample":data.publicProgress?`${data.publicProgress.validFrames} valid frames · ${data.publicProgress.claiming} claiming · ${data.publicProgress.sidFrames} SID / ${data.publicProgress.sigFrames} SIG`:"No verified recent sample"}.</p><p className="mt-2 text-xs text-slate-400">Running with positive reward; frames, not miners or payouts.</p></div>
      <div className="rounded-xl border border-white/10 p-3 min-w-0"><p className="text-xs text-slate-400">SID / SIG COMPARISON</p><p className="mt-1 text-2xl">{value(stale?null:data.publicProgress?.correlation?.repeatedMarkerPairs??null)}</p><p className="mt-1 text-xs text-slate-400">{!stale&&data.publicProgress?.correlation?`${data.publicProgress.correlation.matchedTuples} exact tuples · ${data.publicProgress.correlation.candidatePairs} candidate pairs · ${data.publicProgress.correlation.directPairs} direct co-field pairs`:"No verified recent comparison"}.</p><p className="mt-2 text-xs text-slate-400">Repeated-marker candidates only; no wallet or chain attribution.{data.publicProgress?.correlation?.incomplete?" Incomplete sample.":""}</p>{!stale&&data.publicProgress?.correlation?.valueOnly&&<p className="mt-2 text-xs text-slate-400">Weaker value-only matches: {data.publicProgress.correlation.valueOnly.matchedTuples}; repeated reward levels: {data.publicProgress.correlation.valueOnly.repeatedPositiveRewardPairs}. Not identity proof.</p>}</div>
      <div className="rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">REPORTED COUNTER MOVEMENT</p>
        <p className="mt-1 text-xl text-cyan-300">{c.lastComparison?signedRange(c.lastComparison.lowerDelta,c.lastComparison.upperDelta):"—"}</p>
        <p className="mt-1 text-xs text-slate-400">{human(c.pattern)} · {c.comparisons} comparisons</p>
        <p className="mt-1 text-xs text-slate-400">{c.up} up · {c.down} down · {c.unchanged} unchanged · {c.overlap} overlapping</p>
      </div>
      <div className="rounded-xl border border-white/10 p-3">
        <p className="text-xs text-slate-400">TEMPORAL EVIDENCE</p>
        <p className="mt-1 text-sm font-semibold text-amber-300 break-words">{human(data.alignment.state)}</p>
        <p className="mt-1 text-xs text-slate-400">{data.alignment.skewSeconds===null?"Sources not aligned":`${data.alignment.skewSeconds}s apart`} · {data.alignment.alignedSamples} aligned samples</p>
      </div>
    </div>
    <p className="mt-3 text-xs text-slate-400">{data.alignment.interpretation} {c.interpretation}</p>
    {data.alignedHistory.length>0 && <details className="mt-3"><summary className="cursor-pointer text-sm text-cyan-300">Aligned observation history</summary>
      <div role="region" aria-label="Aligned network history" tabIndex={0} className="mt-2 overflow-x-auto"><table className="min-w-full text-left text-xs">
      <thead className="text-slate-400"><tr><th className="py-1 pr-2">Sample</th><th className="pr-2">Reported peers</th><th className="pr-2">Miner signals</th><th className="pr-2">5m transfers</th><th className="pr-2">1h transfers</th><th>Skew</th></tr></thead>
      <tbody>{[...data.alignedHistory].reverse().slice(0,12).map(p=><tr className="border-t border-white/10" key={p.at}><td className="py-1 pr-2">{formatDate(p.at)}</td><td>{range(p.reportedPeersMin,p.reportedPeersMax)}</td><td>{p.recognizedMinerSignals}</td><td>{p.transfers5m}</td><td>{p.transfers1h}</td><td>{p.skewSeconds}s</td></tr>)}</tbody>
      </table></div></details>}
  </section>
}
