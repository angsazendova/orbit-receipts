# Orbit Receipts

**Every payment finds its orbit.** Orbit Receipts gives freelancers and small merchants a separate Stellar payment route for each invoice, even when two jobs cost exactly the same. Each receipt can be independently checked on Stellar Testnet.

## How to run

Requires Node 22.12+ (tested on Node 24). No wallet extension, secrets, signup, or spend required.

```sh
npm ci
npm run dev
```

Open the localhost URL printed by Vite. **Merchant → Create testnet invoice → Open checkout → Pay → Verify payment transaction.** To simulate a customer, copy the checkout link into another browser tab; the invoice loads from Testnet, not from local browser state. Use a small amount such as the default 12.50 XLM; Friendbot funding is finite. `VITE_ORBIT_CONTRACT_ID` is an optional public override for a compatible Testnet redeployment.

## Testnet deployment

| Artifact | Public proof |
| --- | --- |
| Orbit Receipts router | [`CAQ4FIBCO63W2D6ZZ4NSNM7NLLHLHNGJOXDXTXB25FXFQNE4MREMR3EM`](https://stellar.expert/explorer/testnet/contract/CAQ4FIBCO63W2D6ZZ4NSNM7NLLHLHNGJOXDXTXB25FXFQNE4MREMR3EM) |
| Native XLM Stellar Asset Contract | [`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |
| Deployment transaction | [`5912bd2f…515c4f`](https://stellar.expert/explorer/testnet/tx/5912bd2faf390c29c03ac38226a5e7cb5a1ecb320a41ab8aa593100ea3515c4f) |
| WASM upload | [`e16208dd…5cd9ba`](https://stellar.expert/explorer/testnet/tx/e16208ddcf45315b1272036236edacb44ea8f4abbf893f731892db29775cd9ba) |
| Verified browser E2E payment | [`2d7e2738…2068e5`](https://stellar.expert/explorer/testnet/tx/2d7e27386fa8e2dd3980211ab98a2afdb04f331777052ef164506015ff2068e5), invoice `7452007778198495473`, ledger `6274933` |
| Recorded demo payment | [`d4898f34…8e0bcc`](https://stellar.expert/explorer/testnet/tx/d4898f34c41fb757e9ba6c69b8a7a2a37c97680549cea0984795317be38e0bcc), invoice `17592059057083634509`, ledger `6274937` |

Watch the [77-second live Testnet walkthrough](demo/demo.mp4).

## Architecture

1. The browser funds an in-memory merchant keypair with Friendbot and signs a Soroban `create` call. The router stores the invoice ID, reference, merchant, and exact amount in stroops. No backend or wallet extension.
2. Stellar SDK encodes the router's C-address and the invoice's unsigned 64-bit ID into a Protocol 30 [CAP-84](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md) muxed contract address (W-address). Checkout submits that address to the router, which validates the underlying contract and resolves the ID.
3. A separate Friendbot-funded buyer authorizes `pay`. In one atomic transaction, the router settles exact XLM through the native asset contract, records the paid state, and emits the invoice-tagged receipt. The incoming asset transfer also emits `to_muxed_id`. The router forwards the full amount to the merchant and rejects repeat checkout.
4. Shareable checkout links read persistent contract data. The paid ledger and logged `paid` event let the frontend recover the transaction hash after reload. When the RPC event is outside its retention window, the app links to the paid ledger instead.

**Scope:** Testnet only, one asset, exact payment, no refund logic, no reusable merchant wallet, and session-only merchant invoice history. Treat invoice references as public. The W-address is an identifier for this checkout, not a standalone deposit address; a direct asset transfer to it bypasses the invoice lifecycle and cannot be recovered by the demo. Testnet resets or expired ledger data can make a deployment or receipt unavailable. Never use real funds.

## Tests and rebuild

```sh
cargo test --locked
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The browser suite uses real Friendbot and Stellar RPC requests, not a mocked wallet or chain. It checks unique routes for two equal invoices, checkout in a separate browser context, a receipt restored after reload, the live SAC transfer's muxed ID, and browser console/page errors.

To build and deploy a fresh instance, install Stellar CLI 30.0.1 and use Rust 1.93+:

```sh
rustup target add wasm32v1-none
stellar contract build
```

From your home directory (outside the repo), run `stellar keys generate orbit-local --network testnet --fund` once. Then from the repo root:

```sh
asset=$(stellar contract id asset --network testnet --asset native)
stellar contract deploy --network testnet --source orbit-local \
  --wasm target/wasm32v1-none/release/orbit_receipts.wasm -- --asset "$asset"
```

Set `VITE_ORBIT_CONTRACT_ID` to the returned contract ID to use it locally. Keep deployer identities in Stellar CLI configuration outside the repository.
