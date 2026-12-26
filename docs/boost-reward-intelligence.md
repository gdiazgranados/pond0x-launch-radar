# Boost & Reward Intelligence (score-neutral)

## Origin and scope

The 14 candidate identifiers came from user-provided screenshots with no verified source URL or timestamp. They are watchlist seeds only: `pork`, `chef`, `points`, `unicorn`, `diamond`, `swap`, `ygn`, `void`, `miner`, `spawner`, `staker`, `topswap`, `wrapped`, `cvoid` (exact spelling). The visible labels suggest a static UI catalog; they do not establish eligibility, multipliers, token identity (e.g. Wrapped does not establish wPOND), launch, or payments.

The existing capture is reused, without added HTTP requests, wallet access, dependencies (the root already declares TypeScript), or new jobs. Coverage refers only to the captured first-party JS set, not all wallet-gated or lazily loaded portal surfaces. The AST parser reads source without executing it and requires at least two exact known label/key anchors in the same literal object plus literal name/details/img/webp fields. Unknown sibling IDs with reward-like descriptions are candidates for observation. This deliberately conservative detector can miss obfuscated, dynamically assembled, or differently structured definitions. Source bodies are verified against the capture's size and SHA-256 before observation.

## Observation and alert rules

- Hash the canonical identifier/name/details only, decoding JS escapes and normalizing whitespace. Formatting, bundle filenames, images, emoji, property order and duplication do not trigger changes. Actual executable logic/flags are not masked from existing independent detection.
- Preserve candidate, first/last verified observation, current source URL & SHA-256, confirmed definition, pending observation, coverage and conflicts. A missing or conflicting body is not removal or disablement.
- Seed the first healthy baseline silently, including an empty catalog scan. A previously unconfirmed ID or changed metadata hash must appear in two distinct consecutive fully scanned healthy captures no more than three hours apart. Missing, conflicting, partial or replayed sweeps cannot confirm a transition.
- Emit grouped `BOOST_DISCOVERED` and `BOOST_DEFINITION_CHANGED` INFO evidence through the existing immutable evidence ledger and gated delivery. "Discovered" means newly observed, not necessarily newly deployed. No backdated startup alerts.
- Recognized catalog metadata is excluded from activation vocabulary, bundle semantic extraction and discovery JS text. Raw bundle fingerprints and independently observed logic, flags, routes, chain evidence and scoring stay intact. No boost score contribution, launch probability, active/claimable status or entitlement inference.
- `BOOST_ELIGIBILITY_CHANGED`, `BOOST_ACTIVATED`, `REWARD_MULTIPLIER_CHANGED`, `REWARD_SETTLEMENT_CONFIRMED` and `POINTS_SYSTEM_CHANGED` are possible later detectors; actual independent API/runtime/on-chain evidence must be established before emitting those categories. This implementation does not claim them.

The Radar dashboard presents a compact, score-neutral section with expandable evidence; older data without this field remains compatible. The complete observation and its transitions are persisted in the normal latest/history streams and evidence sweep archives.

## Validation

- Replayed snapshot `2026-12-26_183443` (manifest capture 18:34:54.457 UTC): 65/65 first-party JavaScript files verified by byte size and SHA-256, coverage COMPLETE, 14 screenshot candidates, 0 matching static definitions, 0 transitions. This is a single captured surface, not proof the catalog is absent everywhere.
- Local unit tests exercise screenshot metadata, escape decoding, comments/strings, hashes, route-group filenames, third-party exclusion, cosmetics, preservation of actual flags, conflicting/partial captures, silence on baseline, new/changed metadata persistence, missing/replayed captures, INFO delivery and dedupe.
- No production data, wallet transaction, or Vercel deployment is required to test this change.
