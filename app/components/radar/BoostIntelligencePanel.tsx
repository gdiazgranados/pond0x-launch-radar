import type { BoostIntelligence, HashBoostIntelligence } from "../../types/radar"

const labels = {
  CODE_VERIFIED: "Static code verified",
  NOT_OBSERVED: "Not observed this sweep",
  UNVERIFIED_CANDIDATE: "Unverified candidate",
  CONFLICTING_DEFINITIONS: "Conflicting definitions",
} as const

function stamp(value: string | null) {
  if (!value || !Number.isFinite(Date.parse(value))) return "—"
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "medium", timeZone: "UTC" }).format(new Date(value)) + " UTC"
}

function HashBoostPayments({ report }: { report?: HashBoostIntelligence | null }) {
  const label = report?.status === "RECIPIENT_WINDOW_SCANNED" ? "Recipient window scanned" : report?.status === "PARTIAL" ? "Partial coverage" : report?.status === "STALE" ? "Previous observation (stale)" : "Awaiting / unavailable"
  const unavailable = !report || report.status === "UNAVAILABLE"
  return <div className="mt-5 border-t border-white/10 pt-4" aria-label="Hash Boost Intelligence">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-semibold text-slate-100">Hash Boost Intelligence</h3>
      <span className={"text-xs "+(report?.status==="RECIPIENT_WINDOW_SCANNED"?"text-cyan-200":"text-amber-200")}>{label}</span>
    </div>
    <p className="mt-1 text-xs text-slate-400">Finalized SOL payments with the exact hashboost memo to one observed recipient. No launch score contribution.</p>
    {report && <>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300 tabular-nums">
          <thead className="text-slate-400"><tr><th scope="col" className="p-2">Window</th><th scope="col" className="p-2">Payments</th><th scope="col" className="p-2">Unique wallets</th><th scope="col" className="p-2">SOL paid</th></tr></thead>
          <tbody>{report.windows.map(w=><tr key={w.hours} className="border-t border-white/10"><th scope="row" className="p-2">{w.hours}h</th><td className="p-2">{unavailable ? "—" : w.payments}</td><td className="p-2">{unavailable ? "—" : w.uniquePayers}</td><td className="p-2">{unavailable ? "—" : w.sol.toLocaleString("en-US",{maximumFractionDigits:9})}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-400">Observation: {stamp(report.checkedAt)} · {report.coverage.signatureRows} signatures scanned · {report.coverage.unresolved} pending detail checks.</p>
    </>}
    <p className="mt-2 text-xs leading-relaxed text-slate-400">Observed minimums, not ecosystem totals. Payment is not evidence of Boost credit, mining rewards, or release. Fees excluded.</p>
    {report && <details className="mt-2 text-xs text-slate-400"><summary className="cursor-pointer">Source and coverage</summary><p className="mt-2 break-all">Recipient: <a href={"https://solscan.io/account/"+report.recipient} target="_blank" rel="noreferrer" className="text-cyan-200 underline">{report.recipient}</a></p><p className="mt-1">{report.coverage.pages} signature pages · {report.coverage.memoCandidates} memo candidates · {report.coverage.detailRequests} new transaction checks · {report.coverage.errors+report.coverage.invalid} unavailable/invalid results. The signature memo index and recipient scope can miss payments.</p></details>}
  </div>
}

export function BoostIntelligencePanel({ report, payments }: { report?: BoostIntelligence | null; payments?: HashBoostIntelligence | null }) {
  return (
    <section aria-label="Boost & Reward Intelligence" className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-100">Boost &amp; Reward Intelligence</h2>
          <p className="mt-1 text-xs text-slate-400">Public JavaScript catalog · static metadata only</p>
        </div>
        <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-medium text-cyan-200">SCORE NEUTRAL</span>
      </div>
      {!report ? <p className="mt-4 text-sm text-slate-400">Awaiting the first catalog scan. No activation inference.</p> : <>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["Candidate identifiers", report.candidateCount],
            ["Static definitions observed", report.observedCount],
            ["Scripts verified", report.scannedCount + " / " + report.scriptCount],
            ["Confirmed metadata transitions", report.transitions.length],
          ].map(([label,value]) => <div key={label} className="min-w-0 rounded-xl border border-white/10 p-3">
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums text-slate-100 break-words">{value}</p>
          </div>)}
        </div>
        <p className={"mt-3 text-xs "+(report.coverage==="COMPLETE"?"text-slate-400":"text-amber-200")}>
          Capture: {stamp(report.capturedAt)} · {report.coverage==="COMPLETE"?"Complete captured script set":"Partial coverage; no transition confirmation"}{report.conflictCount>0?" · "+report.conflictCount+" conflicting identifier(s)":""}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">Code presence, including a reward description, does not verify availability, eligibility, runtime behavior or payment. Missing code in a capture does not prove removal.</p>
        {report.transitions.length>0 && <div className="mt-3 rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-3 text-sm text-cyan-200">
          Confirmed across two distinct healthy captures: {report.transitions.map(t=>t.id).join(", ")}.
        </div>}
        <details className="mt-4 rounded-xl border border-white/10">
          <summary className="cursor-pointer p-3 text-sm font-medium text-slate-200">Inspect identifiers and source evidence ({report.records.length})</summary>
          <div className="divide-y divide-white/10">
            {report.records.map(record => {
              const definition=record.observed || record.confirmed
              return <div key={record.id} className="p-3 text-sm min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-100">{definition?.name || record.expectedName || record.id}</span>
                  <code className="text-xs text-slate-400">{record.id}</code>
                  <span className={record.status==="CODE_VERIFIED"?"text-xs text-cyan-200":"text-xs text-amber-200"}>{labels[record.status]}</span>
                  {record.pending&&<span className="text-xs text-amber-200">Awaiting second capture</span>}
                </div>
                {definition && <p className="mt-1 break-words text-slate-300">{definition.details}</p>}
                <p className="mt-1 text-xs text-slate-400">First: {stamp(record.firstSeenAt)} · Last: {stamp(record.lastSeenAt)}</p>
                {definition?.sources.map(source=><p key={source.url+source.sha256} className="mt-2 break-all text-xs text-slate-400">{source.url} · SHA-256: {source.sha256}</p>)}
              </div>
            })}
          </div>
        </details>
      </>}
      <HashBoostPayments report={payments} />
    </section>
  )
}

