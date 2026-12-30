# Miner Cohort Intelligence — offline public-chain experiment

This independent experiment selects recurring HashBoost payers from public Solana evidence; a payer is not necessarily a currently running miner. It complements, but does not bypass, the voluntary Claim Priority experiment. No wallet-specific web endpoint is queried, no data is collected automatically, and output is aggregate only. No production route, Vercel configuration, Launch Score, Telegram, job, dependency or secret change.

## Local replay

```sh
node watcher/lib/miner-cohort-experiment.js /local/rpc-evidence.json /local/cross-chain-reactivation.json
node --test watcher/tests/miner-cohort-experiment.test.js
```

Use trusted local finalized Solana-mainnet public RPC responses. The first input JSON has a UTC ISO millisecond `cutoff` (freeze the selection before an outcome), `checkedAt` (bounded evidence horizon), and `records` array (max 3,000). Each record has `network: "solana-mainnet"`, `ref` (complete getSignaturesForAddress row), and `transaction` (complete getTransaction JSON-parsed result, not its RPC envelope). Capture the true UTC times, not inferred historical snapshot times. The second input is a trusted copied Radar chain-state JSON conforming to the version-1 rewardsClaims external distributor SPL account evidence schema. The replay validates structural consistency and deduplicates/conflict-rejects; it cannot independently authenticate the provenance of supplied RPC data or guarantee completeness.

Do not publish or commit raw records or local input files. No private wallet identities, owner-provided health values, signatures, or raw addresses appear in the aggregate output. For future collection, bound RPC cost and coverage, track missing data, and obtain separate approval before enabling any automatic job.

## Selection and inference

- Exact successful finalized transaction with matching signature, slot, blockTime, expected memo and direct positive SOL System Program transfer to the tracked public protocol wallet from a signer. Treat activation payments separately from HashBoost. Exclude ambiguous, malformed or conflicting evidence; a finalized reference is required.
- Freeze a **24-hour maximal lookback** at the cutoff, rank by recurring payment count (at least 2), then SOL, then deterministic address tie-break. Select at most 20. This is an experimental sampling rule, not a claim score, and the supplied evidence may cover only part of the window.
- For each verified external distribution row, match same wallet and strictly earlier chain timestamp AND slot; never infer historical health or priority. Count distinct recipients with evidence, not repeated transfer instructions as distinct people.
- Post-cutoff transfer observations are kept separate from selection. Missing historical activity is not inactivity; zero observed post-cutoff rows is not proof no distribution occurred. Do not infer payout rates, claiming, claim eligibility, reward amounts, Pondwater or Spawn activation, or causal/predictive relationships from this bounded result. Future comparison needs a complete, pre-registered outcome window including non-recipients.
- This module does not gather owner-provided or gated rig data. Claim Priority and Rig Health remain voluntary only, under the adjacent opt-in experiment.

## Reproducible bounded replay (29 Dec 2026 CDMX / 30 Dec UTC)

Cutoff 2026-12-30T01:48:00.000Z. 50 HashBoost transactions spanning 2026-12-29T22:33:20Z through 2026-12-30T01:47:52Z, 40 distinct payers, 2.771 SOL, eight selected recurring payers (18 payments). Seven additional older protocol transactions (five HashBoost, two activation) were verified from the four distribution recipients' public wallet histories. Independently revalidated four SPL transfers from the distributor on 28 Dec at 12:04:38Z through 12:06:42Z; confirmed instruction indexes, token mint, sender/recipient owners, amount and matching pre/post token balance changes. Normalized only those rows into the existing schema for replay, with a bounded evidence horizon at 2026-12-30T01:58:00.000Z; not a claim of continuous chain coverage. Total 2,317,920,000 wPOND; two recipients had both historical protocol payment types; two had neither in the bounded records. All 57 protocol transactions validated without rejected or conflicting rows. No post-cutoff observations supplied, so the experiment makes no prediction.

Twelve synthetic logic tests exercised in JavaScript: strict selection, look-ahead prevention, lookback, timestamp/slot order, duplicate/conflict rejection, invalid reference/memo/source, aggregate-only output, prospective scope, empty and invalid inputs. CI must separately validate the repository. Do not merge or deploy until reviewed.
