# DoraHacks — Stellar Hacks: Full Orbit

- **BUIDL name:** Orbit Receipts
- **Tagline:** One payment route per invoice. One receipt anyone can verify.
- **Track:** Default Track (Payments use case)

## Description

Two clients owe you the same amount. When one payment lands, which invoice do you mark as paid? Orbit Receipts gives each job its own route on Stellar without asking merchants to create a new wallet for each invoice or rely on a correctly entered memo.

Create an invoice, share its checkout link, and pay with a Friendbot-funded Testnet account right in the browser. Protocol 30 muxed contract addresses identify individual invoices on one Soroban router. The buyer authorizes one checkout transaction; the contract forwards the exact amount to the merchant and records a permanent paid state for the life of the ledger entry. Open the receipt or its Stellar Expert transaction link to verify which invoice settled.

The demo uses live Stellar Testnet, native test XLM and disposable accounts. It does not require an extension, a backend, or real money. The README contains the deployment and one-command demo instructions.

## Judging criteria

| Criterion | What to verify |
| --- | --- |
| Working product (30) | Create two same-amount invoices, open one checkout in a new tab, pay and reload. Only that invoice is marked paid; its explorer link points at the real payment. |
| Innovation (25) | Uses Protocol 30's CAP-84 muxed contract addresses for checkout routing and emits a matching ID in the native asset transfer, not just an ID in the UI. |
| Market fit (25) | Freelancers and small merchants can match payments to jobs that share a price and hand customers a checkout link rather than a memo/address pair. |
| Code quality (20) | Token settlement and paid-state writes are atomic, with duplicate-payment and authorization checks, Rust unit tests, and browser checks against live Testnet. |

- **Repository:** https://github.com/angsazendova/orbit-receipts
- **Contract:** https://stellar.expert/explorer/testnet/contract/CAQ4FIBCO63W2D6ZZ4NSNM7NLLHLHNGJOXDXTXB25FXFQNE4MREMR3EM
- **Recorded checkout transaction:** https://stellar.expert/explorer/testnet/tx/d4898f34c41fb757e9ba6c69b8a7a2a37c97680549cea0984795317be38e0bcc
- **Demo MP4:** [demo/demo.mp4](demo/demo.mp4)
- **Submission state:** Copy only. Nothing has been registered or submitted to DoraHacks from this build.
