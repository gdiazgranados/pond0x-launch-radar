# Pond0x Ecosystem Lifecycle Monitor — research roadmap

Status: offline research, 2026-12-21 CST. Independent branch from production main. No production changes during the autonomy audit window. Do not enable a workflow, publish snapshots, change alert policy or invoke Alchemy/Supabase for this research.

## Evidence and gap

Community screenshots provided on 2026-12-21 CST show:
- Spawn card, reported Mining progress **98.9%**, visibly locked, **$297.7k partial** boosted tokens, and UI announcing a **69-minute** opening when the vial reaches 100%. Remaining **1.1 percentage points** is arithmetic, not a forecast. Partial/rounded value is not a reserve, settled distribution or guaranteed reward.
- Pondwater card advertises locking Warped Pond Coin to earn pondSOL and displays "Loading Pondwater…". This is an interface observation only. It neither identifies a chain/program nor confirms staking, a production outage, migration, balance, yield or payout.

The existing public-route capture on main (`watcher/infrastructure-drift.js`, `watcher/lib/infrastructure-drift.js`) already visits /spawn, /water and /pondsol in unauthenticated isolated browser contexts. It summarizes route availability and API endpoints. The hourly Radar workflow schedules at minute 37. Its HTTP status and bounded hydration wait do NOT establish data availability or freshness. Reuse the existing navigation after approval rather than adding a polling process. Nominal hourly sampling cannot guarantee detection of every 69-minute open window when delayed or stale.

## P1 — Spawn observation (offline foundation)

`watcher/lib/ecosystem-lifecycle.js` is a pure, unconnected normalization and analysis module. The normalized input contract is a research design, NOT a discovered upstream API schema:
- Capture the Spawn card only; validate the expected final first-party route, exact card title and labels, completion of data loading, distinct inspection time, consistency of duplicate progress displays, and explicit lock/open indication. Advance only on valid measurements. A percentage of 100 alone never establishes opening. Map a known UI state or UNKNOWN, without guessing.
- If a source-generated timestamp is available, preserve its verified timestamp and deduplicate cached responses; if unavailable, label it as inspection time, distinguish source freshness as UNKNOWN, and do not claim live data or enable trend/alerts until freshness/confirmation policy is reviewed. The pure module assumes an adapter has supplied a trusted `observedAt` and validated `complete`; feed fixtures only until that adapter is verified. One screenshot is not live data.
- Store only timestamp, bounded progress in integer basis points, explicit UI state, reported rounded USD/partial flag and announced window length. Never store whole pages, cookies, URLs with secrets, tokens, session IDs, wallet signatures, raw responses, auth headers, or invented chain attribution.
- Proposed historical cap: 168 samples / 7 days. Proposed stale cutoff: 90 minutes. Neither replaces actual evidence about data age, scheduler coverage or cycle identity. Missing, conflicting, incomplete, stale and future samples do not imply zero. Distinguish a reported UI value from independent evidence.
- Derive percentage points remaining. From two comparable locked observations, derive apparent percentage points/hour. Estimate minutes to displayed 100 only after two positive observed intervals, <=90-minute gaps, under linear extrapolation, capped to predictions <=72 hours. Unchanged readings and decreases invalidate ETA; never infer an opening time, confirmed cycle reset or payout from such observations. An undetected cycle could occur between samples.
- Candidate threshold changes 99/99.5/100 are localized between consecutive samples; opening/locking candidates require explicit UI state changes; three unchanged samples are not proof of a stall. Results are score-neutral; no delivery or production alerts. Future delivery must use persisted event IDs/dedup, expiry and explicit independently approved alert routing.
- Tests use handwritten synthetic public-DOM fixtures and the screenshot figures in a non-live screenshot fixture. No live capture, no current values, no autonomous scheduling. `node --test watcher/tests/ecosystem-lifecycle.test.js` — 12/12 local offline PASS.

Acceptance gate after autonomy audit: one bounded, unauthenticated normal public navigation for each route to assess publicly accessible fields and data freshness. Do not replay authenticated requests, sign messages, access private APIs, bypass wallet gates, or add unauthenticated endpoints not observed in normal use. Validate card selectors and compare independent samples. If data cannot be reliably validated, leave metrics UNKNOWN. Then propose integration with existing sweep using dedicated schema; avoid overwriting current snapshots. Test a staged/manual research run and cross-check candidate observations before considering deployment.

## P2 — Pondwater

First distinguish LOADING, READY and UNKNOWN without equating them with financial operation. The offline projection returns null for locked wPOND, participants and distributed pondSOL until evidence exists.

Review documented/explorer token identities, candidate pool/vault/program addresses and authorities; establish their function using public on-chain records and decoded program instructions or contract events, not token symbols or a UI label. Then consider:
- Verified current vault balances (distinct principal vs other flows); deposits, unlocks and net flow, participants counted only where evidence permits.
- Distribution amounts and frequency, token denomination, balances versus transfers, and effective observed reward/principal ratio only with complete attribution and coverage. No assumption of guaranteed APY or conversion parity.
- Finalized blocks/slots, time bounds, exact base units and decimals, evidence links, null on incomplete coverage. Reuse independently verified existing monitored contracts where applicable; no new RPC budget before approval.

## P3 — pondSOL

Confirm mint/contract and chain, mint/freeze/update authorities where applicable, and issuance/burn, supply and transfers using finalized records. Do not assume all pondSOL transfers are Pondwater rewards. Verify source-to-destination attribution and avoid double-counting deposits, withdrawals or bridge events.

## P4 — Correlation and integration

Join separate timestamped datasets: public xMiner aggregate progress, reported Spawn vial progress and opening windows, verified Spawn distributions, verified Pondwater lock/unlock and pondSOL flows. Track temporal correlation only; distinguish lag, incomplete sampling, unrelated transfers and independent settlement evidence. No inferred mining-to-Spawn causal mechanism or cross-chain token parity without independent proof. Preserve the separate existing Ethereum settlement tracker and its quota controls. Use an Observatory panel after independent UI integration review, with explicit reported/verified/unknown/stale states, and no modification of Radar critical scoring or Telegram until approved.

Release order: autonomy audit → data-source validation → offline adapter tests → manual bounded research evidence → design review (budgets, alert semantics and data retention) → staged deployment on approval. Do not replace the existing settlement roadmap or claim these modules are already operational.

## Code consolidation gate (2026-12-21)

Read [Technical Debt & Code Consolidation Audit](technical-debt-code-consolidation-2026-12-21.md) before extending the module. Existing Graph main already includes four Spawn and three Pondwater on-chain investigation scripts; reuse and revalidate those scripts and the shared Solana RPC helpers rather than generating redundant scanners. PondSOL market/opportunity research remains separate unless its read-only evidence is validated for reuse. Align heuristic vs confirmed activation labels and profile repeated capture first. This roadmap remains offline, not deployed.
