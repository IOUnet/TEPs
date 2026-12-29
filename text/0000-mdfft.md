- **TEP**: [0](https://github.com/ton-blockchain/TEPs/pull/0) *(don't change)*
- **title**: Multidimensional Feedback Fungible Token (MDFFT)
- **status**: Draft
- **type**: Contract Interface
- **authors**: To be confirmed before upstream submission
- **created**: 29.12.2026
- **replaces**: -
- **replaced by**: -

# Summary

Multidimensional Feedback Fungible Token (MDFFT) extends a fungible Jetton with typed quality configurations, contextual feedback, conditional stakes and performance guarantees, and irreversible assessment-linked burns. It preserves ordinary Jetton transfers and defines how applications discover, read and operate these additional capabilities on TON. Unlike synchronous contract calls, funding, verification, burning and payout can span multiple transactions and require authenticated, replay-safe acknowledgments. The proposal does not define a universal reputation score or a clearing algorithm.

# Motivation

A Jetton balance identifies an amount of an asset, not the reliability of its issuer, the quality of the promised resource, or the conditions of an economic endorsement. Wallets, marketplaces, independent ERP integrations and settlement applications need to identify the exact proposition that a participant assessed, distinguish a comment from a verified execution receipt, and distinguish funds at risk from irreversibly destroyed funds. Mutable metadata alone cannot identify what was endorsed at a particular time. A transfer to a sink is not proof of a supply reduction.

TON additionally distributes balances among Jetton Wallet contracts. A message accepted by one contract is not evidence that a different contract has credited funds or reduced supply. An interoperable standard needs to make that distinction visible, including when a message is delayed, bounced or retried.

# Guide

The subject is one Jetton Master (one fungible economic class). For example a supplier issues Jettons representing kilograms of a defined resource, and each unit has the same delivery rights. A customer registers a schema for on-time delivery and a schema for product quality. They register a configuration of 98% and 95%, and submit feedback with an application context and evidence commitment. A verifier may confirm that the customer is entitled to review that delivery. The immutable feedback is not automatically proof that both ratings are true.

Another participant may stake 100 base units of the same Jetton on that entire configuration, or guarantee a covered failure for a named beneficiary. The funder's wallet debits once; the master registers a funding operation; the master-owned vault wallet credits and acknowledges custody. Only then is the stake Active. A resolver subsequently determines supported, refuted or inconclusive under the committed terms. An independent caller can request payout, and the recipient wallet acknowledges actual credit.

Alternatively, the original feedback author may burn 7 units against the same assessment. The wallet first debits the balance, then the master commits a supply reduction and immutable burn record. A pending debit or a bounced message is not a completed burn. A three-coordinate configuration burned with 7 units represents 7 units of expenditure, not 21.

Applications can query the latest opinion of a particular source and the historical assessment/configuration, verify the state of a stake or burn, and use these separate signals for their own acceptance policy. Ordinary transfers neither transfer authorship nor automatically create feedback.

# Specification

> The key words "MUST", "MUST NOT", "REQUIRED", "SHALL", "SHALL NOT", "SHOULD", "SHOULD NOT", "RECOMMENDED", "MAY", and "OPTIONAL" in this document are to be interpreted as described in RFC 2119.

## 1. Scope and contract roles

A conforming v1 MDFFT MUST implement the [TEP-74 Jetton standard](./0074-jettons-standard.md), including [TEP-64 token data](./0064-token-data-standard.md), and all four mechanisms below. The Master MUST expose the record and discovery getters in section 7. Every canonical Wallet MUST implement the wallet extension. [TEP-89 wallet discovery](./0089-jetton-wallet-discovery.md) MAY additionally be supported; MDFFT authentication does not depend on querying a remote get method during execution.

Let M be the Jetton Master and W(a) the canonical Jetton Wallet for owner a, as returned by the existing get_wallet_address method. V = W(M) is the dedicated master-owned custody wallet. M MUST be able to derive W(a) and the associated deployment StateInit without an off-chain assertion. V MUST be a conforming wallet of the same Jetton. A v1 implementation MUST preserve this canonical address derivation for existing owners and in-flight operations. It MUST NOT authenticate an internal message from a wallet merely because the body claims an owner or master.

The assessed subject is identified by the TON network and raw address of M. Contexts narrow opinions to interactions, obligations or observation windows; they MUST NOT alter the transfer rights of individual units. The proposal does not specify issuance policy, legal redemption, per-holder nonfungible rights, on-chain clearing, pricing, cross-chain bridges or reputation aggregation. Ordinary TEP-74 transfer and burn messages retain their meanings and MUST NOT create assessment records or MDFFT economic actions implicitly.

The v1 profile uses the assessed Jetton itself for stakes, guarantees and burns. Amounts are positive integer base units, at most 2^120 - 1 per operation (within the TEP-74 amount range). Display decimals or scaling MUST NOT change this accounting. Rebasing, transfer taxes or balance mutations that defeat exact accounting are incompatible with this profile. TON attached to messages pays execution, storage and forwarding fees; it is not assessment collateral.

## 2. Wire format, identity and transport

The [TL-B schema](../assets/0000-mdfft/mdfft.tlb) is normative for the new messages and data cells. All 20 messages are internal, with explicit 32-bit opcodes in that schema. These are working-draft opcode allocations: each is the low 31 bits of IEEE CRC-32 of the ASCII string "MDFFT_V1:" followed by the exact constructor name (including the mdfft_ prefix). The schema and configuration root tags use the same derivation for mdfft_schema and mdfft_configuration; data tags are not inbound operations. These fixed tags are distinct from the existing TEP-74 and TEP-89 message tags. [Opcode manifest](../assets/0000-mdfft/opcodes.json) lists their values. These tags do not establish global allocation or replace protocol review.

All extension addresses MUST use ordinary addr_std with no anycast, in a workchain supported by the master. An unset payout address is addr_none. Identity comparisons use the workchain and account ID, not user-friendly string flags. All defined data cells MUST be ordinary level-zero cells with exactly the specified bits and references; a decoder MUST reject extra bits, references, noncanonical booleans or malformed lists. Proof cells are opaque ordinary cells, with at most 64 cells counted by traversal occurrences and maximum depth 16 (root depth zero). The master MUST check supported address forms and that W(a) is defined for all potential payout owners.

Configuration and schema IDs are TON cell representation hashes of the specified tagged cells, interpreted as unsigned uint256. They are not hashes of a BOC serialization or Ethereum ABI hashes. Zero is reserved for absent commitments; a hash equal to zero MUST be rejected. Definition, evidence and terms hashes, when supplied, are SHA-256 of exact document bytes, not a cell hash. A zero evidence hash means no evidence commitment. A network-qualified master address and family-local record ID identify a record; callers MUST NOT assume that numeric IDs or content hashes identify a cross-chain asset.

The master MUST maintain separate monotonic uint64 record counters for assessments, stakes and burns, starting at one. Zero is reserved; a counter MUST NOT wrap or reuse an ID. IDs are assigned only when the corresponding record is created. Funding creates a stake record before its activation. Ordinary TEP-74 query IDs are unaffected. For feedback, (author, query_id) is the request key; for debits it is (canonical source wallet, query_id). In those two namespaces query_id MUST be nonzero. An author or wallet owner MUST use a new key for a new action. Repeating an identical key/payload is a retry, not a new record; a different payload under the same key MUST NOT overwrite the original. Canonical request hashes are representation hashes of the supplied data or action cell.

A transaction that cannot persist its required local state changes MUST NOT report success. All state-changing master or wallet messages MUST check the actual internal sender and the non-bounced flag before processing a normal constructor. Only committed changes at the receiving account are authoritative. A bounce (possibly containing a truncated body), missing notification, or successful earlier transaction MUST NOT be treated as confirmation of a later credit, verification, resolution or burn. An implementation MUST preserve retryable, immutable operation journals and credit/debit receipts. If a transaction records an outgoing obligation but its message is not delivered, a retry MUST reissue the exact authorized action without repeating the local accounting. A bounce MUST NOT cause an automatic debit refund in the custom protocol. Standard Jetton bounce handling remains independent.

Enough TON to execute and retain the required state MUST accompany a request; underfunded or malformed requests MAY fail without a reply, but MUST NOT produce a false terminal record or destroy a pending entitlement. An implementation MUST disclose its fee and storage-funding policy; callers can attach more TON on a retry. Stake principal is never reduced to pay gas. Notifications can be lost; the getters and authenticated journal, not a wallet UI receipt or an unverified external event, define the final state. The protocol is safety-oriented: it cannot ensure delivery or progress while contracts are unavailable, frozen or underfunded.

## 3. Typed qualities and immutable configurations (Q)

A schema cell has a nonzero semantic key and nonzero definition_hash. value_type is 0 for Boolean, 1 for signed integer, 2 for unsigned integer, or 3 for opaque uint256. Numeric decimals range from -18 to 18; the represented quantity is integerValue * 10^(-decimals). Boolean and opaque values MUST use decimals = 0. Signed values use the 256-bit two's-complement bit pattern in the unsigned value field; Boolean values are exactly 0 or 1. A zero unit is dimensionless. A definition document describes the semantic meaning, unit, applicable subject/context, interpretation and observation window. Applications MUST treat missing definitions as unknown semantics. Contract validation does not establish semantic truth.

Anyone MAY send mdfft_register_attribute to M. M validates and stores the schema by its cell hash. Identical registration is idempotent; changed fields produce a different identifier. Registration itself does not imply endorsement.

A configuration is one tagged root cell with count from 1 to 32 and a single reference to a linked list of exactly count quality nodes, each with a registered attribute ID, its canonical value, and an optional next reference. The list MUST be in strictly increasing unsigned attribute-ID order, with no duplicates, and the last node MUST have next absent. Each schema MUST already exist. A single quality uses the same representation. mdfft_register_configuration validates and stores the exact cell by its representation hash; equal registration is idempotent. Schemas and configurations MUST NOT be modified or removed. Missing coordinates are unspecified, not zero.

For every (source owner address, attribute ID), the master MUST expose the latest successful feedback value and its assessment ID. Only a successful feedback submission updates that source's included coordinates; omitted coordinates are unchanged. Identical values from a later accepted feedback still point to the later assessment. Stake opening, settlement and burns MUST NOT change this projection. Consumers MUST NOT portray values with different assessment IDs as a single jointly endorsed configuration. No aggregated score is defined.

## 4. Feedback and execution evidence (F)

The author is the actual owner-account sender of mdfft_submit_feedback to M, including a contract wallet acting as that account. The message references an existing configuration, an opaque context_id (zero means no specific interaction), a document evidence_hash, previous_id, deadline and optional verification cell. Every accepted assessment permanently stores its author, recorded time (master transaction UNIX seconds), complete input data and receipt_key. The feedback data cell is immutable after a request has been accepted into the journal.

If verification is absent, deadline MUST be zero. A nonzero previous_id MUST identify an existing unverified assessment by the same author with the same context. A valid unverified request is accepted in the master's processing transaction, with receipt_key zero. Separate unverified records are not proof of distinct executions.

If verification is present, the context_id MUST be nonzero, the verifier address MUST be supported, and the initial master's now MUST be strictly less than deadline. The proof MUST meet the bounds in section 2. M records the pending request and sends mdfft_verify_feedback to the named verifier, containing the author, query_id, request_hash and exact data cell. The verifier MUST authenticate M as the message sender for its decision, apply its disclosed verification rules to the complete data (including configuration, evidence and proof), and return mdfft_verification_result to M. In particular it checks the author's entitlement to review and that the identified interaction meets its execution rule. A nonzero receipt_key identifies the same underlying interaction under that verifier even when the rating changes; a zero key means rejection. This is asynchronous; calling an off-chain get method is not an on-chain verification mechanism.

M MUST accept a verification result only from the stored verifier and only while the matching author/query request is pending, the request_hash matches, and now <= deadline. A zero receipt_key makes the request Rejected. For a nonzero receipt_key the master MUST recheck the receipt series at completion. The series key is (author, verifier, receipt_key); the first assessment requires previous_id = 0 and later assessments require previous_id equal to the current latest in the series and the same context. A stale or inconsistent previous_id makes the request Rejected, even when the verifier accepted the execution. On acceptance M creates the assessment, updates the latest series ID and the per-source quality projection in one master transaction. A later feedback never removes or mutates a prior record or its attached stakes/burns. Feedback does not change balances, reserves or supply.

Anyone MAY send mdfft_retry_feedback with author and query_id to reissue an unchanged pending verification before or at deadline; an identical author submission can do the same. Anyone MAY send mdfft_expire_feedback after deadline to mark a pending request Expired. Expired, Rejected and Accepted states are terminal; late replies and retries MUST NOT create another assessment. Invalid but well-formed submissions from an authenticated author MAY be rejected before journaling if no operation has been created; after a request is journaled its payload and final disposition MUST remain available. Request states: 0 Absent, 1 Pending, 2 Accepted, 3 Rejected, 4 Expired. A request accepted into the journal but failing validation MUST NOT be left permanently Pending solely due to a known invalid input. A zero assessment ID means not accepted.

A verifier is a trust dependency. Its receipt verifies only its own rule, not the factual truth of every rating, independence of the author, delivery under all legal terms, or debt discharge. Implementations and clients MUST NOT call an unverified, pending, expired or rejected request verified.

## 5. Reliable native wallet debit

This common transport underlies stakes and burns. Action kind is 0 stake, 1 burn; terms MUST be present for stake and absent for burn. Amount is positive; assessment_id is nonzero. The source Wallet W(a) MUST accept a new mdfft_wallet_debit only from its actual owner a, excluding a = M (the vault). It MUST validate the action's encoding and basic fields before debiting. A new accepted request requires sufficient spendable balance. It MUST subtract exactly amount from its ordinary wallet balance and persist a Pending journal keyed by query_id with the exact action and request_hash before issuing mdfft_commit_debit to M. No repeated identical owner request or retry can debit again. A new request with insufficient balance or invalid fields fails without a journal or debit.

M MUST accept mdfft_commit_debit only from W(owner) with owner != M, using the actual sender, and use the same canonical request_hash. If a journaled action key already exists, M MUST return its original result for the identical action, without changing supply, reserve, counters or records; a conflicting payload fails without overwriting anything. For an authenticated, decodable new action M validates the assessment, terms and accounting under sections 6 and 8. On success it commits the corresponding master record and decision in one transaction. If the action is invalid, it MUST persist a Rejected decision for that key and hash, without creating an economic record, and return a rejection. A master decision is terminal and MUST NOT change on a retry. The response mdfft_debit_result MUST be sent by M to the source wallet and report status 2 Accepted with a nonzero family-local record ID, or status 3 Rejected with record ID zero.

A source wallet MUST authenticate the response sender M and match query_id and request_hash against its journal. An Accepted response marks the debit accepted with its record ID and never credits the source again. A Rejected response credits exactly the pending amount back once and marks the journal Refunded (3); subsequent identical results do not alter balance. Conflicting results MUST NOT change any terminal journal. A bounce or lost result leaves the source journal pending. Anybody MAY send mdfft_retry_debit to the wallet for a known pending key; it MUST reissue the original commit with no additional debit. The wallet MUST NOT create new operations on behalf of a third party. An owner retry of the original request is also permitted. A wallet can expose a locally pending debit whose master decision is already accepted/rejected; clients inspect both sides.

Master debit decision: 0 Absent, 2 Accepted, 3 Rejected. Wallet debit journal: 0 Absent, 1 Pending, 2 Accepted, 3 Refunded. A failed master response delivery is not permission to release pending funds. There is no unilateral timeout refund at the source wallet. This is deliberate to prevent a delayed accepted commit from duplicating refunded funds.

## 6. Conditional stakes, guarantees and custody (S)

### 6.1 Terms and funding

A stake action references an existing assessment; its funder can differ from the author. All positions use exact-amount collateral in the assessed Jetton. StakeTerms contains the immutable resolver and beneficiary addresses, resolve_after and resolve_by (UNIX seconds), nonzero terms_hash, kind and against flag. kind = 0 is an assessment stake, kind = 1 is a performance guarantee; a guarantee MUST have against false. The beneficiary MUST differ from the staker and M; all participants required for payout MUST have supported canonical wallets. The resolver MUST be a supported internal address. At master acceptance, now < resolve_after < resolve_by MUST hold.

The committed terms describe the proposition, evidence requirements, observation window, resolver, outcome meanings and any dispute procedure to be completed before the final resolution. Guarantee terms additionally specify covered performance/failure, beneficiary and coverage. They MUST NOT override the standard's payout table. A bare probability rating is not a settlement rule. The contract commits to the terms rather than proving their truth.

On an accepted stake debit, M MUST allocate one stake ID, store the complete action and funder in Funding state, and issue mdfft_vault_credit to V with that ID and exact amount. The source debit decision is Accepted even if vault credit is still pending. No new supply is issued. V MUST accept the credit only from M, and only on its canonical vault instance. It MUST increment its wallet balance by amount exactly once for each stake ID, reserve exactly that amount exclusively for that ID, and durably retain the credit receipt. An identical repeated credit sends the same mdfft_vault_ack without incrementing balance or reserve. A conflicting amount for that stake ID fails. Direct ordinary transfers to V are donations, not stake deposits.

V MUST prevent spending its reserved units by ordinary transfer, ordinary burn, administrator withdrawal or another position. Its ordinary get_wallet_data balance includes the actual custodial balance; get_mdfft_vault_reserved separately reports the reserved portion. The master MUST NOT issue ordinary operations that spend reserved units. Unreserved donations MUST NOT be allocated or described as funding a recorded position. Non-vault owner wallets have no such custody reserve.

M MUST accept mdfft_vault_ack only from V, matching a stored stake ID and exact amount. A Funding position becomes Active only on that acknowledgment; the master records active_at. Duplicate acknowledgments do not change state or active_at. Anybody MAY send mdfft_retry_funding while Funding; M resends the exact vault credit. If custody is acknowledged after the resolution window ended, the stake becomes Active but can only take the expiry path below. Funding is not yet a guarantee available to a creditor; timeouts cannot erase custody accounting or reverse a source debit.

### 6.2 State machine and resolution

| State | Code | Allowed transition |
| --- | --- | --- |
| Absent | 0 | Funding on accepted debit |
| Funding | 1 | Active on authenticated vault credit acknowledgment |
| Active | 2 | Resolved or Expired |
| Resolved | 3 | PayoutPending |
| Expired | 4 | PayoutPending |
| PayoutPending | 5 | Withdrawn on authenticated recipient credit acknowledgment |
| Withdrawn | 6 | None |

A Funding/Active stake has outcome 0, unset payout address and zero resolution evidence. The final resolver is the stored resolver address, authenticated as internal sender. Only for Active, and at resolve_after <= now <= resolve_by at the master, it MAY send mdfft_resolve_stake. Outcome 1 means supported; 2 means refuted; 3 means inconclusive. The configuration is one joint proposition as defined by the committed terms; against true disputes that joint proposition, not every coordinate individually. Only the following full-amount payouts are valid:

| Position | Supported | Refuted | Inconclusive |
| --- | --- | --- | --- |
| Assessment stake FOR | Staker | Beneficiary | Staker |
| Assessment stake AGAINST | Beneficiary | Staker | Staker |
| Performance guarantee | Staker | Beneficiary | Staker |

A valid resolution sets state Resolved, outcome, fixed payout recipient, evidence_hash and decided_at. It does not pay immediately or change any quality projection. A zero resolution evidence hash is not proof. Only the resolver can determine the final outcome; it cannot change the terms or choose a different recipient or amount.

Anyone MAY send mdfft_expire_stake for an Active position when now > resolve_by. M sets Expired, outcome zero, evidence hash zero, payout = staker and decided_at. This is an unresolved refund, not successful performance. Early unilateral cancellation, partial settlement, interest, rewards, stake receipts as transferable assets, pooled redistribution and fee deductions from the principal are outside v1.

### 6.3 Payout protocol

Anyone MAY send mdfft_withdraw_stake to M for a Resolved or Expired position. M MUST record PayoutPending before issuing mdfft_vault_release to V with the immutable payout owner and amount. Repeating withdraw for PayoutPending reissues that same message. Withdrawn cannot cause another payout. A direct claim to the vault or a caller-supplied recipient MUST NOT authorize release.

V MUST accept mdfft_vault_release only from M for an existing, credited reserve with matching amount and valid payout owner other than M. It MUST subtract exactly amount from its actual balance and its per-stake reserve once, retain an immutable release journal with recipient and amount, and issue mdfft_payout_credit to W(recipient). M and V MUST use the canonical wallet StateInit when deployment is needed. A repeated identical release resends the credit; a conflicting release fails. V MUST NOT re-credit its balance merely because a payout credit bounces or its acknowledgment is absent.

The recipient wallet MUST accept mdfft_payout_credit only from V, derived for its own master. It MUST verify the recipient equals its owner. It MUST credit exactly amount once per stake ID, persist that credit receipt and send mdfft_payout_ack directly to M. A repeated identical credit only resends the acknowledgment; a conflicting credit MUST NOT change the wallet balance. An ordinary TEP-74 notification or a credit to an unrelated wallet is not a payout acknowledgment.

M MUST accept mdfft_payout_ack only for PayoutPending, from W(the frozen payout owner) and for the exact recorded amount. It then sets Withdrawn and paid_at. Duplicate acknowledgments do not change Withdrawn or paid_at. If the recipient credited funds but acknowledgment was lost, retrying withdraw replays the release and credit journals until the acknowledgment is delivered; it cannot pay twice. A recipient can already spend credited units while the master still reports PayoutPending. Applications MUST distinguish the recipient's credit receipt from the master's terminal acknowledgment. Outcome, terms, recipient and history remain retrievable after payout.

### 6.4 Accounting invariants

All settled ordinary wallet balances, including V, are part of the TEP-74 supply. Stake principal only moves from the source wallet into V and later into the frozen recipient's wallet. At quiescence (no unfinished mint, transfer, burn or MDFFT debit/credit trace), the sum of canonical wallet balances equals total_supply. During a trace, conservation includes actually debited but not yet credited or destroyed units; a credit already applied but unacknowledged MUST NOT be counted a second time as in-flight supply. An implementation MUST NOT treat the sum of master pending flags as an additional balance.

At V, the sum of funded, unreleased position reserves MUST be <= its actual wallet balance. At every transition, each credited deposit and release is attributed once to its stake ID; each accepted source debit funds one position or one burn, never both. No direct donation, replay, resolver decision, retry or payout creates supply. The standard requires atomic local accounting and an idempotent asynchronous trace, not atomic cross-account transactions.

## 7. Discovery and getters

Get methods are read-only local queries. They are not synchronously callable by other contracts. Return tuples use TVM stack types: int (nonnegative unless specified), slice for a serialized address, cell for a data cell. All record cells use the layouts in mdfft.tlb. An existence flag is -1 for true and 0 for false; if absent, return (0, empty ordinary cell) for a record getter. A missing numeric projection uses zero as specified below. Input integer widths are those in the wire schema; malformed or out-of-range arguments fail. A valid getter MUST NOT conflate a stored zero quality with an absent quality.

### Master

| Get method | Return |
| --- | --- |
| get_mdfft_master_data() | (int version = 1, slice vault_address = W(M)) |
| get_mdfft_schema(int attribute_id) | (int exists, cell schema) |
| get_mdfft_configuration(int configuration_hash) | (int exists, cell configuration) |
| get_mdfft_quality(slice source, int attribute_id) | (int exists, int value, int assessment_id); absent (0, 0, 0) |
| get_mdfft_assessment(int assessment_id) | (int exists, cell MdfftAssessmentRecord) |
| get_mdfft_feedback_request(slice author, int query_id) | (int status, int request_hash, int assessment_id); absent (0, 0, 0) |
| get_mdfft_latest_receipt(slice author, slice verifier, int receipt_key) | int assessment_id, 0 if absent |
| get_mdfft_debit_result(slice owner, int query_id) | (int status, int request_hash, int record_id); absent (0, 0, 0) |
| get_mdfft_stake(int stake_id) | (int exists, cell MdfftStakeRecord) |
| get_mdfft_burn(int burn_id) | (int exists, cell MdfftBurnRecord) |
| get_mdfft_burned(int assessment_id) | int cumulative native burn amount; 0 for an existing assessment with no burns; fail for unknown assessment |

### Wallet (including vault)

| Get method | Return |
| --- | --- |
| get_mdfft_wallet_version() | int version = 1 |
| get_mdfft_wallet_debit(int query_id) | (int status, int request_hash, int record_id, cell action); absent (0, 0, 0, empty cell); pending/refunded record_id 0 |
| get_mdfft_credit(int stake_id) | int amount of applied extension credit; 0 if absent; vault deposit credit on V, payout credit on other wallets; historical even after spending or release |
| get_mdfft_vault_reserved() | int reserved total; zero on non-vault wallets |
| get_mdfft_vault_position(int stake_id) | (int state, int amount, slice recipient); 0 absent, 1 reserved, 2 released; addr_none unless released; amount zero when absent |

The standard Jetton getters continue unchanged. For record timestamps, opened_at is the master debit acceptance time, active_at is zero until vault acknowledgment, decided_at is zero until resolution/expiry, and paid_at is zero until payout acknowledgment. Getters for feedback and debit status return the committed data cell hash, not the hash of the inbound message envelope. Clients MUST interpret record identifiers in the correct family and network-qualified master domain.

The discovery version 1 advertises all normative master/wallet capabilities, not a partial implementation or proof of honest code. A client SHOULD verify wallet ownership, master identity, code/upgrade assumptions and the relevant finalized account states. A change to canonical encoding, state semantics or authorization MUST NOT silently claim continued v1 conformance. Any upgrade retaining v1 MUST preserve the meanings of all historical records, pending debits, custody reserves, credit receipts and payout entitlements.

## 8. Burn-to-Assess (B)

A burn action through section 5 MUST reference an existing assessment authored by the source wallet owner. M MUST reject burn actions with terms, a mismatched author, nonpositive amount, or accounting overflow/underflow. On accepting the authenticated debit, M MUST reduce total_supply by exactly amount, allocate a unique burn ID, persist a MdfftBurnRecord with author, query_id, assessment ID, amount and master transaction timestamp, and increase the cumulative burn amount for that assessment exactly once in the same master transaction. All arithmetic MUST remain representable as nonnegative TVM integers; counters MUST NOT wrap. The source wallet had already debited exactly amount and cannot refund an accepted decision.

The irreversible burn is committed at the master, not at initiation or debit alone. It does not send units to a sink or mint compensating tokens; it creates no refundable entitlement and MUST NOT use the vault or reserved collateral. A conventional TEP-74 burn without the new operation is not an assessment burn. Neither an accepted burn record nor its original assessment/configuration may be reassigned, deleted or amended. Later feedback may express a different opinion but cannot undo the historical burn. Independent later issuance does not reverse a recorded burn.

Multiple burns on one assessment are permitted, each with a new debit key and real supply reduction. The amount belongs once to the complete configuration, irrespective of how many coordinates it contains. The contract MUST NOT change the configuration or its latest quality projection as a side effect. Consumers MUST NOT double count per-coordinate projections, equate burn amount with truth, or infer legal discharge of an obligation without an independent agreement. External Jetton, native TON and cross-chain burns are not v1 assessment burns.

## 9. Conformance observations and failure cases

No global event system or synchronous cross-account return value is assumed. The specified record getters, typed internal message bodies and finalized transaction traces are the observable interface. Apps MUST inspect the appropriate master decision or credit receipt before displaying a terminal result, and MUST handle pending states. The [conformance plan](../assets/0000-mdfft/CONFORMANCE.md) supplies positive, negative and boundary cases, while the [local model checks](../assets/0000-mdfft/check-model.mjs) exercise selected accounting and idempotency properties; neither replaces actual TVM execution.

# Drawbacks

The extension adds state, message fees and latency. Each debit and payout requires durable journals; permanent historical records and deduplication entries have storage-rent cost. The single master can become a throughput bottleneck. A lost acknowledgment is safe to retry, but a permanently unavailable or frozen wallet or resolver can still delay settlement. The custody wallet and master code become significant trust boundaries. Legacy indexers may not understand custom credit/debit messages, even though standard Jetton transfers still operate; MDFFT-aware indexers must read account state and traces. Additional interoperability work is needed for fee estimation, rent sustainability, and optional cross-contract querying.

Verifiers and resolvers can lie, collude or become unavailable. Inconclusive and timeout paths refund rather than compensate a beneficiary. A stake or burn signals committed units, not objectively measured economic value or accuracy. The issuer may mint cheaply, stakeholders may hedge or collude, and pseudonyms may create artificial reviews. A probability cannot generally be tested from one outcome. Definition and evidence commitments require durable availability; low-entropy hashes may leak information. Do not publish personal or commercial data directly in feedback cells.

# Rationale and alternatives

One proposal is sufficient because all mechanisms bind the same immutable assessment and configuration. Separate receipt, stake and burn records prevent a changing rating from silently rewriting an earlier economic commitment. Current qualities are per source; one compulsory scoring algorithm would turn implementation-specific economics into a protocol dependency.

The design retains the Master/Wallet pattern instead of centralizing user balances or introducing a new token. A dedicated canonical master-owned custody wallet keeps principal in the same supply accounting as ordinary Jettons; a virtual reserve in the master would make balances harder for legacy tools to reconcile. The vault is not a yield-bearing tokenized vault. Explicit debit/credit acknowledgments and immutable retry journals are preferred to relying on the optional TEP-74 transfer notification, a simple bounce refund, or an imagined cross-contract atomic transaction. A normal burn custom_payload alone does not require the master to bind a configuration or store a receipt.

Native assessed-Jetton collateral is mandatory for this working profile; unlike the companion Ethereum working draft, optional external token collateral is deferred until an interoperable deposit/reconciliation and payout protocol is specified for other masters. This narrows the initial security and compatibility boundary. TEP-89 is useful for independent on-chain applications but is not necessary to authenticate the master-owned wallet family. Schema/configuration hashes use native TON cells rather than forcing Ethereum ABI encodings. An adapter can map semantics across chains but cannot assume equality of those identifiers.

# Prior art

- [TEP-74](./0074-jettons-standard.md) defines the underlying fungible token interface, including transfers and ordinary burning; [TEP-64](./0064-token-data-standard.md) defines token metadata. Neither binds a burn or conditional capital position to a typed immutable quality assessment.
- [TEP-89](./0089-jetton-wallet-discovery.md) supports wallet-address queries by messages. [TEP-526](./0526-scaled-ui-jettons.md) separates display scaling from underlying balance units.
- The [lockable Jetton Wallet proposal (PR 121)](https://github.com/ton-blockchain/TEPs/pull/121) describes a time-locked balance getter; it does not define assessment-specific adjudication and beneficiary payout. [Tokenized Vaults proposal (PR 524)](https://github.com/ton-blockchain/TEPs/pull/524) addresses async deposits, share redemption and callbacks, not immutable opinions or all-or-nothing assessment guarantees. [Data Signatures (PR 104)](https://github.com/ton-blockchain/TEPs/pull/104) addresses signed data; v1 uses actual internal senders and does not specify relayed authorization. [Semi-fungible token proposal (PR 146)](https://github.com/ton-blockchain/TEPs/pull/146) combines fungible and NFT units rather than keeping quality opinions separate from transferable rights.
- [ERC-20](https://eips.ethereum.org/EIPS/eip-20), [ERC-7508](https://eips.ethereum.org/EIPS/eip-7508), [ERC-8004](https://eips.ethereum.org/EIPS/eip-8004) and [ERC-5679](https://eips.ethereum.org/EIPS/eip-5679) provide relevant related work on fungibility, attributes, feedback/validation and mint/burn. Early [Colored Coins](https://bitcoil.co.il/BitcoinX.pdf) illustrate asset-specific economic semantics.
- The direct semantic predecessor is the unpublished [MDFFT Ethereum working draft v0.2](https://github.com/IOUnet/EIPs/blob/fd76f4f734b03ad98650aa582682bc3121f265df/ERCS/eip-draft_mdfft.md). This TON proposal retains its Q/F/S/B concept and payout meanings, but uses native Jetton contracts and asynchronous states. None of these links implies endorsement or establishes absolute novelty.

# Unresolved questions

1. Confirm authorship and discuss the proposal with TON developers before submitting to upstream; the template's number zero is not an allocated TEP.
2. Review opcode allocations against additional deployed contracts and proposals, the TL-B compiler grammar, and the discoverability/get-method conventions with independent implementers.
3. Validate Master/Wallet/Vault derivation, custody restrictions, action-phase behavior, state limits, fee estimation, storage reserves, retry and recovery paths using an actual Jetton implementation and TON Sandbox tests. In particular, determine a safe retention/compaction scheme without permitting replay or loss of historical obligations.
4. Evaluate throughput, upgrade trust, denial of service through open submissions, and economic limits of self-issued collateral. Independent review of the resolver model and payout trace is necessary.
5. Decide whether a companion protocol should support exact-transfer external Jettons, TON collateral, richer verifier schemes, or explicit cancellation before debit acceptance. This draft intentionally does not silently assume that a normal transfer notification proves reliable external custody.

This draft defines a proposed contract interface; no reference TVM implementation, independent interop test, security audit or deployed conformance is claimed.

# Future possibilities

Counterparty acceptance policies can consume source-specific quality and collateral records. Multi-party clearing and agent-based exchanges can use those policies without being part of MDFFT. Additional TEPs could define optional external collateral, cross-chain attestations, privacy-preserving evidence, signed/relayed feedback, and scalable record indexing or settlement. Future profiles with multiple economic classes would need explicit class scoping and would not be automatically equivalent to this single-class Jetton profile.
