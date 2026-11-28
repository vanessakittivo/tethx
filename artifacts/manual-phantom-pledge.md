# Real Phantom asset lifecycle — 2026-11-28

All four transactions below are finalized on Solana devnet for the **same** receipt PDA `4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv` and program `Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T`. The user performed every wallet operation in one Phantom extension. No additional wallet connector was used.

| Transition | Finalized transaction signature | Result |
| --- | --- | --- |
| Register | `4Dn5vDGMBurs2obDc8JViWuNC6Mf9HTQq1QaSEXK8ReySoNxm4S4hcaYcaDrAY6hVuuAMxgXk6RLaND9u6RiuRy9` | `RegisterAsset` success; Available, sequence 0 |
| Pledge | `4kNcZkZ86rtdYQVCA4WcgRozWYoaAL6PLV4rLDoH3UH3omesC9v9e7kTBTrSaLYod8Z1w1CW5VkqzYNdy9eV3kHp` | `PledgeAsset` success; Pledged, sequence 1, authorized lender active |
| Release | `5Fy3myPK8oJpxQ7aeFVwp5aRmS67EVtNnaoToZmS7vLNQ8So8ecN6tTQt2Eh2pZgciP7CgxWZ9Dn6U9ZqvsfLkEr` | `ReleasePledge` success; Available, sequence 1, lender cleared |
| Redeem | `oFFF5Hb1ChpNf9smy9D4ywa6uB75DZqGvxSUpWtxyEWfkJntcPxLGMiXJ5xxigtgrUha8Y74jhHUeyqvELccZZ2` | `RedeemAsset` success; Redeemed, sequence 1, lender null |

The user-provided redemption signature contained `...J5xxiqtgr...`; the finalized signature returned by the receipt's on-chain history contains `...J5xxigtgr...`. The table records the independently verified chain value. The pasted variant returned null from both `getTransaction` and `getSignatureStatuses`.

The user reported completing the two-account signing flow in one Phantom extension without refreshing the asset page or adding another wallet. The app displayed “Owner signature verified,” then “Confirmed on devnet” and “Transaction confirmed” after lender signing.

Independent read-only verification on Solana devnet:

- Receipt PDA: `4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv`
- Program: `Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T`
- Pledge transaction: `4kNcZkZ86rtdYQVCA4WcgRozWYoaAL6PLV4rLDoH3UH3omesC9v9e7kTBTrSaLYod8Z1w1CW5VkqzYNdy9eV3kHp`
- Slot: `527264555`; RPC confirmation: `finalized`; `meta.err: null`
- Transaction version: `0`; program log: `Instruction: PledgeAsset`, followed by program success.
- Signers in the finalized transaction: owner/fee payer `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb` and lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx`.
- The transaction contains explicit compute-unit limit and price instructions before `PledgeAsset`.
- Fresh public verification after confirmation: `Pledged`, active lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx`, commitment sequence `1`.

This verifies the actual owner and lender signatures were accepted in one on-chain pledge.

## Real Phantom lender release

The user reported that the lender was funded with devnet SOL, selected in the same Phantom extension, and approved **Release pledge**. The app displayed “Transaction confirmed.” Independent read-only devnet checks then found:

- Release transaction: `5Fy3myPK8oJpxQ7aeFVwp5aRmS67EVtNnaoToZmS7vLNQ8So8ecN6tTQt2Eh2pZgciP7CgxWZ9Dn6U9ZqvsfLkEr`
- Slot `527269052`; RPC confirmation `finalized`; `meta.err: null`.
- Lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx` is the transaction signer and fee payer.
- Program log: `Instruction: ReleasePledge`, followed by program success.
- Fresh public verification: `Available`, `activeLender: null`, commitment sequence `1`.

## Real Phantom issuer redemption

The user switched Phantom back to issuer/owner `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb`, approved **Redeem receipt**, and the app displayed “Transaction confirmed.” Independent devnet checks found the exact on-chain signature in the table above at slot `527270166`, finalized with `meta.err: null`. The issuer is the transaction signer and fee payer. Program logs show `Instruction: RedeemAsset` and program success.

Fresh public verification after redemption returned `Redeemed`, `activeLender: null`, and commitment sequence `1`. The deployed program's pledge and redeem handlers both require `Available`; release requires `Pledged`. Accordingly, none can succeed from `Redeemed`. The Rust terminal-state test also checks failed post-redemption pledge, registration, and repeat redemption. No post-redemption transaction was submitted to devnet solely to demonstrate rejection.

Off-chain metadata for this receipt remains unavailable in Supabase and is not required for these on-chain transitions.

The Phase 4 indexer was refreshed after redemption. It upserted four receipt snapshots and indexed three new transactions/history events (pledge, release, redeem) at `2026-11-28T15:31:36.693Z`; registration had already been indexed. The index does not replace fresh on-chain verification.
