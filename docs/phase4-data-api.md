# Phase 4 data and API operations

## Configure

The application uses Solana devnet for every authoritative state read. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` for supplementary public reads. Set `SUPABASE_SECRET_KEY` only in ignored local or hosting server secrets when ingestion and indexing are enabled. `.env.example` contains placeholders; `.env.local` is ignored by Git.

Apply `supabase/migrations/20261128091235_tethx_index.sql` to the dedicated Tethx project before enabling ingestion. Check RLS and grants after migration. Public roles can read `registered_receipts`, `asset_metadata`, `indexed_transactions` and `commitment_history`. They cannot write any table or read `sync_checkpoints`. The server key bypasses RLS and must stay server-side.

Run `npm run dev`, then `npm run sync:index` with the server-only key available to the script. `TETHX_APP_URL` overrides the default local URL. The script reads the fresh `/api/v1/assets` response, writes cache rows with `last_synced_at`, indexes up to 100 recent program signatures and stores successful commitment transitions when their sequence can be derived without guessing. It stops instead of silently indexing a partial registry. Run it again after new devnet transactions; a production schedule and distributed rate limiter are not yet configured.

## Developer verification

`GET /api/v1/assets/:receiptPda/verify` returns fresh Solana account status, issuer, owner, lender, sequence, metadata commitment, network, timestamp and Explorer URL. `metadata.state` separately reports `verified`, `mismatch`, `not_found` or `unavailable`. The `verified` value applies only to the off-chain bytes matching the on-chain hash, not to physical inventory. Invalid addresses return 400, absent receipts 404, rate limits 429 and fresh RPC failures 503. Clients must never use a cached index row as a substitute for a failed live verification.

The API uses a local 60 requests/minute per-source limiter. Because process memory is not shared across replicas, configure a distributed gateway or edge rate limit before public production traffic.

## Current limitations

The program remains upgradeable and on devnet. Receipt identity is issuer scoped. Tethx cannot establish legal ownership, external liens, physical inventory or cross-issuer uniqueness. A real browser wallet extension check remains separate from the synthetic Wallet Standard harness.
