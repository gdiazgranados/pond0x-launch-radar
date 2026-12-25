import { RadarTimestamp } from "./RadarTimestamp"
import { IndicatorHelp } from "./IndicatorHelp"
import Link from "next/link"
import type { RadarReadFreshness } from "../../lib/radar-read-freshness"
import type { EvidenceLedger, EvidenceDeliveryState, TelegramDeliveryTest } from "../../types/evidence"

export function EvidencePanel({ ledger, delivery, test, freshness }: { freshness?: RadarReadFreshness | null; ledger: EvidenceLedger | null; delivery?: EvidenceDeliveryState | null; test?: TelegramDeliveryTest | null }) {
  const records = Array.isArray(delivery?.records) ? delivery.records : []
  const sentRecords = records.filter(r=>r.status==="SENT" && r.sentAt && Number.isFinite(Date.parse(r.sentAt))).sort((a,b)=>Date.parse(a.sentAt!)-Date.parse(b.sentAt!))
  const latestSent = sentRecords[sentRecords.length - 1]
  const transport = test?.status==="SENT" ? (delivery?.mode || "Awaiting activation baseline") : "Awaiting confirmed test"
  const displayCurrent=freshness?.status==="COHERENT"
  const statusFor = (id:string) => records.find(r=>r.id===id)
  return <section className="rounded-2xl border border-cyan-500/20 bg-[#05070a] p-3 sm:p-5">
    <h2 className="text-lg font-semibold text-white">Evidence &amp; Telegram <IndicatorHelp label="Evidence & Telegram" /></h2>
    <p className="mt-2 text-sm text-slate-400">Shared evidence archive · Separately verified Telegram delivery</p>
    <div className="mt-3 grid gap-3 md:grid-cols-3">
      <div className="rounded-xl border border-white/10 p-3 text-sm text-slate-300">Transport: <span className={test?.status==="SENT"?"text-emerald-300":"text-amber-300"}>{test?.status==="SENT"?"Test accepted":"Not confirmed"}</span><div className="mt-1 text-xs text-slate-500"><RadarTimestamp value={test?.sentAt} /></div></div>
      <div className="rounded-xl border border-white/10 p-3 text-sm text-slate-300">General alerts: {displayCurrent ? transport : "Unverified freshness"}<div className="mt-1 text-xs text-slate-500">INFO / WARNING · CRITICAL reserved</div><div className="mt-1 text-xs text-slate-500">Last checked: <RadarTimestamp value={delivery?.checkedAt} /></div></div>
      <div className="rounded-xl border border-white/10 p-3 text-sm text-slate-300">Last confirmed evidence delivery: {latestSent?.sentAt ? <RadarTimestamp value={latestSent.sentAt} /> : "None recorded"}</div>
    </div>
    {!displayCurrent && <div className="mt-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 text-sm text-amber-200">
      Dashboard data freshness: {freshness?.status || "UNKNOWN"}. The values below are last observed, not a verified current sweep.
      {freshness?.issues?.length ? <p className="mt-1 text-xs">{freshness.issues.join(" · ")}</p> : null}
    </div>}
    {!ledger ? <p className="mt-4 text-slate-400">Awaiting the first published evidence sweep. Missing data does not mean no activity.</p> : <>
      <p className="mt-2 text-xs text-slate-500">Evaluated: <RadarTimestamp value={ledger.generatedAt} /> · Historical snapshot, not a live feed</p>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-white/10 p-3 text-sm text-cyan-200">On-chain: {ledger.context.chainStatus}</div>
        <div className="rounded-xl border border-white/10 p-3 text-sm text-cyan-200">Web/API: {ledger.context.webStatus}</div>
        <div className="rounded-xl border border-white/10 p-3 text-sm text-slate-300">Claims available: NOT CONFIRMED</div>
      </div>
      {ledger.issues.length > 0 && <p className="mt-3 text-sm text-amber-300">Coverage: {ledger.issues.join(" · ")}</p>}
      <p className="mt-4 text-sm text-slate-400">Recent evidence events — eligibility and confirmed delivery are separate.</p>
      {ledger.events.length === 0 && <p className="mt-3 text-sm text-slate-500">No new evidence events recorded.</p>}
      <div className="mt-3 grid gap-3 lg:grid-cols-2">{ledger.events.slice(0, 8).map(event =>
        <Link key={event.id} href={`/events/${event.id}`} className="rounded-xl border border-white/10 p-4 hover:border-cyan-500/50 focus-visible:outline-2 focus-visible:outline-cyan-400">
          <div className="text-sm font-semibold text-white">{event.kind.replaceAll("_", " ")}</div>
          <div className="mt-2 text-xs text-slate-400"><RadarTimestamp value={event.interval.startAt} /> — <RadarTimestamp value={event.interval.endAt} /></div>
          <div className="mt-2 text-sm text-cyan-200">{event.decision.eligible ? "Eligible" : "Observation only"} · {statusFor(event.id)?.status || "Delivery not confirmed"}{statusFor(event.id)?.level ? " · "+statusFor(event.id)?.level : ""}</div>
          <p className="mt-2 text-sm text-slate-400">{event.decision.reason}</p>
          <span className="mt-3 inline-block text-sm text-cyan-300">View evidence and message preview →</span>
        </Link>)}</div>
    </>}
  </section>
}
