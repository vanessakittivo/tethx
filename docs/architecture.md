# Protocol architecture

One `protocol` PDA stores the administrator. The administrator can create issuer and lender authorization PDAs, but has no instruction to alter an asset or release a pledge.

An issuer's receipt PDA is derived from `["asset", issuer public key, canonical receipt hash]`. The hash should be computed from a normalized external identifier using a published, consistent normalization rule; the program cannot determine whether two different identifiers refer to the same physical asset. Duplicate PDA initialization fails and redemption leaves the account in place permanently.

The receipt stores issuer, owner, category code, metadata commitment hash, status, active lender, monotonic commitment sequence and timestamps. The pledge lives inside this single writable account, so competing Solana transactions serialize on the same account. Owner and authorized lender both sign a pledge. Only the active lender signs a release, supplying the current sequence. Only the issuer signs redemption, which requires an available receipt.

No documents or sensitive financial data belong on-chain. Category codes and metadata hashes need an off-chain schema and discovery index in a later phase. Solana remains authoritative for status.

## Phase 3 application

The UI reads `getProgramAccounts` for dashboard/registry, `getAccountInfo` for receipts and role PDAs, and `getSignaturesForAddress` for activity. Public verification derives the asset PDA or accepts its address. All reads use devnet. RPC failures are explicit; replay evidence is never presented as live account data.
Direct receipt and role reads verify program ownership, account size and discriminator before decoding. A lookalike account owned by another program cannot be displayed as a valid Tethx receipt.

Single-authority instructions use Wallet Standard through Solana Kit. Pledge uses two distinct Wallet Standard sessions supporting `signTransaction`. The owner is fee payer. The app compiles one versioned transaction with a recent blockhash, asks owner then lender to sign the exact message, verifies both Ed25519 signatures and unchanged message bytes, checks block height, submits it, and polls confirmation. A wallet that removes or modifies the first signature is rejected.

The registration form hashes descriptive metadata client-side. The chain does not retain plaintext fields.

## Phase 4 data path

The browser submits the exact metadata JSON string after a confirmed registration. A server route verifies the receipt PDA, program ownership, on-chain metadata hash and registration transaction before making an insert-only write with a server-only Supabase key. JSON key order is retained because reserializing from `jsonb` would change the existing commitment hash. Reads recalculate SHA-256 on the stored UTF-8 string and compare it with the live receipt. A mismatch suppresses the description and displays an integrity warning.

The public developer API obtains receipt state from fresh Solana RPC account data, checks owner, discriminator, size and PDA derivation, and responds with `Cache-Control: no-store`. Supabase only adds description and indexed transaction labels. The sync script indexes current receipt references and bounded transaction history, writing `last_synced_at` timestamps. It never asserts that a cached status is current chain state. The metadata schema still needs explicit versioning and third-party physical and legal validation before institution integration.
