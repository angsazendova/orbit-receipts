# Stellar Hacks: Full Orbit — live DoraHacks research

Verified 2026-12-16 from the rendered [Details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail), [Official Rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules), [Ideas](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/ideas), and [Resources](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/resources) tabs, and the live event metadata at `/api/v1/hub/hackathons/stellar-hacks-full-orbit` (event ID 2507).

## Clock, tracks and prizes

- Pre-registration: **2026-12-10 16:00 UTC**. Submissions opened **2026-12-14 16:00 UTC** and close **2026-12-29 20:00 UTC**. That's **December 30 at 03:00 WIB / 04:00 WITA / 05:00 WIT**. DoraHacks' countdown is official; late entries are not accepted.
- Virtual, no purchase/payment, solo or team. Indonesia is not excluded by name. Entrants must be 18+ and of local age of majority, eligible to receive/hold crypto, not subject to the listed sanctions or conflicts of interest, and not in violation of other agreements. These conditions apply both at entry and payout; personal eligibility was not independently verified.
- **One open overall competition**, no separate prize tracks or bounties. API: one "Default Track," `show_tracks_tab: false`, `bounties_count: 0`. The Ideas/Resources categories are prompts, not tracks.
- **US$10,000 in XLM** across ten projects: 1st $3,000; 2nd $2,000; 3rd $1,250; 4th $1,000; 5th $750; 6th–10th $400 each. One prize per project, converted at market rate on payment day.

## Judging and entry

- Working product **30** (also the tie-breaker); innovation **25**; market fit **25**; code quality **20**. Judges clone, build, run and check on-chain evidence. Unverifiable claims score as not done. Only work from the submission period is scored, using the repository snapshot at the deadline.
- Register on DoraHacks, accept the official requirements, then submit the BUIDL for review before the deadline. The registration form asks **“Did you already join our dedicated Stellar Hacks Telegram group?”**, required, with **“Yes”** or **“No but I will soon!”**; **“What is your Telegram?”** is optional. Do not assume which answer the owner can truthfully give. No organizer-specific BUIDL questions are enabled in event metadata. The authenticated registration dialog was inspected; no consent, registration or submission was sent.
- The active browser account matched the provided owner email. `/api/v1/hub/hackathons/2507/current-hacker` returned **404**, and `/api/v1/hub/hackathons/2507/buidls/me` returned **200 with zero builds**. The page offered Register and Submit Build. This is evidence of no event submission visible to the owner's account; the later submission form and review status were not verified.
- Submit a **public open-source GitHub/GitLab/Bitbucket repo** with full source and README explaining what it does, who it's for, and any unfinished/mocked pieces. Provide clear `How to run` instructions in README or AGENTS.md (setup, non-secret environment variables, and one command to start the demo) or a live link. For judge reproducibility, provide both where practical. Use only original or correctly licensed third-party work; no secrets or borrowed on-chain evidence.
- **Must run on Stellar**; Testnet or mainnet is eligible, and **contract IDs or transaction hashes** are required for verification. Use only **Stellar Testnet and Friendbot** for this entry; no mainnet work or spend. Soroban is not mandated by the event, but the requester specifically requires a deployed Soroban contract. No required theme, passkeys, SEP, or specific SDK beyond what the implementation needs. Resources says build against **Protocol 30 (Bell)** and points to CLI **30.0.1**, Soroban Rust SDK **30.0.0**, JS SDK **17.4.0**, and Node **22.12+**.
- **Video optional for judges** (also `mandatory_video_link: false`); no event duration or format requirement found. The requester still requires a clean **~1–2 minute MP4**, comprehensive unit and browser E2E tests, and zero console errors.
- **Identity verification is a winner/payout condition, not an announced entry prerequisite.** Solo entrant is the payee. Within 14 days of notice: pass Didit government-ID/live-selfie/watchlist checks (possible device/location checks), give a Stellar address the payee controls, and provide requested tax forms (e.g. W-8BEN for non-US payees). The organizer may verify any participant's eligibility earlier. The entrant retains ownership and chooses the repo license; submission grants organizer/SDF a publicity license and may expose submission information. The event's Builds list itself is currently private.

## Recommendation: Payments / merchant invoice reconciliation

Build **Orbit Receipts**: a simple invoice checkout for freelancers or small merchants who need to match multiple same-amount Stellar payments to the right job without memos or a wallet for each invoice. Use Protocol 30 muxed contract addresses (`W...`) as per-invoice routing IDs on one deployed Soroban contract. A shareable checkout invokes the router, requires payer authorization, moves Friendbot-funded native XLM via the Stellar Asset Contract, records the invoice paid once, and forwards the exact amount to the merchant atomically. Give judges a one-click testnet demo with disposable in-memory signers and a merchant timeline showing the matched invoice and explorer-verifiable receipt.

This is a Payments positioning within the only prize pool, not a statistical odds claim. It pairs a genuine 2026 feature with a focused market problem, an explicit acceptance test, and no dependency on cross-chain services, oracle uptime, passkey relayers, or audited DeFi primitives. Scope the first version to exact-amount, single-token checkout; document that external bare SAC transfers bypass the checkout/state machine and are unsupported, and do not present a bare `W...` address as a general-purpose deposit address. The [Stellar docs](https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts#sending-to-a-muxed-contract-address) confirm that SAC funds land in the underlying `C...` balance and that SAC transfer events carry `to_muxed_id`; the mux ID is not its own balance. The event's Ideas tab specifically suggests multiplexed contract addresses and flags generic x402 paywalls, mixers, registries/marketplaces and ZK-KYC gates as crowded.

## Build environment (no installations performed)

| Component | Verified |
| --- | --- |
| Rust / Cargo | `rustc 1.100.0`, `cargo 1.100.0` |
| Rust target | Only `x86_64-unknown-linux-gnu` installed; install `wasm32v1-none` when building |
| Stellar CLI | Neither `stellar` nor old `soroban` installed; [official Linux x86_64 30.0.1 binary](https://github.com/stellar/stellar-cli/releases/download/v30.0.1/stellar-cli-30.0.1-x86_64-unknown-linux-gnu.tar.gz) is listed |
| Node / npm | `v24.22.3` / `10.8.3` after loading `/home/ubuntu/.nvm/nvm.sh`; default non-interactive PATH does not activate nvm |
| Registry availability | Cargo index includes Soroban SDK 30.0.0 and Stellar CLI 30.0.1 (neither yanked); npm returns JS SDK 17.4.0 with Node >=22.12.0 |
| Testnet RPC | `https://soroban-testnet.stellar.org` returned `protocolVersion: 30`, RPC `30.0.1` |
| Browser | Chrome CDP available on localhost:29229; Python Playwright is not installed, so direct CDP using existing Python websockets was used for research |
