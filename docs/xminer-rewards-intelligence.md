# xMiner REWARDS Intelligence — experimental contract
Sources: existing Observatory /api/miners diagnostics, public portal peersx/valid (Mining) and blockengine/mpool (Queue). No new subscription, browser probe, scheduled job, database, or external service. Score and Telegram logic untouched.

Mining: bounded sample (configured window, existing 256-frame/128-group limits). SID preferred if present; SIG-only groups separate. No cross-namespace alias, device or wallet attribution. RUNNING + positive reward and CLAIMING groups may overlap. One representative observation per group (greater numeric marker when comparable, otherwise last arrival); marker units and age not verified; equal-marker contradictions excluded from value histograms. Boost and Reward raw units, not converted or added. ID frame coverage = identified valid frames / valid frames; not population coverage. Retained groups may be incomplete if overflow. No confidence interval: no random sampling or known denominator.

Queue: reuse latest acknowledged mpool frame and event counts. Do not sum rows across frames or treat them as unique orders. Status labels are source-reported only, not verified settlements. Empty frame, missing frame, incomplete frame and unavailable data remain separate. No SID/SIG join between Mining and Queue.

Drifting/slashing: research counters only for exact status literals and numeric slashes field (if present); their upstream semantics and badge linkage are not established. Zero observed does not imply no drift/slash. Client-local drifting counter cannot establish network-wide prevalence.

Freshness: confirmed live/idle Observatory response, explicit topic acknowledgement, timestamp within 120s; unsupported producer aggregate returns null, no fabricated zero. UI marks old report stale. History remains existing infrastructure report; no new accumulation or cross-sample dedup assumptions.

Preview fixture route /rewards-preview is gated to VERCEL_ENV=preview and labeled synthetic, separate from live report. Production promotion requires approval, full build/regression, real compatible samples and independent semantics verification.
