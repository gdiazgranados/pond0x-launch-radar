# Technical Debt & Code Consolidation — read-only audit

**2026-12-21 CST; freeze until autonomy audit on 22 December.** No deletion, merge, deployment, workflow dispatch, provider call, database query or production state write performed. This is a baseline source/branch inventory, not a completed runtime, security, account-cost, dependency-vulnerability or exhaustive code-review audit.

## Scope and reproducibility

- Radar `main`: `c3428c92a8d81477e8634159cd5b33c6016ad22d` ([tree](https://github.com/gdiazgranados/pond0x-launch-radar/tree/c3428c92a8d81477e8634159cd5b33c6016ad22d)); Graph `main`: `67534dc8f6785c47c026fa6c9f441c62b4081864` ([tree](https://github.com/gdiazgranados/pond0x-blockchain-graph/tree/67534dc8f6785c47c026fa6c9f441c62b4081864)).
- Both recursive Git trees returned untruncated: 1,292 and 321 tracked blobs respectively (1,613 total, includes assets, configuration, data, tests and historical captures). Reviewed 94 selected source/config/document files on those pinned tips, including all seven existing Spawn/Pondwater scripts, relevant capture/read/delivery pipelines and package/workflow definitions. Not all 1,613 contents were read. No scripts were executed and no builds/tests were triggered as part of this read-only audit.
- Branch list: Radar 45, Graph 27 = 72 (includes two `main` branches and `radar-data`). Compared all 69 remaining branches to the pinned main in the corresponding repo. All comparisons returned successfully. For 43 ahead/diverged branches checked exact file-blob equality of the compare's changed paths against the corresponding main tip, not just Git history (squash/equivalent merges may leave divergent commit IDs). Does not prove differences are obsolete. No branch considered safe to delete just from this inventory.
- 26 branches strictly behind main (20 Radar, 6 Graph; all their commits reachable from main), plus 3 divergent audit branches with all compare-changed file blobs identical to current main (2 Radar, 1 Graph). **29 archive candidates**, not deletions. 40 retained for review/active research. Open PR listing: one Radar draft [#111](https://github.com/gdiazgranados/pond0x-launch-radar/pull/111) for `research/xminer-public-bundle-discovery`; no Graph open PRs returned. Confirm closed PR history, external automations, branch-specific deployments, protected refs and owner requirements before archiving any branch; preserve commit pins/tags or another reviewed archive and rollback path. Recheck at execution time.
- `radar-data` is an operational state branch, excluded from code branch cleanup. It is not an obsolete feature branch.

## P0 — trust and operational safety (after autonomy audit)

| Finding / evidence | Decision / acceptance criteria |
| --- | --- |
| Radar `app/page.tsx` getPriorityMode() treats legacy `launchImminent`, `LAUNCH_IMMINENT` or `level=CRITICAL` as “ACTIVATION CONDITIONS MET”. Meanwhile `watcher/lib/activation-decision-engine.js` has independent runtime/distribution/correlation/confidence gates. `watcher/lib/scoring-engine.js` derives CRITICAL from the heuristic tag; `watcher/evidence-observe.js` produces the shared evidence ledger independently. | **REFACTOR first**. Distinguish heuristic candidate, fresh confirmed signal, stale evidence and independent settlement. Do not delete score histories or retune numerical weights without replay. Add regression for CRITICAL heuristic + IDLE/unverified activation, stale snapshot, contradictory evidence and current verified activation. Never infer a date or an imminent launch based only on text/tag changes. Maintain the currently gated delivery behavior; test neutral scoring for lifecycle and settlement. |
| Radar `vercel.json` explicitly limits git deployments to main. Graph main `vercel.json` specifies buildCommand but lacks the same explicit deploymentEnabled rule. | **VERIFY** actual project protection, preview settings, old previews and deployments. Do not assert previews are live/unsafe based on repo alone. Consider equivalent protection after separate approval; preserve build command. |
| Radar `radar.yml`, `chain-intelligence.yml`, `chain-backfill.yml` use the same data writer group. Publish step replaces data via rsync --delete with exclusions; current evidence delivery includes reserve then publish then send. | **KEEP** single-writer and publication safeguards. Separate operational cursors from replaced directories. No new schedule, provider calls, database tables or alert channels until gates passed. Do not merge retired/manual jobs without explicit review. |

## P1 — reuse before new features

| Component | Observed implementation | Decision |
| --- | --- | --- |
| Spawn on-chain | Graph main `scripts/spawn/inspect-spawn-program.ts` (program/upgrade authority), `inspect-spawn-upgrade-authority.ts`, `inspect-spawn-authority-history.ts`, `inspect-spawn-transaction.ts` (parsed transactions). | KEEP/REUSE as existing historical attribution research. Revalidate candidate program/authority and actual instruction/payment semantics using existing shared Solana helpers before new contract discovery. These are analytical scripts, not a verified continuous Spawn settlement feed. |
| Pondwater on-chain | Graph main `scripts/pondwater/find-pondwater-wpond-balance.ts`, `inspect-pondwater-candidate.ts` (account, balance deltas, sampled transactions) and `inspect-wpond-owners.ts`; shared `src/solana/rpc/{program-accounts,signatures,transactions}.ts`. | KEEP/REUSE. Review their historical outputs/assumptions, validate mint, account ownership and current program attribution; don't count a candidate balance as confirmed locked principal nor an unrelated transfer as a reward. Do NOT run these scans now. |
| Spawn UI / roadmap | Radar research `research/ecosystem-lifecycle-monitor`: pure `ecosystem-lifecycle.js` (12 offline tests in prior turn), not a new scraper. Existing infrastructure capture already visits /spawn, /water, /pondsol; `watcher/swap-surface-observation.js` separately visits /swap, `watcher/capture.js` captures site assets and `watcher/route-api-discovery.js` fetches route metadata. | KEEP distinct evidence semantics; REFACTOR shared capture plumbing. Build a narrowly scoped adapter from existing visits only, after public source validation. Reuse normalized observations for reports, not multiple new browsers. Record requests and elapsed time per route before/after, account for collector-specific hydration/work and failure isolation. Never treat missing data as zero. No guaranteed 69-minute window coverage with nominal hourly scheduling. |
| Graph xMiner / blockengine | `src/mining/realtime/pondstream-sample.ts` already hosts valid-progress, identity, session, claim and queue logic. `/api/miners` and `/api/blockengine-dln` both call that sampler through their own paths; live UI attempts refresh every 1 second with in-flight guard, server ordinary sample spans seconds; blockengine uses separate 12-second sample, warm-instance TTL 10 min, separate verification. `/api/private/miners` uses private view and persists permitted aggregates. | KEEP established decoders, REFRACTOR/PROFILE repeated sampling as appropriate. Shared bounded public aggregate, freshness and single-flight/coalescing per safe scope; private authorization/persistence must remain distinct, never cache private payload publicly. No measured redundant calls or savings claimed. |
| wPOND/PNDC reserve and settlement | Graph `src/mining/observatory/cross-chain-reserve.ts`, `/api/cross-chain-reserve` with 10-minute cache and per-panel refresh; separate Radar research Ethereum finalized receiver tracker (41 offline tests in prior turn, earlier bounded live control), Graph research settlement panel. | KEEP distinct reserve/balance vs event evidence; consolidate upstream reads, canonical token/chain/address config and evidence envelopes where semantics match, not by combining amounts or statuses. No proof of xMiner payout or bridge parity. Check actual account budget and current call counts before autonomous scheduler. |
| pondSOL | Existing diverged `pondsol-opportunity-watch` branch contains 89 branch-compare paths involving private bot/market evidence, liquidity, capital accounting, dry/paper simulation and tests. | Preserve separately; inspect identity and read-only utility reuse with owner. It is not proof of Pondwater/pondSOL rewards or an approved execution path. No wholesale merge of branch or trading automation. |
| Storage | Graph `src/db/read-graph.ts` prefers consolidated Ethereum DB and falls back to historical snapshot; database-only legacy compatibility path exists. `src/db/multichain-read.ts` uses consolidated Solana and Ethereum reader. Radar reads remote radar-data; checked-in research baseline `public/data/clear-intelligence.json` is explicitly imported as fallback. | KEEP fallback, current evidence and freshness flags; REFACTOR only after equivalence and scoped DB availability tests. No new Supabase project, no deletion of historical data or access boundary. |
| Cross-app schema | Shared route list appears in Radar `watcher/lib/infrastructure-drift.js` and Graph `src/mining/observatory/evidence.ts`. Graph validates source age while Radar validates public aggregate. Identical navigation CSS blob; navigation TSX has similar but distinct links; authorization files differ. | REFACTOR shared versioned **evidence contract** and generated route manifest with contract tests; don't unify security policy blindly. Prefer one owner per data product and read-only aggregate from other app. Do not add a third app, duplicate collectors or a new DB. |

## P2 — cleanup candidates and quality gates

1. **DEPRECATE duplicate disabled alert shims**: `watcher/notify.js` and `watcher/chain-notify.js` have identical Git blobs and only print “Legacy Telegram sender disabled”. Keep compatibility until all package/workflow/manual/external references are checked. The canonical evidence-observe + evidence-delivery path stays; `watcher/package.json` still exposes `alerts: node notify.js`. Deprecate command explicitly, never re-enable the old sender. One-time Telegram delivery workflow remains manual operational evidence; verify receipt and dependencies before retirement.
2. **REMOVE/REPAIR missing entry points**: Radar root `radar:demo` points at missing `watcher/use-demo.js`; watcher `main: index.js` has no corresponding `watcher/index.js`. Graph package also points at missing root `index.js`. Both Radar Next configs (`next.config.js` and `next.config.ts`) are empty-equivalent; keep one after successful build. Validate all package script and workflow references in CI.
3. **REFACTOR quality gates**: Graph root `npm test` is the placeholder that exits 1; actual `verify:pondstream`, `verify:private-access`, `verify:consolidated-graph` subsets are in web:build. `arena-bounds.test.mjs` and `node-measurements.test.mjs` are not explicitly listed by current package scripts. Add a complete deterministic offline test command (including these) independent of network. Graph's web:build conditionally runs live DB connectivity checks when scoped credentials exist; separate intentional live gates from deterministic tests rather than weakening either. Radar CI current check already includes watcher and private quality globs; preserve.
4. **ARCHIVE historical snapshot payloads, not evidence**: Radar main contains 1,035 tracked files across 15 March 2026 snapshot directories: `watcher/snapshots/` 966 files / 114,653,889 bytes and root `snapshots/` 69 / 8,197,135 bytes. Total 122,851,024 logical bytes (~122.85 MB); 112 distinct Git blobs total 10,967,636 bytes. This is tree/checkout logical size, not Git pack storage or measured billing; Git already deduplicates blobs. The two roots may be historical evidence for replay/retention/baselines. Existing `snapshot-retention-policy.js`, `snapshot-compaction.js`, `prune-snapshots.js` and `historical-evidence-archive.js` are referenced by scheduled workflow; not obsolete. Audit historical references, reproducible replay, exact hashes/manifests and tested recovery before exporting or removing any payload. Preserve historical control and state branch. No history rewrite or git garbage collection.
5. **ARCHIVE branches selectively**: see appendix. Strictly behind or identical changed blobs = candidates, not permission to delete. Retain non-equivalent diffs for review, especially private execution/market research, draft public-bundle PR and active two settlement + lifecycle branches. A branch diverging from main can be superseded or contain unique work. Do not merge old features in bulk. Use existing lifecycle research branch for this report rather than adding an additional audit branch.

## Target ownership and rollout

One shared data collection architecture, two deployables: **Radar** owns scheduled public site capture, historical state, verified bounded on-chain settlement, scoring/evidence and delivery. **Graph/Observatory** owns graph queries and attribution/decoding, public real-time PondStream aggregate and presentation; share source contracts across both without exposing private data. Reuse existing Graph historical Spawn/Pondwater work, then add UI trend from same Radar sweep. Shared source IDs, timestamp/coverage/uncertainty, explicit public vs private boundaries; data store and provider quota independently controlled. Keeping two legitimate deployments is not duplication by itself.

After the autonomy audit: (1) establish accepted baseline of read freshness, independent evidence, and delivery; (2) separate UI heuristic from confirmed activation and improve offline tests; (3) archive confirmed redundant branches and compatibility shims in small reviewed batches; (4) profile/consolidate duplicated public capture and sampling; (5) validate public Spawn and reuse existing attribution scripts, review settlement persistence; (6) dry-run historical archive + restore; (7) staged integration with before/after comparisons. Rollback = pinned known-good commits and state backups; no destructive changes without separate authorization. No changes to production before audit. Measure actual runner duration, HTTP/RPC/WS counts, database operations and provider budget only with an approved measurement plan; no cost savings claimed yet.

## Appendix — full branch decisions (pinned comparisons)

Archives = candidates conditioned on dependency/deployment/automation checks and explicit deletion approval. Ahead/behind counts are relative to the pinned main; matches = compare-changed paths with same exact blob on current main, including paths absent at both tips if applicable. No equivalence claimed for the unchanged portions of a branch or semantic equivalence of modified files.


### gdiazgranados/pond0x-launch-radar

| Branch | Tip | Ahead / behind | Same / changed paths | Decision |
|---|---|---:|---:|---|
| `audit/2026-12-21-freshness` | `53e775855c74` | 1 / 2 | 3 / 3 | ARCHIVE candidate — identical delta |
| `audit/2026-12-21-observability` | `11b9d15fbef0` | 1 / 1 | 15 / 15 | ARCHIVE candidate — identical delta |
| `codex/blockengine-hourly-evidence` | `42a5f5fb72f7` | 0 / 6 | — | ARCHIVE candidate — ancestor |
| `codex/dln-destination-classification` | `33a5dfda7504` | 0 / 4 | — | ARCHIVE candidate — ancestor |
| `codex/evidence-freshness-and-endpoint-confirmation` | `e69478ac81d4` | 1 / 10 | 1 / 5 | KEEP pending diff review |
| `codex/evidence-telegram-reactivation` | `10b4043ac07d` | 1 / 11 | 5 / 15 | KEEP pending diff review |
| `codex/miner-version-monitor-v32` | `397601f148c1` | 1 / 3 | 2 / 6 | KEEP pending diff review |
| `codex/radar-dashboard-freshness` | `45b9a562c0da` | 2 / 9 | 2 / 7 | KEEP pending diff review |
| `codex/radar-public-xminer-progress` | `56bf8cfb1da6` | 1 / 8 | 3 / 8 | KEEP pending diff review |
| `cross-chain-reactivation-alerts` | `f292eafa2fd9` | 1 / 13 | 3 / 4 | KEEP pending diff review |
| `feat/infrastructure-drift-monitor` | `527e5a51a00b` | 3 / 18 | 3 / 13 | KEEP pending diff review |
| `feat/max-trending-opportunity-pipeline` | `a1dd8ddd803d` | 130 / 24 | 0 / 59 | KEEP pending diff review |
| `feat/network-intelligence` | `eeb4eee866f7` | 1 / 16 | 2 / 7 | KEEP pending diff review |
| `feat/peer-traffic-history` | `ecc1651bdc31` | 1 / 17 | 0 / 5 | KEEP pending diff review |
| `feat/pond0x-portal-native-executor` | `33cec4d7689a` | 2 / 24 | 0 / 10 | KEEP pending diff review |
| `feat/private-auth-foundation` | `f46b79764599` | 0 / 112 | — | ARCHIVE candidate — ancestor |
| `feat/private-market-evidence-adapter` | `bebab0131d3e` | 0 / 97 | — | ARCHIVE candidate — ancestor |
| `feat/private-protected-pond0x-executor` | `51ef12a9ae1a` | 7 / 37 | 1 / 6 | KEEP pending diff review |
| `feat/private-quote-evaluation-pipeline` | `9ab0b537c593` | 0 / 82 | — | ARCHIVE candidate — ancestor |
| `feat/private-read-only-quote-clients` | `9088c6c3e955` | 0 / 88 | — | ARCHIVE candidate — ancestor |
| `feat/private-round-trip-quotes` | `99ec204f1b42` | 0 / 87 | — | ARCHIVE candidate — ancestor |
| `feat/private-shadow-candidate-pipeline` | `740b64b40dbb` | 0 / 67 | — | ARCHIVE candidate — ancestor |
| `feat/private-shadow-portfolio-core` | `0aba62c0e1ee` | 0 / 106 | — | ARCHIVE candidate — ancestor |
| `feat/private-shadow-portfolio-evaluation` | `408aa73b4e96` | 0 / 102 | — | ARCHIVE candidate — ancestor |
| `feat/private-shadow-portfolio-persistence` | `4534d6a899e1` | 0 / 64 | — | ARCHIVE candidate — ancestor |
| `feat/private-shadow-simulation-coordinator` | `16827696a27b` | 0 / 61 | — | ARCHIVE candidate — ancestor |
| `feat/private-size-aware-quotes` | `59ae6ee92f40` | 0 / 91 | — | ARCHIVE candidate — ancestor |
| `feat/private-wpond-exit-quote-preparer` | `dc0a8f4ef8b9` | 9 / 52 | 4 / 5 | KEEP pending diff review |
| `feat/radar-indicators-qa` | `51fb2e34b250` | 0 / 176 | — | ARCHIVE candidate — ancestor |
| `feat/swap-detail-observation` | `f75d533ef174` | 0 / 170 | — | ARCHIVE candidate — ancestor |
| `feat/swap-surface-observation` | `1da7edda4cb6` | 0 / 174 | — | ARCHIVE candidate — ancestor |
| `feat/token-market-trend-intelligence` | `ba455a8e2d42` | 0 / 129 | — | ARCHIVE candidate — ancestor |
| `fix/chain-alert-sweep-window` | `dec265238e73` | 0 / 178 | — | ARCHIVE candidate — ancestor |
| `fix/onchain-contract-private-boundary` | `5ee9c6c2b08c` | 0 / 126 | — | ARCHIVE candidate — ancestor |
| `fix/radar-cache-quality-gate` | `5d15feed6440` | 1 / 19 | 0 / 1 | KEEP pending diff review |
| `fix/radar-full-width-panels-20261218` | `b5f09ec0f299` | 1 / 15 | 0 / 1 | KEEP pending diff review |
| `fix/radar-origin-transfer` | `014852d8049d` | 0 / 74 | — | ARCHIVE candidate — ancestor |
| `main` | `c3428c92a8d8` | — | — | KEEP production |
| `pondsol-opportunity-watch` | `978d169226ab` | 29 / 21 | 0 / 89 | KEEP pending diff review |
| `radar-data` | `324d73af7baf` | — | — | KEEP operational data |
| `refactor/radar-cleanup` | `5eed96163a0b` | 1 / 809 | 0 / 5 | KEEP pending diff review |
| `research/ecosystem-lifecycle-monitor` | `92af7d5014bb` | 1 / 0 | 0 / 3 | KEEP research / review before integration |
| `research/mining-settlement-intelligence` | `40470388b70b` | 12 / 0 | 0 / 14 | KEEP research / review before integration |
| `research/xminer-public-bundle-discovery` | `bf73f935ef7d` | 5 / 17 | 0 / 4 | KEEP research / review before integration |
| `telegram-delivery-test` | `d87fb90de153` | 1 / 12 | 1 / 2 | KEEP pending diff review |

### gdiazgranados/pond0x-blockchain-graph

| Branch | Tip | Ahead / behind | Same / changed paths | Decision |
|---|---|---:|---:|---|
| `audit/2026-12-21-freshness` | `aa1522bdcf20` | 1 / 1 | 3 / 3 | ARCHIVE candidate — identical delta |
| `codex/blockengine-dln-corroboration` | `31bed18a0cac` | 0 / 4 | — | ARCHIVE candidate — ancestor |
| `codex/dln-destination-classification` | `0a3ff659ed8b` | 0 / 2 | — | ARCHIVE candidate — ancestor |
| `codex/dln-historical-evidence` | `341ae65ffe64` | 0 / 7 | — | ARCHIVE candidate — ancestor |
| `codex/xminer-session-correlation` | `981c57f3c475` | 2 / 12 | 0 / 4 | KEEP pending diff review |
| `codex/xminer-sid-queue-evidence` | `ef4a91251a2c` | 0 / 10 | — | ARCHIVE candidate — ancestor |
| `codex/xminer-valid-progress` | `e94f7b58f6f0` | 1 / 13 | 2 / 12 | KEEP pending diff review |
| `feat/claim-queue-intelligence-20261218` | `c9a21f7d7290` | 7 / 23 | 1 / 7 | KEEP pending diff review |
| `feat/claim-signature-correlation-20261218` | `8501c7968be6` | 6 / 21 | 1 / 6 | KEEP pending diff review |
| `feat/consolidated-graph-reader-20261218` | `661a9f89f8d3` | 5 / 18 | 9 / 10 | KEEP pending diff review |
| `feat/flat-peer-traffic-visibility` | `a44a17056cd7` | 1 / 26 | 1 / 9 | KEEP pending diff review |
| `feat/helius-history-backfill` | `7c340e5a03a9` | 17 / 80 | 2 / 5 | KEEP pending diff review |
| `feat/miner-coverage-diagnostics` | `12d9cc503dac` | 1 / 28 | 0 / 9 | KEEP pending diff review |
| `feat/mining-session-tracker` | `cfb3727448f5` | 9 / 19 | 2 / 9 | KEEP pending diff review |
| `feat/observatory-2-network-evidence` | `c747e7c60123` | 1 / 25 | 0 / 8 | KEEP pending diff review |
| `feat/peer-shape-discovery` | `74fdf7e47746` | 1 / 27 | 0 / 7 | KEEP pending diff review |
| `feat/private-research-access` | `d6d1842667b6` | 0 / 30 | — | ARCHIVE candidate — ancestor |
| `feat/solana-entity-discovery` | `a62baa2ba1e4` | 7 / 90 | 1 / 3 | KEEP pending diff review |
| `feat/unsigned-claim-transition-20261218` | `7b6d0efd2d43` | 4 / 20 | 2 / 4 | KEEP pending diff review |
| `feature/cross-chain-reserve-monitor` | `4359e06b4a26` | 1 / 15 | 2 / 8 | KEEP pending diff review |
| `fix/squads-optional-rent-collector` | `10b8e70ab28c` | 0 / 34 | — | ARCHIVE candidate — ancestor |
| `main` | `67534dc8f678` | — | — | KEEP production |
| `observatory-wormhole-distributor` | `8ab104cda994` | 1 / 14 | 2 / 4 | KEEP pending diff review |
| `private-miner-observation-history` | `701b9697e8f6` | 1 / 17 | 5 / 13 | KEEP pending diff review |
| `research/miner-identity-resolver` | `bc1d7c877858` | 1 / 24 | 0 / 10 | KEEP research / review before integration |
| `research/mining-settlement-intelligence` | `acd458c7838b` | 1 / 0 | 0 / 5 | KEEP research / review before integration |
| `xminer-observatory-3-protocol` | `fa464b5555d4` | 1 / 16 | 6 / 15 | KEEP pending diff review |
