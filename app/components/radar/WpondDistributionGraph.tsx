type Flow = {id: string; from: string; to: string; count: number | null}
type Sample = {at: string; status: string; cutoffAt?: string | null; distributorReferences: number | null; upstreamReferences: number | null; outflows: number | null; edges: Flow[]}
export type WpondGraph = {
  mode: "ARCHIVED_REPORTS"; scoreImpact: 0; claims: "NOT_CONFIRMED";
  sourceCommit: string; latestBlob: string; baselineBlob: string;
  entities: {upstream: string; distributor: string; rewardWallet: string; mint: string};
  latest: Sample; baseline: Sample;
  exactAmounts: null; internalTransfers: null; settledClaims: null;
}
const number = (n: number | null) => n === null ? "—" : n.toLocaleString("en-US")
const short = (a: string) => a.slice(0,6) + "…" + a.slice(-6)
const when = (at: string) => at.replace("T"," ").replace(/\.\d{3}Z$/, " UTC")
function Account({label,address}:{label:string;address?:string}) {
  return <div className="min-w-0 rounded-lg border border-slate-600 bg-slate-900/70 px-3 py-2 text-center">
    <p className="text-sm font-semibold text-white">{label}</p>
    {address && <a href={"https://solscan.io/account/"+address} target="_blank" rel="noreferrer" title={address} className="mt-1 inline-block break-all text-xs text-cyan-300 underline">{short(address)}</a>}
  </div>
}
function Arrow({flow,label}:{flow:Flow|undefined;label:string}) {
  const amount = flow?.count??null
  return <div className="flex min-w-0 flex-col items-center gap-1 py-2 text-center" data-flow={flow?.id}>
    <span aria-hidden="true" className={amount===null || amount===0?"text-lg text-slate-500":"text-lg text-cyan-300"}>↓</span>
    <p className="text-xs text-slate-300">{label}</p>
    <span className="rounded-full border border-slate-600 px-2 py-0.5 text-xs tabular-nums">{number(amount)} transfers</span>
  </div>
}
function SampleGraph({sample,entities,label,source}:{sample:Sample;entities:WpondGraph["entities"];label:string;source:string}) {
  const find=(id:string)=>sample.edges.find(e=>e.id===id)
  return <article aria-label={label} className="min-w-0 rounded-xl border border-slate-700 p-3 sm:p-4">
    <h3 className="text-base font-semibold">{label}</h3>
    <p className="mt-1 text-xs text-slate-400">Archived report · {when(sample.at)}</p>
    {sample.cutoffAt && <p className="mt-1 text-xs text-slate-400">24h collector cutoff · {when(sample.cutoffAt)}</p>}
    <p className="mt-2 text-xs text-amber-200">{sample.status==="REPORTED_SAMPLE"?"Collector-reported counts · not transaction-level finality":"Report incomplete or inconsistent · counts unavailable"}</p>
    <div className="mt-4">
      <Account label="Upstream" address={entities.upstream}/>
      <Arrow flow={find("funding")} label="Funding path"/>
      <Account label="Distributor" address={entities.distributor}/>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <div className="min-w-0"><Arrow flow={find("reward-wallet")} label="Direct to reward wallet"/><Account label="Reward wallet" address={entities.rewardWallet}/></div>
        <div className="min-w-0"><Arrow flow={find("external-candidates")} label="Direct to other destinations"/><Account label="External claim candidates"/></div>
      </div>
    </div>
    <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
      <div className="rounded-lg bg-slate-800/60 p-2"><dt className="text-xs text-slate-400">Distributor references</dt><dd className="font-semibold tabular-nums">{number(sample.distributorReferences)}</dd></div>
      <div className="rounded-lg bg-slate-800/60 p-2"><dt className="text-xs text-slate-400">Reported outflows</dt><dd className="font-semibold tabular-nums">{number(sample.outflows)}</dd></div>
    </dl>
    <a className="mt-3 inline-block text-xs text-cyan-300 underline" href={source} target="_blank" rel="noreferrer">Pinned collector report</a>
  </article>
}
export function WpondDistributionGraph({data}:{data:WpondGraph|null}) {
  const root="https://github.com/gdiazgranados/pond0x-launch-radar/blob/"
  return <section aria-label="wPOND distribution graph" className="mt-10 min-w-0 space-y-4 rounded-xl border border-slate-600 p-3 sm:p-4">
    <div>
      <h2 className="text-xl font-semibold">wPOND · Distribution Intelligence</h2>
      <p className="mt-1 text-sm text-amber-200">OFFLINE ARCHIVED REPORTS · no live feed · no Launch Score impact.</p>
    </div>
    {data ? <>
      <p className="text-sm text-slate-300">Directional paths classified by the existing Radar collector, not a complete wallet graph. Arrows show monitored relationships, including paths with no classified transfer in the sample.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        <SampleGraph sample={data.latest} entities={data.entities} label="Latest archived 24h sample" source={root+data.sourceCommit+"/data/chain-intelligence.json"}/>
        <SampleGraph sample={data.baseline} entities={data.entities} label="Historical baseline · bounded pages" source={root+data.sourceCommit+"/data/chain-baseline.json"}/>
      </div>
      <p className="text-xs text-slate-400">Different collection windows: the historical bounded-page baseline is not a comparable 24h period. Counts are transfer observations, not distinct wallets or settled payouts. Zero reported outflows does not establish inactivity.</p>
      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        {["Exact raw wPOND amounts","Internal transfers","Settled xMiner claims"].map(label=><div key={label} className="rounded-lg border border-slate-700 p-3"><dt className="text-xs text-slate-400">{label}</dt><dd className="mt-1 text-amber-200">Not established</dd></div>)}
      </dl>
      <p className="break-all text-xs text-slate-400">Mint: {data.entities.mint}</p>
      <p className="text-xs text-slate-400">No raw SPL instructions or finality metadata are included in these reports. Exact amounts, token-account ownership and claim settlement require separate transaction-level evidence.</p>
    </> : <p className="text-sm text-amber-200">Archive unavailable or invalid. Activity and settlement cannot be inferred.</p>}
  </section>
}
