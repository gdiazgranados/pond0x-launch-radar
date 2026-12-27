"use client"

import { useState } from "react"
import { officialPassportUrl } from "../../lib/statistics-evidence"

export function PublicPassportLink() {
  const [address, setAddress] = useState("")
  const valid = Boolean(officialPassportUrl(address))
  return <section aria-labelledby="passport-heading" className="min-w-0 rounded-3xl border border-white/10 bg-[#05070a] p-4 sm:p-5">
    <h2 id="passport-heading" className="text-lg font-semibold text-slate-100">Public Passport</h2>
    <p className="mt-2 text-sm text-slate-400">Open a Solana wallet’s public profile directly on the official Pond0x website. This is an external link, not a Radar badge or statistics lookup.</p>
    <form className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end" onSubmit={event => {
      event.preventDefault()
      const url = officialPassportUrl(address)
      if (url) { window.open(url, "_blank", "noopener,noreferrer"); setAddress("") }
    }}>
      <label className="min-w-0 flex-1 text-sm text-slate-300">Solana wallet address
        <input value={address} onChange={event => setAddress(event.target.value)} maxLength={44} autoComplete="off" spellCheck={false} autoCapitalize="none" aria-invalid={address.length > 0 && !valid} aria-describedby="passport-help" placeholder="Public Solana address" className="mt-1 block min-h-11 w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 font-mono text-sm text-slate-100 focus-visible:outline-2 focus-visible:outline-cyan-400" />
      </label>
      <button type="submit" disabled={!valid} className="min-h-11 rounded-xl border border-cyan-400/40 bg-cyan-400/10 px-4 py-2 text-sm text-cyan-200 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:opacity-40">Open on Pond0x ↗</button>
    </form>
    <p id="passport-help" className="mt-2 text-xs text-slate-400">{address.length > 0 && !valid ? "Enter a valid 32-byte base58 Solana public address. " : ""}No wallet connection, signature or transaction needed by the Radar. The address is not saved or sent by the Radar; only the official site receives it when you open the profile.</p>
  </section>
}
