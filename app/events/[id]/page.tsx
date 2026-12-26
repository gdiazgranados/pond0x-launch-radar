import Link from "next/link"
import { notFound } from "next/navigation"
import type { EvidenceEvent, EvidenceDeliveryState } from "../../types/evidence"

export const dynamic = "force-dynamic"

export default async function EvidencePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-f0-9]{24}$/.test(id)) notFound()
  const base = process.env.NEXT_PUBLIC_RADAR_DATA_BASE || "https://raw.githubusercontent.com/gdiazgranados/pond0x-launch-radar/radar-data/data"
  const response = await fetch(`${base}/evidence-events/${id}.json`, { cache: "no-store" })
  if (response.status === 404) notFound()
  if (!response.ok) throw new Error("Evidence archive temporarily unavailable")
  const event: EvidenceEvent = await response.json()
  if (event.id !== id || event.delivery.status !== "OBSERVATION_ONLY") throw new Error("Unsupported evidence record")
  const delivery = await fetch(`${base}/evidence-delivery-state.json`,{cache:"no-store"}).then(async r=>r.ok?await r.json() as EvidenceDeliveryState:null).catch(()=>null)
  const record = Array.isArray(delivery?.records)?delivery.records.find(r=>r.id===id):undefined
  return <main data-evidence-id={event.id} className="min-h-screen bg-[#020406] px-5 py-10 text-slate-200">
    <div className="mx-auto max-w-5xl">
      <Link href="/" className="text-cyan-300">← Pond0x Radar</Link>
      <h1 className="mt-6 text-2xl font-semibold text-white">{event.kind.replaceAll("_", " ")}</h1>
      <p className="mt-2 text-sm text-slate-400">Event {event.id} · {event.observedAt}</p>
      <p className="mt-4 text-amber-200">Delivery: {record?.status || "Not confirmed"}{record?.level ? " · "+record.level : ""}{record?.sentAt ? " · "+record.sentAt : ""}</p>
      <p className="mt-2">{event.decision.eligible ? "Eligible" : "Below notification threshold"}: {event.decision.reason}</p>
      <p className="mt-2 text-sm text-slate-400">This record describes its original interval. It does not assert current claim availability.</p>
      <h2 className="mt-8 text-lg font-semibold">Message preview</h2>
      <pre className="mt-3 whitespace-pre-wrap break-words rounded-2xl border border-white/10 bg-white/5 p-5 text-sm">{record?.message || event.message}</pre>
      <h2 className="mt-8 text-lg font-semibold">Supporting evidence</h2>
      {event.evidence.transfers?.map(transfer => <article key={transfer.id} className="mt-3 rounded-xl border border-white/10 p-4 text-sm">
        <p className="text-cyan-200">{transfer.kind} · {transfer.occurredAt}</p>
        <p className="mt-2 break-all">From: {transfer.from}</p><p className="break-all">To: {transfer.to}</p>
        <p className="mt-2 break-all">Amount: {transfer.amount} · Mint: {transfer.mint}</p>
        <a className="mt-3 inline-block break-all text-cyan-300" href={`https://solscan.io/tx/${encodeURIComponent(transfer.signature)}`} target="_blank" rel="noopener noreferrer">Transaction: {transfer.signature}</a>
      </article>)}
      {event.evidence.changes?.map((change, index) => <article key={`${change.target}-${index}`} className="mt-3 rounded-xl border border-white/10 p-4 text-sm">
        <p className="break-all">{change.kind}: {change.target}</p><p>{String(change.before)} → {String(change.after)}</p>
      </article>)}
      {event.evidence.boostTransitions?.map(transition => <article key={transition.id} className="mt-3 rounded-xl border border-white/10 p-4 text-sm">
        <p className="font-medium text-cyan-200">{transition.id} · Static metadata</p>
        <p className="mt-2 text-slate-400">First observed: {transition.firstObservedAt} · Confirmed in capture: {transition.confirmedAt}</p>
        {([["Previous",transition.before],["Current",transition.after]] as const).map(([label,definition]) => {
          const d = typeof definition === "object" ? definition : null
          return d && <div key={String(label)} className="mt-3 min-w-0">
            <p className="text-slate-400">{String(label)} · {d.name}</p>
            <p className="break-words">{d.details}</p>
            {d.sources.map(source => <div key={source.url+source.sha256} className="mt-2 break-all text-xs text-slate-400">{source.url}<br />SHA-256: {source.sha256}</div>)}
          </div>
        })}
      </article>)}
      {event.evidence.issues?.map(issue => <p key={issue} className="mt-3 text-amber-200">{issue}</p>)}
    </div>
  </main>
}
