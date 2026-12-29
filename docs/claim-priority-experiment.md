# Claim Priority Intelligence — offline opt-in experiment

## Question
Can time-stamped, voluntary rig statistics observed **before** an external
distributor transfer help characterize subsequent wPOND distribution activity?
This is not a claim eligibility model and does not prove a causal trigger.

Cary0x's public [Mining Health documentation](https://cary0x.github.io/docs/info/health/)
describes wallet-specific `stats.priority` (1–100, interpretation tentative),
`health` (1–9), `in_mempool`, `sent`, `failed`, `drifted`, and `drift_risk`.
The [public client](https://github.com/Cary0x/cary0x.github.io/blob/d3f05e317f1f036bf07233826cca060da92a7709/src/components/FetchPages/HealthData.js)
reads these fields from a wallet-specific endpoint. Its shared fetch component
submits the wallet alone, not a historical time param. There is no verified
historical priority series for the four December 28 recipients in the reviewed
sources. The documentation describes dynamically recalculated data; the
client's current values must not be reconstructed as pre-payment history.
Cary's [dashboard](https://cary0x.github.io/dashboard/) explicitly describes
limited data coverage. Do not infer comprehensive visibility.

## Local use only

`node watcher/claim-priority-replay.js /local/radar-state.json /local/voluntary-captures.json`

Use a trusted locally copied `cross-chain-reactivation.json` containing verified
recent external distributor SPL transfer rows. The local captures file must
contain an explicit operator-maintained list of wallets whose owners consented
to this research, and voluntary timestamped data from those owners. The script
cannot verify consent or authenticity by itself; the operator is responsible.
No network requests are made, and no wallet address, credential, or third-party
endpoint is used by the script. Do not commit the input files or the output;
even without wallet addresses, payment signatures and health values can be
linked to individual wallets. The CLI is not wired into a scheduled workflow,
public data artifact, dashboard, API, Telegram, or Launch Score.

Schema (illustrative placeholders, not actual measurements):

```json
{
  "consentedWallets": [],
  "observations": []
}
```

A voluntary observation has wallet, source="OWNER_PROVIDED", observedAt (the
actual UTC ISO timestamp including milliseconds at which the owner captured
the response), sourceAsOf (optional source timestamp, never invented) and
stats (numeric priority 1–100, optional health 1–9 and optional nonnegative
integer counters mining_sessions, in_mempool, sent, failed, drifted, drift_risk).
Do not fabricate an old timestamp from a screenshot taken after a transfer.
Do not use the CLI to submit addresses to Cary or to fetch gated data.

## Evidence rules
- Scope is the tracked wPOND distributor and amount-verified external transfer
  instruction rows only. Match exact recipient wallet and strictly earlier
  capture; equal timestamps and leads shorter than one second do not qualify.
- The chosen five-minute prior window is a conservative initial experiment,
  not a learned timing threshold. Optional provided source timestamp is checked
  separately. Neither timestamp proves accuracy or freshness independently.
- Duplicate evidence is deduplicated, conflicts rejected, malformed data
  suppressed. Raw amounts remain integer strings. Data is bounded and missing
  data is not zero. A transfer confirms token movement, not a miner claim.
- Opt-in absence, no capture, future-only/equal-time, stale, and conflicting
  capture states are distinct. No unsupported priority/rate is emitted.
- The bounded recent transfer list is not continuous historical coverage.
  Positive-only matching cannot estimate predictive accuracy; prospectively
  sample consenting wallets including non-recipients and require verified
  complete bounded chain coverage before calculating outcome rates.

## Historical audit
Replayed the actual Radar chain state dated 2026-12-29T17:02:41.661Z:
four verified external distribution transfers dated December 28, totaling
2,317,920,000 wPOND; zero consented historical prior captures available, not
zero priority. No historical values guessed or retroactively inferred. No real
rig health metrics are committed, and fixture metrics in unit tests are synthetic.

12 focused tests cover same-owner earlier timestamp, privacy allowlist,
equal/future/old timestamps, source freshness, conflicting rows, duplicate
handling, nonmatching owners, malformed stats, and scope validation.

Before considering integration: obtain voluntary contemporaneous snapshots
from an opt-in cohort, examine source time availability, and record a matched
outcome window. Review privacy and rate limits separately, then obtain approval.
No production deployment or new paid services is required for this experiment.
