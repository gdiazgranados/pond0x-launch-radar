# Pond0x infrastructure continuity audit — 2026-12-18

## Initial evidence (CDMX, UTC-6)
- Dec 17 19:35:40: historical score 14, build fingerprint identifier 1797537537424.
- Dec 17 20:35:41: historical score 146, BUNDLE_SURFACE_DRIFT; identifier changed to 1797560121942.
- Dec 18 02:36:33: score 142, BUNDLE_SURFACE_DRIFT; identifier changed from 1797571855118 to 1797580495959.
- Dec 18 08:36:41: score 39.75, MEDIUM, 111 captured responses; 88 first-party responses; 6 first-party API responses. The newest historical evidence and latest.json agree.
- Dec 18 08:43:32–08:43:59: five production Observatory samples, 0 recognized miners / 0 signals; subscription status IDLE. Public Mining showed xMiner v3.1 and required a Solana wallet.
- Dashboard headline displayed previous evening's score 146 while the heartbeat and historical tape were current.

Source: radar-data/data/history.json and latest.json, retained snapshot 2026-12-18_143613; production UI and Vercel runtime logs. The two earlier raw snapshot directories were unavailable at review time, so the historic comparison uses the producer's retained feature-evidence records. No structural API-response drift was recorded in those selected sweeps. These observations are NOT a confirmed migration, launch, or proof that nobody is mining.

## Changes
1. Read-only hourly captures of nine current public routes, using independent browser contexts with no wallet/session/credential inputs. Route observations contain sanitized API route templates and WebSocket origins, not request bodies, frame contents or wallet identifiers. An origin change is not automatically a backend migration.
2. Compare only successful, comparable public captures. A failed or gated observation never proves a service has disappeared. First run creates a baseline; future runs compare with prior report.
3. Observe the public graph API once per sweep and retain only status, timing and aggregate miner-signal fields. Three recent confirmed-subscription sweeps with zero recognized events create a warning candidate, not a claim about total active miners.
4. Carry independently reported wPOND distributor activity as context (with a freshness/coverage check). It is NOT a miner-activation or program-migration attribution. Program/transaction-level validation remains separate.
5. Preserve the existing shared CDN and upstream cache policy, including uncached history. Select the newest valid full snapshot from canonical latest/history, label inconsistency and independently check displayed snapshot freshness rather than trusting heartbeat alone.
6. Report is published alongside radar-data and displayed by the dashboard. Alert candidates stay observation-only; no Telegram dispatch or production alert policy changes in this PR.

## Validation and rollout
- Existing hourly workflow invokes the collector after chain intelligence; the step is bounded to three minutes, non-blocking, and does not affect scoring or launch alerts.
- First successful post-merge sweep is required for a real nine-route comparison. Confirm route coverage, then compare the second sweep.
- Inspect the Observatory's diagnostic counters after its companion PR is released. If peer broadcasts are present but no recognized schema, obtain redacted schema evidence from public traffic and implement a verified decoder; do not guess alternate channels or credentials.
- Validate CI and preview before merging; avoid changing production PONDSTREAM_WS_URL until a legitimate public source and message contract are confirmed.
- No wallet connection, mining activation, on-chain transaction or new Telegram notification is performed.

A separate pull-request workflow, Infrastructure Preview (read-only), runs the public
collector with read-only GitHub permissions, no repository data publishing and no
wallet authentication. It retains the sanitized report for seven days to support
review before enabling the production hourly collector.

## Flat peer traffic discovery (2026-12-18 09:26 CDMX)
Production Observatory samples include flat peer messages that do not match
the nested miner identity/hash decoder. At 09:26 a sample reported 19 such
messages (10 with a signature field) and an upstream peers value of 1,463.
The public xMiner v3.1 client references the peersx channel, field peers, and
peer_hash_validation; the mining session endpoint is gated by a signed client
flow. The upstream peers field must not be interpreted as active miners.
The new hourly Radar observation retains a validated aggregate and up to 48
recent samples (within seven days). Missing/stale/invalid values are not
imputed and no signatures, payloads, wallet addresses or identifiers are saved.
The reported counter is score-neutral, observational, and does not trigger new
Telegram messages. The research-only public bundle workflow is separate.

## Network Intelligence (phase 2)
- Retain independent evidence of current subscription connectivity, recognized
  miner signals, and tracked Solana wPOND distributor transfers in five-minute and
  one-hour windows. A true covered zero is distinct from missing/stale data.
- Compare only disjoint reported counter intervals (overlapping intervals are
  ambiguous); require three comparisons to describe a direction pattern,
  without assuming an active-peer count or cumulative-counter definition.
- Require complete, healthy distributor coverage and observations within two
  minutes before presenting temporal co-observation. A matched observation does
  not establish miner activity, reward attribution, causality, or migration.
- Preserve up to 48 sanitized, deduplicated aligned samples over seven days.
  The dashboard flags stale reports; no changes to scores, alert dispatch,
  wallet flows, or upstream subscriptions.

### Public xMiner progress (Dec 19, 2026)
A fresh acknowledged Observatory sample may report bounded `diagnostics.validProgress`. The watcher keeps only validated counters; public progress prevents a false legacy-decoder silence warning but does not count miners, authenticate work, establish chain identity, or verify rewards. SID/SIG exact tuple comparisons are sample-local candidates, not identity proofs. The existing scheduled sweep and delivery policy are unchanged; no new Telegram alert or RPC request is generated. Legacy recognized miner counts remain separate. Stale or malformed aggregates are not accepted as public progress evidence.

## Blockengine / DLN observation

The existing hourly infrastructure sweep makes one bounded read-only request to the Observatory's /api/blockengine-dln diagnostic. It stores only validated aggregate `blockengineCapture` in the existing infrastructure-drift report: latest sample, first/last observed nonempty queue, first/last DLN API match, and a distinct unavailable/no pool frame/empty/nonempty state. Historic positive observations survive empty or failed subsequent sweeps; no raw transaction, identity, amount, wallet or session fields are stored. Missing/stale data never becomes zero, and a nonempty queue does not itself establish a DLN order. A DLN match corroborates the order in the DLN index, not independent chain finality or a mining payout. No additional scheduled workflow, alert, Supabase usage, or credentials. The existing hourly sampling may miss activity between sweeps; the first captured event is not necessarily the first event that occurred.

The capture now preserves optional native/unknown row-shape counters and the API-corroborated requested destination asset from the Observatory's exact contract/mint allowlist. Older stored observations without a row-shape breakdown remain unknown, not zero. Native upstream `warped` and `eth` are labels only, not independently attributed tokens or chains. No new lookup is made by the Radar.

## xMiner version monitor (2026-12-21)

The existing hourly logged-out mining route observation passively reads same-origin,
content-addressed Next.js script responses in memory. A version-bearing bundle must
agree with the rendered xMiner label. It also recognizes a strictly scoped static
session-provider candidate (session route, SID, SIG). Only public asset paths in
the allowlist, SHA-256 byte fingerprints, size, fixed textual marker names, and
a uniquely observed bounded numeric worker initialization profile are retained.
No full source text, arbitrary values, query strings, credentials, live wallet
sessions, requests to authenticated APIs, or worker execution are introduced.
The worker profile is static source evidence, not effective server parameters;
comparison coverage does not include a worker script that is never ordinarily
loaded on logged-out navigation. General site bundles without miner-specific
evidence do not influence this monitor.

A complete comparable capture establishes the starting baseline; identical
revisions update the last-observed time rather than adding rows. A changed
displayed version or bundle fingerprint adds a revision, even when the version
label is unchanged or a previous revision returns. Changes report added/removed
bundle fingerprints, fixed markers and the optional static worker profile.
Different version-label bundles, failed or out-of-bounds eligible script reads,
missing displayed label or missing matching implementation are incomplete and
cannot overwrite the last complete baseline. A missing marker is not proof
that a behavior has disappeared. The dashboard separates latest attempt and last
complete revision; old positive observations survive failed/empty sweeps. Keep
up to 64 consecutive distinct revisions in the existing infrastructure-drift
JSON on radar-data. The timestamp is the first matching observed sweep, not the
release time. No attempt to reconstruct unavailable historical 3.1 source;
3.2 becomes the first automated baseline only after a successful capture.
No new cron, database, billing plan, credentials, score changes or Telegram
dispatch. Existing publication, cache, read freshness and alert logic are unchanged.

### Public mining progress history
`publicMiningProgressHistory` retains up to 168 bounded sweep samples, for at most seven days, in the existing infrastructure report. Complete and truncated samples retain only aggregate valid-frame/status counts; unavailable samples use null, not zero. Identical cached observations are deduplicated. No wallet/session IDs, raw frames, additional DB writes, extra polls, or inferred payouts are retained. Samples are not continuous coverage; manual and delayed sweeps may leave gaps.
