# Reward Precursor Intelligence (experimental)

## Evidence and hypothesis

Scope: distributor AYg4dKoZJudVkD7Eu3ZaJjkzfoaATUqfiv8w8pS53opT,
source SPL 2Ag1QgyyJj2nS6nD6SLbpAUFaWPhaDrmHwrGwWpMqV9K,
wPOND mint 3JgFwoYV74f6LwWjQWnr3YDPFnmBdwQfNyubv99jqUoq (3 decimals).

The six historical transactions inspected on Solana (December 28, 2026, UTC):
| Time UTC | Slot | Observation | wPOND | Signature |
|---|---:|---|---:|---|
| 12:04:38 | 486989696 | SPL transfer | 757,100,000 | [Solscan](https://solscan.io/tx/kDN5k6VuHtPKecjtYQE48NJeyzDyguLhKDqD7AeC4Y4gQv4LWyhAXzLCZVdQHgyeBtHHBy6FahCsd6SnNopwR4W) |
| 12:04:45 | 486989729 | SPL transfer | 487,520,000 | [Solscan](https://solscan.io/tx/LWhqEPPxpCDyxVDLW9X7Jd9ULoGN8XVW6TWHzbnzN4xeJMzGL7Kih19fu2JM2J4JW8bWz19o1RarqSrdCsUSti1) |
| 12:05:40 | 486989985 | Distributor-paid ATA Create | — | [Solscan](https://solscan.io/tx/3giZgQjByAa3MNvg1Ms1RxFYBfMjwGv8sqre35MPCgRiovMDPKBZsGnfpg6m3cQayv8BcpqFK7cgtAWsXRYdgc7C) |
| 12:05:50 | 486990032 | SPL transfer to that exact ATA | 563,900,000 | [Solscan](https://solscan.io/tx/34qYqCmRFBgmvubAyS97iLkJedLRHLYLX4nsAsaE7t7SaY5eCoR4a9NnKRSLwPZPryy99aRNdvJHK99tiqtHfUgW) |
| 12:06:42 | 486990268 | SPL transfer | 509,400,000 | [Solscan](https://solscan.io/tx/52w68bmqTTGN8koz2gEevUfA4gEpGma8LwtiXtwNSQk9Tv3Z6PiJPmMTuyt38L2jzu7k46Hzhyws37uPYkMsjVan) |
| 12:06:49 | 486990305 | Distributor-paid ATA Create | — | [Solscan](https://solscan.io/tx/kFLfc9qxau6HzkwR9D8zmV1J36zpyk1KsVpus2LS4nnnqY8P7GgKydkBAhREckCVPTYV2ktfcyRY6mSi4t2Z6Eo) |

Four finalized transfers, 2,317,920,000 wPOND in 124 seconds. The third
transfer followed an ATA creation for the same token account and owner after
10 seconds. The sixth transaction created an ATA with no corresponding transfer
in this historical sample. One matched precursor is insufficient to establish a
predictive model, claim entitlement, miner identity or trigger. No conclusion
about the current account balance or eligibility follows from this fixture.

## Implementation and safety

- Uses the existing distributor pages only; no additional API calls, secrets,
  wallet connection, dependency, infrastructure or scheduler.
- The legacy Helius Enhanced Transactions endpoint returns finalized by default
  ([reference](https://www.helius.dev/docs/api-reference/enhanced-transactions/gettransactionsbyaddress)).
  Only successful unambiguous non-idempotent top-level ATA Create operations and
  the exact observed three-instruction direct SPL transfer fingerprint qualify.
  Amount is decoded from the raw SPL instruction and cross-checked against the
  enriched transfer, with exact source/destination account and mint.
- PREPARED: creation observed, no matching subsequent transfer in retained
  sample. TRANSFER_CONFIRMED: matching owner and token account with strictly
  later slot; signifies only a token transfer. DISTRIBUTING_OBSERVED: at least
  two fingerprint-matched transfers observed in the last ten minutes of a
  sweep. No claim/reward assertion, predictive probability or Launch Score
  input. A ten-second chain-time interval is not a ten-second alert SLA.
- Repeated signatures are deduplicated, contradictory observations discarded,
  incomplete coverage labeled PARTIAL, older unmatched account lifecycle
  superseded upon an observed recreation. Retention: at most seven days and
  256 events. Account changes outside the observed scope are not ruled out.
  No current balance inference; no zero-activity claim from an empty sample.
- Opt-in hook REWARD_PRECURSOR_EXPERIMENT=1 in the existing collector,
  default disabled; adds only a separate rewardPrecursor JSON field.
  No UI, workflow, Telegram or scoring changes. Do not dispatch this repo's
  chain-intelligence workflow from an experiment branch: it publishes shared data.
- The fixture is a **reconstruction of historical observed transaction facts**,
  not captured Helius JSON, nor seeded production state. The fixture is confined
  to automated tests. The exact provider shape needs validation with an isolated
  real capture before enabling in production. Provider-dependent missing fields
  fail closed, so the current experiment may miss transfers/creations.

Offline replay (no network): node --test watcher/tests/reward-precursor.test.js

Before enablement: quality gate, compare isolated real provider samples against
finalized Solana transaction evidence, validate coverage/lag, add an explicitly
labeled read-only dashboard projection and obtain approval. Do not enable the
flag or reuse production credentials in preview without that approval.
