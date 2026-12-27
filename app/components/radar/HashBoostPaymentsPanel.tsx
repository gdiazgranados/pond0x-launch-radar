import type { HashBoostIntelligence } from "../../types/radar"
import { RadarTimestamp } from "./RadarTimestamp"
import { freshObservation } from "../../lib/statistics-evidence"

export function HashBoostPaymentsPanel({ report, staleRead }: { report?: HashBoostIntelligence | null; staleRead: boolean }) {
  const stale = staleRead || report?.status === "STALE" || !freshObservation(report?.checkedAt, Date.now())
  const label = stale && report && report.status !== "UNAVAILABLE" ? "Historical observation (stale)" : report?.status === "RECIPIENT_WINDOW_SCANNED" ? "Recipient window scanned" : report?.status === "PARTIAL" ? "Partial coverage" : report?.status === "STALE" ? "Previous observation (stale)" : "Awaiting / unavailable"
  const unavailable = !report || report.status === "UNAVAILABLE" || !Number.isFinite(Date.parse(report.checkedAt))
  const canShowZero = report?.status === "RECIPIENT_WINDOW_SCANNED" && !stale
  return <section className="rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5" aria-label="Hash Boost Intelligence">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold text-slate-100">Hash Boost Intelligence</h2>
      <span className={"text-xs "+(!stale && report?.status==="RECIPIENT_WINDOW_SCANNED"?"text-cyan-200":"text-amber-200")}>{label}</span>
    </div>
    <p className="mt-1 text-xs text-slate-400">Finalized SOL payments with the exact hashboost memo to one observed recipient. No launch score contribution.</p>
    {!report && <p className="mt-3 text-sm text-slate-400">Awaiting the first finalized payment observation. Missing data is not zero activity.</p>}
    {report && <>
      <div role="region" aria-label="Observed payment windows" tabIndex={0} className="mt-3 overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-300 tabular-nums">
          <thead className="text-slate-400"><tr><th scope="col" className="p-2">Window</th><th scope="col" className="p-2">Payments</th><th scope="col" className="p-2">Unique wallets</th><th scope="col" className="p-2">SOL paid</th></tr></thead>
          <tbody>{report.windows.map(w=><tr key={w.hours} className="border-t border-white/10"><th scope="row" className="p-2">{w.hours}h ending at observation</th><td className="p-2">{unavailable || (!canShowZero && w.payments === 0) ? "—" : w.payments}</td><td className="p-2">{unavailable || (!canShowZero && w.uniquePayers === 0) ? "—" : w.uniquePayers}</td><td className="p-2">{unavailable || (!canShowZero && w.payments === 0) ? "—" : w.sol.toLocaleString("en-US",{maximumFractionDigits:9})}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-400">Observation: <RadarTimestamp value={report.checkedAt} /> · {report.coverage.signatureRows} signatures scanned · {report.coverage.unresolved} pending detail checks.</p>
    </>}
    <p className="mt-2 text-xs leading-relaxed text-slate-400">Observed minimums, not ecosystem totals. A dash denotes unavailable data or a zero in an incomplete or stale window. Payment is not evidence of Boost credit, mining rewards, or release. Fees excluded.</p>
    {report && <details className="mt-2 text-xs text-slate-400"><summary className="cursor-pointer">Source and coverage</summary><p className="mt-2 break-all">Recipient: <a href={"https://solscan.io/account/"+report.recipient} target="_blank" rel="noreferrer" className="text-cyan-200 underline">{report.recipient}</a></p><p className="mt-1">{report.coverage.pages} signature pages · {report.coverage.memoCandidates} memo candidates · {report.coverage.detailRequests} new transaction checks · {report.coverage.errors+report.coverage.invalid} unavailable/invalid results. The signature memo index and recipient scope can miss payments.</p></details>}
  </section>
}

