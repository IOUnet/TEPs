# Publication and technical self-review

Revision: MDFFT TON v0.1, 2026-12-29. Working draft in IOUnet/TEPs; not an assigned or accepted TEP.

## Process and sources

Target and upstream default branch observed at 4341b0933e8a3c4d92db3b5047e31128eff77e74. Current repository template and TEP-1 prescribe an unnumbered text/0000-*.md file, supporting assets in assets/0000-*/, Draft status, all nine mandatory sections, prior community discussion and an upstream PR. The template's TEP zero link is intentionally unchanged. The author field is an explicit blocker, not inferred authorship. The repository has parse_headers.py; the draft's eight header keys are present, but author metadata is not confirmed. No new workflow or README status listing was added, and there is no observed .github directory in the base tree.

Sources read through GitHub (blob SHA, where available):

- [Target README](https://github.com/IOUnet/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/README.md): 9ddb086cf51bce5c51e888ec72853926e1d237b9.
- [Template](https://github.com/ton-blockchain/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/0000-template.md): f83558e6a4184961ec7c1ea5e7e0f6bab230dacc.
- [TEP-1](https://github.com/ton-blockchain/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/text/0001-tep-lifecycle.md): a6ffff156ea07bf08309f5eb1c271b1397071b34.
- [TEP-74](https://github.com/ton-blockchain/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/text/0074-jettons-standard.md): 5330bd6a95c5e7627578e11a4b886cdf2657900b.
- [TEP-64](https://github.com/ton-blockchain/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/text/0064-token-data-standard.md): 3c6561f834abf38cfef061c30988e51ae5c4fefe (metadata section inspected).
- [TEP-89](https://github.com/ton-blockchain/TEPs/blob/4341b0933e8a3c4d92db3b5047e31128eff77e74/text/0089-jetton-wallet-discovery.md): b4e28e6ea052b29e17235e9aef77b5a01331d428.
- [TON payment processing](https://docs.ton.org/applications/payments/jettons): asynchronous transfer, optional notification and canonical wallet authentication.
- [Ethereum MDFFT v0.2 source](https://github.com/IOUnet/EIPs/blob/fd76f4f734b03ad98650aa582682bc3121f265df/ERCS/eip-draft_mdfft.md): 40e4da9c0b95e95f1df1a9f542306e609db8ce07 (specification inspected, including Q/F/S/B and payout semantics).
- Upstream PR search for feedback, reputation, stake and burn, followed by inspection of [PR 121](https://github.com/ton-blockchain/TEPs/pull/121) (lockable wallet, closed unmerged), [PR 146](https://github.com/ton-blockchain/TEPs/pull/146), [PR 104](https://github.com/ton-blockchain/TEPs/pull/104) and [PR 524](https://github.com/ton-blockchain/TEPs/pull/524) (open when checked). Inspected proposal text excerpts/metadata; no claim of exhaustive prior-art or opcode search.

Skills consulted in stanta/skills_superset (GitHub):
- [ethereum-eip-erc](https://github.com/stanta/skills_superset/blob/main/atomic-skills/ethereum-eip-erc/SKILL.md) v1.1.0, used as a general authoring/review workflow, not TON process authority.
- [ton-smart-contracts-specialist](https://github.com/stanta/skills_superset/blob/main/atomic-skills/ton-smart-contracts-specialist/SKILL.md): separate master/wallet roles, explicit messages and async/bounce safety.
- [design-minimal-architecture](https://github.com/stanta/skills_superset/blob/main/atomic-skills/design-minimal-architecture/SKILL.md) and [github-pull-request-workflows](https://github.com/stanta/skills_superset/blob/main/atomic-skills/github-pull-request-workflows/SKILL.md).

## Design deltas requiring author review

| Topic | Ethereum working draft | TON working draft |
| --- | --- | --- |
| Base | ERC-20 + ERC-165 | TEP-74 + TEP-64; optional TEP-89; version getters |
| Quality ID | Keccak-256 / ABI | Tagged TON cell representation hash; SHA-256 document commitments |
| Record IDs | Domain-separated hashes | Nonzero family-local uint64, network/master scoped |
| Feedback verifier | Synchronous STATICCALL | Authenticated async request/reply, deadline and retry journal |
| Collateral | Assessed token mandatory, external ERC-20 optional | Assessed Jetton only; external assets deferred |
| Custody | Same ERC contract balance | Master-owned canonical Jetton wallet, per-position reserves |
| Burn | Atomic balance and supply decrease | Wallet debit then master supply reduction plus durable result |
| Withdrawal | Atomic recipient transfer | Vault release, recipient credit, authenticated acknowledgment |
| Compatibility | ERC events/ABI | TL-B, stack getters, legacy TEP-74 methods and messages; extension trace awareness |

The design preserves the four economic meanings and all-or-nothing payout matrix. The two-phase debit has no unilateral timeout refund. That protects safety but may leave a pending debit when the master is permanently unavailable. Funding remains pending until actual vault credit acknowledgment; custody is not simulated by a transfer notification. Explicit payout journals prevent re-crediting on lost acknowledgments. These are proposed architecture choices rather than accepted TON conventions.

## Self-review findings and residual blockers

- Corrected the cross-account atomicity assumption: every state-changing step now has authenticated sender checks and idempotent replay semantics. Master rejection refunds a source debit once; an ambiguous bounce does not.
- Ensured stake units are in a real canonical vault wallet at quiescence, rather than a separate virtual master balance. A vault reserve cannot be used for other payouts. Master and wallet status can differ during a trace; exact applied credit is distinct from acknowledgment.
- Receipt-series validity is checked again after the asynchronous verification result to prevent two concurrent revisions being accepted against the same latest record.
- Bounded canonical cells and proof traversal, separated record families and zero/absence, retained signed fixed-point semantics. The tags are provisional and checked only against TEP-74/89 tags listed in the model; a collision search against deployed code and TL-B grammar verification remain outstanding.
- All nine mandatory headings, header order, relative asset names and relevant base TEP links were reviewed. Author confirmation and community discussion are intentionally outstanding. No official upstream submission or number assignment.

## Actual verification

The identical JS check function included in check-model.mjs ran in the authoring runtime: 72 assertions passed; see model-results.json for labels. It checks opcode derivation, known tag collisions, representative cell limits, section order and an abstract model of debit/credit/retry, payout matrix, burn, refund and conservation. This is a self-review, not an independent review. The persisted .mjs entry point, TL-B compiler, Tact/FunC/TVM, TON Sandbox, production gas/rent, independent implementations, repository parser (including its external dependency), and official upstream checks were not executed. The conformance plan is not a TVM test result. There is no reference contract or deployment.

Conclusion: **working draft / changes and external validation needed before upstream review**. Author approval, community discussion, independent TON technical review, compilation/real message-trace tests and final opcode/metadata verification remain open. No upstream post, merge, or TEP number requested.
