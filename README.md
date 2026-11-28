# Tethx

**One asset. One active claim.**

Tethx is an open collateral coordination protocol built on Solana. It enables participating financial institutions to verify asset commitments, prevent conflicting pledges and enforce collateral release conditions through programmable on-chain rules. The Anchor program and Next.js app target **devnet**. The public website is at `/`; the functional app begins at `/dashboard`.

**Live website:** [tethx01.vercel.app](https://tethx01.vercel.app/)

Tethx prevents conflicting pledges against the same registered canonical receipt identity **within participating systems**. It does not establish physical asset existence, legal ownership, legal collateral priority, or pledges outside Tethx. No institution integration is claimed.

## Status

- Program ID: [`Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T`](https://explorer.solana.com/address/Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T?cluster=devnet)
- [Finalized deployment transaction](https://explorer.solana.com/tx/382Bx7ChZrJjcQeSqP5zYiUTheTwF2pxS31pZEAo7ZDfAesowEmtoY1njSAJxmHzHCprVT6s4E6iq16nNA6TsCEx?cluster=devnet)
- Upgrade authority: `Dp9Q3C98gUcYG46T4Ni8bcSoPXzeJYdyeb436pggobZP`
- Native source SHA-256: `105c28cad0d2b0ac04fa03d3cea953ab3245927e3d8beb89e70a4647f61eaddd`
- Deployed binary SHA-256: `369c2d8706c1223dd7bc1306678f9f27580442165d8d470cbd3552dc30bf6f45`
- A devnet program dump matched the local binary byte for byte.
- Program source: `anchor/programs/tethx/src/lib.rs`
- Tests: `anchor/programs/tethx/src/tests.rs`
- Rust toolchain requested by template: 1.96
- Anchor dependency: 1.1.2; LiteSVM: 0.16.0; Solana SDK: 4.0.1
- Installed frontend packages: Next.js 16.4.6, React 19.2.3, Solana Kit 6.10.0
- Verified in native WSL: `anchor build` succeeded; LiteSVM `cargo test --locked` passed 7 tests (six protocol tests plus Anchor's ID test)
- [Synthetic devnet demonstration evidence](artifacts/devnet-demo-1795811045078.json): registration, pledge, rejected conflicts, release and redemption
- [Fresh devnet demonstration evidence](artifacts/devnet-demo-1795814962216.json) and [browser-submitted transactions](artifacts/browser-live-transactions.json)

## Application

Run `npm install` and `npm run dev`, then open `/dashboard`. Routes: `/dashboard`, `/assets`, `/assets/new`, `/assets/[id]`, `/commitments`, `/verify`, `/activity`, `/demo`, `/docs`. Public reads and verification need no wallet. `NEXT_PUBLIC_SOLANA_RPC_URL` may point to another **devnet** RPC endpoint; do not point it to mainnet.

The `/` route is the separate marketing homepage. It uses the approved copper and champagne sculpture, Satoshi and General Sans, scroll-linked motion, and reduced-motion support. The sculpture is a single image with shallow motion, not a reconstructed 3D model; the glass layers approximate refraction rather than physically simulating it. See [design system](docs/design-system.md).

The real-world asset carousel has six separate optimized photographs and pauses for hover, keyboard focus, touch, reduced motion, or its pause control. Its warehouse receipt panel describes the current prototype; the other five panels are clearly future opportunities. The warehouse photo depicts a plausible storage scene and is illustrative, not proof of a real warehouse or receipt.

Registration requires an on-chain authorized issuer. Pledge requires the receipt owner and authorized lender to sign one short-lived transaction. Release requires the active lender and matching sequence. Redemption requires the original issuer while the receipt is available. The UI checks roles and state for guidance; the Rust program enforces them. No seed phrase, private key, or administrator signing endpoint is present in the browser app.

The receipt hash is `SHA256("tethx:receipt:v1:" + trimmedIdentifier)`. The form commits a metadata hash and does not store plaintext fields on chain. Keep the original identifier and metadata to reproduce the hash. The Phase 2 demo hashed `{synthetic:true,receiptIdentifier,category:"warehouse-receipt"}`. The Phase 3 form appends commodity, quantity, unit, custodian and description in that order. Phase 4 stores the exact JSON preimage only when it matches the on-chain commitment; JSON key order is preserved.

### Phase 4 index and developer API

The read-only developer API serves `/api/v1/protocol`, `/api/v1/assets`, `/api/v1/assets/:receiptPda` and `/api/v1/assets/:receiptPda/verify`. Every status response uses a fresh Solana devnet read. RPC failure returns 503; cached Supabase status is never substituted. See `/docs` for examples and limits.

The local migration is in `supabase/migrations/`. It creates asset metadata, receipt references, indexed transactions, commitment history and synchronization checkpoints. All tables have RLS. Public roles have SELECT only on the four public index tables; checkpoint rows and all writes remain private to the server role. Metadata ingestion accepts only the exact preimage of a confirmed on-chain registration and never overwrites an existing row. Indexing failures do not undo a successful Solana transaction.

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for optional public reads. Configure `SUPABASE_SECRET_KEY` **only on the server** for metadata ingestion and `npm run sync:index`. The indexer requires a running local Tethx server (`TETHX_APP_URL`, default `http://127.0.0.1:3000`) and reads at most 100 live receipts per run; it refuses to silently truncate. Do not put the secret key under `NEXT_PUBLIC_` or commit it. See [Phase 4 integration notes](docs/phase4-data-api.md).

The six-stage protocol demo plays back genuine historical devnet signatures from one synthetic receipt, including failed negative tests. Playback is not a new transaction. Its live verification panel performs fresh on-chain reads for either that receipt or the separate real-Phantom receipt. A new transaction case needs funded and authorized wallets. The browser does not automate administrator setup or deliberate fee-incurring failures.

### Real Phantom compatibility

One Phantom extension completed the full lifecycle on the **same** devnet receipt: issuer registration, owner and lender signatures on one pledge transaction, authorized lender release, and issuer redemption. The issuer and lender switched accounts without refreshing between pledge signatures. All four transactions were independently verified as finalized. The receipt is now terminal **Redeemed**, with no active lender and commitment sequence 1. See [the complete transaction evidence](artifacts/manual-phantom-pledge.md). No wallet recovery phrase or private key was sent to the app.

The app self-hosts the user-supplied Satoshi and General Sans variable WOFF2 files through `next/font/local`. Their ITF Free Font License copies are in `docs/licenses/`. The fonts are loaded from the app itself, with no external font request.

### Browser tests

Run `npm run build` then `npm run test:browser`. Playwright uses installed Chrome and starts the app on `127.0.0.1:3001`; it checks all nine app routes, homepage desktop/mobile layouts, scroll reversal, public verification, replay, RPC failure, wallet connection and simulated co-sign edge cases. Desktop and mobile screenshots are saved in `artifacts/screenshots/`. The automated live test is opt-in because it spends devnet SOL and needs the local deployment authority to authorize disposable test roles. Run `node scripts/devnet-demo.mjs --browser-fixture` under WSL, then `npm run test:browser:live` on Windows. The fixture stores only **synthetic** test seeds in `/tmp/tethx-browser-fixture.json`; remove that file after the test. The browser never receives the private seeds: Playwright's Node process signs for its isolated test wallets. This is a test harness, not a production wallet extension. The separate real Phantom test above verifies extension compatibility.

### Local installation

Use Node.js 20 or newer and an installed Chrome browser:

```powershell
npm ci
Copy-Item .env.example .env.local
npm run dev
```

Open `http://localhost:3000/` for the website or `http://localhost:3000/dashboard` for the app. Edit `.env.local` with your devnet RPC and optional Supabase project settings. Never add a private key to a `NEXT_PUBLIC_` variable. To run the frontend checks:

```powershell
npx tsc --noEmit
npm run lint
npm run build
npm run test:browser
npm audit --omit=dev
```

### Public deployment

Set `NEXT_PUBLIC_SOLANA_RPC_URL` to a Solana **devnet** HTTPS RPC URL and `NEXT_PUBLIC_SITE_URL` to the final HTTPS site origin. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for public metadata/index reads. `SUPABASE_SECRET_KEY` is server-only and enables metadata ingestion; the indexer runs separately and is not a public signing endpoint. Never deploy a wallet keypair, administrator key, deployment authority, or seed phrase. The public verifier and developer API perform fresh on-chain reads without login. Transaction actions require the user's connected wallet and on-chain authorization.

## Build and test

Install Rust, the Solana CLI and Anchor CLI compatible with the pinned dependencies. On this machine they are in Ubuntu WSL, so start that shell from PowerShell:

```powershell
wsl -d Ubuntu
```

Then run in WSL from the repository root (currently `/mnt/c/Users/vanessa/Downloads/tethx`):

```bash
export NO_DNA=1
cd anchor
anchor keys list
anchor build
cargo test --locked
```

The tests load `anchor/target/deploy/tethx.so`; build must run first. The program keypair lives at `anchor/target/deploy/tethx-keypair.json` and is excluded from Git. Back it up securely before cleaning build output. Never commit or share it.

On this machine, compiling LiteSVM under `/mnt/c` stalled in filesystem I/O. The passing run used a copy on WSL's native filesystem. From the repository root in WSL, the repeatable test commands are:

```bash
mkdir -p ~/tethx-phase1/anchor/programs ~/tethx-phase1/anchor/target/deploy
cp anchor/Cargo.toml anchor/Cargo.lock anchor/rust-toolchain.toml ~/tethx-phase1/anchor/
cp -r anchor/programs/. ~/tethx-phase1/anchor/programs/
cp anchor/target/deploy/tethx.so ~/tethx-phase1/anchor/target/deploy/
cd ~/tethx-phase1/anchor
cargo test --locked
```

See [architecture](docs/architecture.md), [threat model](docs/threat-model.md), [devnet deployment](docs/devnet-deployment.md), [demo guide](docs/demo-guide.md), [hackathon history](docs/hackathon-history.md), and [wallet extension test](docs/wallet-extension-test.md).

## Remaining phases

The website and functional app are implemented, with the visual limitations above. Independent security review and production financial integrations remain future work. This is a **devnet prototype, not an audited financial protocol**. The current warehouse receipt workflow does not verify physical ownership, legal title or commitments outside Tethx.
