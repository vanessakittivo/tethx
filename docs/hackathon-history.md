# Hackathon development history

Tethx was built during the 2026 Solana hackathon as an unaudited **devnet prototype**. The [public repository](https://github.com/vanessakittivo/tethx) preserves the development checkpoints; the [live application](https://tethx01.vercel.app/) is the current hosted frontend.

| Stage | Implemented during the hackathon | Evidence |
| --- | --- | --- |
| Protocol | Original Rust/Anchor program for issuer and lender authorization, canonical receipt registration, one active pledge, authorized release and terminal redemption | [Program source](../anchor/programs/tethx/src/lib.rs), [devnet deployment](devnet-deployment.md) |
| Functional application | Next.js asset registry, wallet connection, single-Phantom sequential owner/lender signing, public verification and transaction states | [Architecture](architecture.md), [wallet test](../artifacts/manual-phantom-pledge.md) |
| Data and API | Supabase metadata/index tables with RLS; fresh Solana RPC verification API that never substitutes cached status | [Operations](phase4-data-api.md), [migration](../supabase/migrations/20261128091235_tethx_index.sql) |
| Website and demonstration | Editorial homepage, locally hosted Satoshi and General Sans, asset carousel, six-stage historical transaction walkthrough, fresh live receipt reads | [Design system](design-system.md), [synthetic evidence](../artifacts/devnet-demo-1795811045078.json) |
| Testing and release | Rust tests, TypeScript/lint/build checks, desktop/mobile Playwright checks, real Phantom lifecycle, GitHub publication and Vercel deployment | [Real Phantom evidence](../artifacts/manual-phantom-pledge.md), [browser screenshots](../artifacts/screenshots/) |

The synthetic negative-test receipt and the real Phantom receipt are distinct histories. The walkthrough uses only the synthetic receipt's linked transactions; live verification can read either receipt independently. The program has not been redeployed for website polish.

The prototype cannot establish physical asset existence, legal ownership, legal collateral priority, external liens or pledges outside participating Tethx systems. It is not independently audited and the devnet program remains upgradeable. The homepage hero is image-based motion with CSS glass styling; it is not a reconstructed 3D model or physically simulated optical refraction.
