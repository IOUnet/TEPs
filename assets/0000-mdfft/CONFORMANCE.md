# MDFFT v1 conformance plan

Status: working-draft scenarios, not executed contract tests. Run a real implementation in TON Sandbox with real TEP-74 wallet/master deployment and message traces. Independently validate the TL-B with the TON compiler or SDK and test every opcode and getter. Do not replace these tests with the abstract JS model.

## Reproducible local checks

```sh
node assets/0000-mdfft/check-model.mjs
```

The dependency-free script checks fixed tags, header/section structure, upper bounds of representative cells and a small abstract ledger. In the authoring runtime the same check function completed 72 assertions. This is not a compiled contract or a TVM execution result. The result is recorded in [model-results.json](./model-results.json).

## Required implementation scenarios

| ID | Trace or input | Expected result |
| --- | --- | --- |
| Q01 | Register same schema and config twice | Same representation hashes and cells; no new records |
| Q02 | Alter schema scale or definition hash | Different schema identity |
| Q03 | Empty, 33-node, unsorted, duplicate, malformed or unknown-schema configuration | Rejected; no registration |
| Q04 | Boolean 2, unsupported type or invalid decimal scale | Rejected; prior records unchanged |
| Q05 | Signed negative, true zero, absent value | Canonical two's complement; exists -1 vs 0 |
| Q06 | Later partial feedback, same value in a new assessment | Only included coordinates point to new ID |
| F01 | Direct unverified feedback with zero deadline | Accepted record; no balance/supply change |
| F02 | Verified request; fake sender, mismatching hash | Pending/unchanged; no assessment |
| F03 | Verifier result zero, duplicate reply, rejected input | Terminal rejection or idempotent prior result |
| F04 | Same verifier receipt and stale previous ID, including concurrent pending reviews | Only valid latest-linked revision accepted |
| F05 | Reply at deadline, then after deadline or expiry | Boundary accepted if valid; late never accepted |
| F06 | Oversized/deep proof, invalid address or mismatched context | No accepted record |
| F07 | Revision after earlier burn | Old configuration, assessment and burn intact |
| D01 | New debit then identical owner request and permissionless retry | Wallet debited once; one master decision |
| D02 | Same key with different action | Original immutable; no new debit |
| D03 | Forged commit from noncanonical wallet | No master record/supply change |
| D04 | Master rejects, response delayed/bounced, then retry | Pending until authenticated decision; exact refund once |
| D05 | Master accepts, result missing or bounces | Source cannot refund; retry returns original decision |
| D06 | Bounced message with truncated body or low TON/action-phase failure | No invented confirmation or loss of retryability |
| S01 | Valid native stake, source and vault credit duplicated | One funding record, one vault credit, exact reserve, supply unchanged |
| S02 | Vault ack missing, duplicate, forged or incorrect amount | Funding until authentic matching ack; no duplicate activation |
| S03 | Direct donation to vault or unrelated transfer_notification | No credited position/coverage |
| S04 | Attempt to spend reserved vault balance by ordinary transfer, ordinary burn or administrative call | Reserved units untouched |
| S05 | Funding acknowledged after resolve_by | Active then timeout eligible; no resolution after deadline |
| S06 | Nonresolver, too early/late, invalid outcome | No resolution |
| S07 | All outcomes of FOR, AGAINST and guarantee | Exact full payout per table |
| S08 | Expiry exactly at resolve_by and after | Reject at boundary; later refund entitlement |
| S09 | Repeat withdrawal, vault release and payout credit with ack lost | One debit from vault and one recipient credit; pending until ack |
| S10 | Invalid recipient credit sender, owner mismatch or forged acknowledgment | No credit or premature terminal payout |
| S11 | Recipient wallet initially undeployed; failed deployment then funded retry | Canonical deployment and one payout |
| S12 | Recipient spends received units before master gets ack | Credit remains historical; no second payout |
| S13 | All asynchronous interleavings with ordinary transfers/burns/mints | Supply conservation including in-flight units; reserves <= custody |
| B01 | Author burns 7 on 3-coordinate configuration | Wallet -7, master supply -7, one record, cumulative +7 |
| B02 | Non-author, wrong assessment, invalid amount, burn using vault | No accepted burn; pending debit refunded by master rejection where applicable |
| B03 | Duplicate commit, late/bounced results | Supply reduction once; no refund of accepted debit |
| B04 | Ordinary TEP-74 burn or transfer to sink | No assessment burn record |
| I01 | Invalid getter inputs and absent record/zero projection | Defined absence or failure, no false value |
| I02 | Standard TEP-74 transfer and burn from ordinary wallet | Unchanged legacy behavior; no feedback side effects |
| I03 | Counter boundaries, balance overflow, differing raw addresses | No wrap, authorization bypass or partial committed mutation |
| I04 | Upgrade/migration with live positions and pending credits | Historical semantics, canonical addresses and liabilities preserved |
| I05 | Storage/rent/gas exhaustion and repeated delivery | Explicit recoverable state or disclosed liveness limitation; no double debit/payout |

Tests should distinguish transaction compute success, action-phase failure, bounced inbound messages and trace completion; use independently constructed BOCs and actual message senders, not only direct state mutations.
