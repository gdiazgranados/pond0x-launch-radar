# Historical integrity experiment (not deployed)

Base: experiment/xminer-rewards-intelligence, files retrieved from GitHub.
No workflow, dependency, Launch Score, Telegram, or production configuration change. This branch includes temporary Preview isolation and must not be merged as-is.

- The 10-snapshot target is soft. Missing exact decision archive, missing core files, an absent published Git reference, or byte/tree mismatch protects the snapshot.
- Destructive compaction is disabled. Guarded whole-tree pruning requires the local tree to match the previously published origin/radar-data tree, including every file. The index stores a commit/path and SHA-256 digest of the current local tree. It does not prove completeness of a snapshot already compacted before this experiment.
- Published Git history must not be rewritten. A recovery entry is not an independent backup. Before production, test real fetch/recovery using a fresh shallow checkout and validate index publication and restoration.
- Existing daily/monthly summaries are protected against a rebuild with smaller observed span/count. This is a conservative guard, not a proof of exact daily coverage; reconcile older partial summaries from canonical exact sweep evidence later.
- The existing immutable evidence-sweeps record receives the matching exact decision row, allowlisted fresh mining counts, and a complete public revision pointer. Histories with missing coverage remain null. No new subscriptions or API calls.
- No historical backfill performed. The next steps are inventory/reconciliation (using read-only prior Git commits), integration replay, build/regression and measured time/storage comparison. Protected snapshots may exceed ten; do not impose a destructive hard limit without verified recovery and approval.

Local test:
  node --test watcher/tests/historical-integrity.test.js

Run the full repository tests and both Preview-only builds only after installing the original locked dependencies and independently verifying isolation. Never run production scripts on a real data branch during testing.

## Read-only historical inventory (27 December 2026)

Seven early records were located in `public/data/latest.json` at the following immutable commits. These predate the earliest dated row in the sampled current history (26 March); the old schema does not establish miner or infrastructure state. Git blob identifiers below are Git object IDs, not SHA-256 fingerprints. No backfill, schedule, or remote write was performed.

| UTC generatedAt | Snapshot ID | Commit | Git blob | Score |
|---|---|---|---|---|
| 2026-03-17T18:13:08.330Z | 2026-03-17_121304 | [6109d2b84747](https://github.com/gdiazgranados/pond0x-launch-radar/blob/6109d2b847478e58b22b61b19f1e6f086e1060b8/public/data/latest.json) | `ad7f29b671716108bb639fb0703de6cb1bd94b3f` | 0 |
| 2026-03-17T18:19:01.513Z | 2026-03-17_121857 | [8d1859330fe9](https://github.com/gdiazgranados/pond0x-launch-radar/blob/8d1859330fe919adf3d9a0fc1386e406d17b54e5/public/data/latest.json) | `fa239119845685123749aa90106d6be24ba96fe3` | 0 |
| 2026-03-17T19:24:29.054Z | 2026-03-17_132418 | [e1a1498b126f](https://github.com/gdiazgranados/pond0x-launch-radar/blob/e1a1498b126fcc21a40eb404ef8872150871ae00/public/data/latest.json) | `21351af69e223f33463e1ec3bf7935f1ec14ea13` | 0 |
| 2026-03-18T00:54:50.768Z | 2026-03-17_185444 | [8396c4de00fc](https://github.com/gdiazgranados/pond0x-launch-radar/blob/8396c4de00fc4440f04a16913bca9b9c573fdb86/public/data/latest.json) | `ed1a437f0f289c33921b6db3404aaf1c3bd5001c` | 0 |
| 2026-03-19T22:58:11.219Z | 2026-03-19_165806 | [b4d0865194ba](https://github.com/gdiazgranados/pond0x-launch-radar/blob/b4d0865194ba50ad87ef873e194979d093b72885/public/data/latest.json) | `f5810cda6bc6900d1b0b03963e7d1a54d34fc969` | 0 |
| 2026-03-19T23:29:08.253Z | 2026-03-19_172901 | [14f8d921765b](https://github.com/gdiazgranados/pond0x-launch-radar/blob/14f8d921765bea1f146a4bb1b4567871fa37b0ed/public/data/latest.json) | `c67c023d228293fc030edd971ae4cb8d8d3ba642` | 0 |
| 2026-03-21T00:45:49.125Z | 2026-03-21_004546 | [1098ca8698fe](https://github.com/gdiazgranados/pond0x-launch-radar/blob/1098ca8698fe0a8ba565c7325f84c9195cd2f6e3/public/data/latest.json) | `6b535fd3cc5efc829ead7e354d80c190e642e123` | 0 |

Schema: `id, added, changed, signals, score, level, note, generatedAt`.

## Validation, iteration 2

Installed the watcher lockfile locally without running package lifecycle scripts. A missing miner-monitor input exposed an undefined timestamp comparison; fixed it and added a regression test. Selected tests: 42 existing tests in evidence events, infrastructure drift, miner-version monitor and rewards intelligence, seven new unit tests, two new integration tests using a temporary Git repository. Integration exercises actual compaction, dry-run/apply pruning and historical rollups. Full repository build and hosted previews remain unverified; no production access or deployment.

## Iteration 3: offline experimental intelligence and full Radar unit suites

Source baseline: `b83f70d1cc8afaf7a1005da6eab8b00565ed8b63` on the existing experimental branch. The connector enumerated 1,333 blobs with no truncation; 278 selected text files were recovered with their Git blob identities verified, excluding bulk snapshots and some non-code resources. Original root and watcher lockfiles installed locally with lifecycle scripts disabled.

The baseline has 15 historical snapshot directories with 1,035 file references, 112 unique blob identities, 122,851,024 logical bytes, 10,967,636 unique blob bytes. This is logical duplication, not Git storage billing or measured cost savings. All 15 have HTML, manifest and URLs; no api.json was present, so do not label them complete under the current schema. Preserve and index the old schema without inventing missing fields.

The offline command (no remote reads/writes or collection):
```sh
node watcher/experimental-revision-intelligence.js watcher/fixtures/revision-intelligence-20261227.json
```

Fixture contains the three public immutable alert records, corresponding archived revision metadata and the relevant public route summary from radar-data commit `1891c379b1c50239d334d31a0d1ed7fc7d7b3dfc`. Source paths: `data/evidence-events/{eventId}.json` and `data/infrastructure-drift.json`. Analysis validates revision aggregate SHA-256 from sorted path/fingerprint tuples; it does not claim to re-hash unavailable raw bundle bytes. Metadata roles and fixed markers are the collector's archived observations. Two verified edges, 1 and 2 replacements respectively, one dependency transition, two time-window relationships (one overlap and one boundary touch). No recorded static indicator delta; not proof of semantic equivalence or backend behavior.

The offline module reuses the existing public asset path validator and UI dependency coverage evaluator. It never modifies Launch Score, event eligibility, Telegram, or runtime state. It does not issue RPC requests or call the rewardpool endpoint. Cross-chain data is not consumed by this experiment. No new graph API, database table, subscription or repository is needed. Future cross-chain correlation should use finalized independently dated observations, explicitly mark missing/stale sources, and never join private miner identifiers. No production integration performed.

Validation: all 262 Radar tests and 112 private tests passed locally (374 total); TypeScript no-emit passed. Original Turbopack build blocked by Google Fonts network. No hosted preview has been created. A local build with a font test double is diagnostic only and not proof of production build parity.
The alternate local webpack diagnostic build using a packaged font test double compiled successfully, completed TypeScript, and generated all 10 static-page tasks. No font substitution is included in the patch. The normal Turbopack build and deployment parity remain unverified.

## Iteration 4: local, opt-in isolated preview

The existing `/rewards-preview` route now optionally renders the historical fixture through the real offline interpretation function. It requires both `VERCEL_ENV=preview` and `POND0X_OFFLINE_PREVIEW=1` for the historical panel. The original synthetic preview stays available in Preview when the opt-in is unset. The route is dynamic and returns 404 outside Preview; it does not call an external API. The common calibration refresh mount and analytics component are excluded from this exact preview route only. No new route, workflow, API calls, subscriptions or database writes.

At this iteration the existing branch and its deployment restrictions were inspected read-only; no hosted build or remote write was performed.

Local diagnostic webpack build (packaged font test double, no live data base), TypeScript, and three HTTP smoke cases: opted-in Preview shows archived evidence; opt-out shows only existing synthetic fixture; simulated production responds 404 even if opted in. Zero requests arrived at the isolated upstream fixture server across the three SSR cases. The existing statistics navigation guard was kept intact after a source assertion flagged its combined condition; 262 watcher tests and 112 private tests passed. Browser hydration/responsive regression remains unverified: local Chromium wrapper points to an unavailable binary. No browser was installed or external Vercel/GitHub Actions job triggered.

To repeat locally using an already installed, verified build environment:
```sh
# Build with this local-only fixture address (font test double is environment-specific).
NEXT_PUBLIC_RADAR_DATA_BASE=http://127.0.0.1:3188/data NEXT_TELEMETRY_DISABLED=1 VERCEL_ENV=preview POND0X_OFFLINE_PREVIEW=1 npm run build
node scripts/quality/offline-preview-smoke.mjs
```
Normal Turbopack build parity, hydrated browser tests, and hosted deployment are still gates. Do not enable a hosted preview against inherited live data solely to test this offline feature. No production, Telegram, Launch Score, or access settings changed.

## Iteration 5: browser validation completed, local Turbopack build

The original Playwright browser CDN returned HTTP 403. An ephemeral, separately installed `@sparticuz/chromium@147.0.2` supplied Chromium 147.0.7727.0; no repository dependency or lockfile changed. Playwright's locked default browser was 145, so this is a compatible local diagnostic, not exact browser-version parity. The browser run found a real horizontal overflow at 320px caused by a long static-indicator label in the new historical panel; corrected with word wrapping on two preview-only text rows (no hidden horizontal clipping).

The new `scripts/quality/offline-preview-browser.mjs` passed at 320, 390, 768, 1280 and 1812px, including no internal overflow in the historical section. There were no attempted app API, Analytics, or external-origin requests, no fixture-server reads, and no unhandled browser errors across these five local page loads. The existing Radar UX smoke passed all five dashboard widths and all five statistics widths, historical timestamp/navigation, stale/absent behavior, and synthetic passport no-network/no-storage checks. Only the executable path was adapted in a scratch copy of the original browser test.

The configured Next.js Turbopack production-mode build also completed when the Google Fonts CSS response was substituted with a local fixture; the original external font retrieval remains blocked. This is a local diagnostic and not identical to Vercel's remote build. Re-ran both browser suites and all three HTTP isolation scenarios successfully on the Turbopack output. The font fixture and alternate Chromium install are not part of the patch. The normal remote build and exact locked Chromium remain untested.

GitHub repository metadata confirms that Launch Radar is public; pushing the experiment would publish the patch. No remote branch, build, deployment, secret, project configuration, production, Launch Score, or Telegram changes were made. A hosted preview is not required for the tested local functionality; it would require explicit authorization to consume the existing build allocation, and a verified isolated data source/route policy. Publication requires explicit approval.


## Iteration 6: branch-level isolation for one authorized Preview attempt

This experimental branch serves only the exact /rewards-preview page and static assets. The historical fixture is enabled by default only in Preview; the original synthetic fixture is available via an explicit local opt-out. The branch config redirects other paths, blocks API, event and authentication data paths before upstream reads, and disables remote image optimization. The page returns 404 outside Preview. These branch-only restrictions are intentional and must be removed in a separately reviewed integration before any merge to main. The source Vercel configuration explicitly disables automatic deployments of this branch, so an intentional Preview can be requested separately without enabling automatic builds.

Local Turbopack diagnostic build (font test double), HTTP smoke and hydrated browser checks at five widths passed with no upstream requests. Production deployment, live credentials, actual archive pruning, and runtime collection are not part of this experiment. Historical fixture evidence remains observational, not proof of payouts or backend operation.
