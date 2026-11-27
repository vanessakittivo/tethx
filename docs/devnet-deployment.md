# Devnet deployment

Tethx is deployed on **Solana devnet** at [`Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T`](https://explorer.solana.com/address/Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T?cluster=devnet). The [deployment transaction](https://explorer.solana.com/tx/382Bx7ChZrJjcQeSqP5zYiUTheTwF2pxS31pZEAo7ZDfAesowEmtoY1njSAJxmHzHCprVT6s4E6iq16nNA6TsCEx?cluster=devnet) is finalized. The program account is executable, with 226,504 bytes of program data at `9jr99V6GbDb1MCpuaW88hjXF6kZkyk7aZAmc8pV3FSZA`. Its upgrade authority is `Dp9Q3C98gUcYG46T4Ni8bcSoPXzeJYdyeb436pggobZP`.

The authoritative source is `C:\Users\vanessa\Downloads\tethx`. The native WSL build copy is `/home/vanessa005/tethx-phase1`. The Rust source hashes were identical before build. Source SHA-256: `105c28cad0d2b0ac04fa03d3cea953ab3245927e3d8beb89e70a4647f61eaddd`. Binary SHA-256: `369c2d8706c1223dd7bc1306678f9f27580442165d8d470cbd3552dc30bf6f45`. A `solana program dump` from devnet matched the local binary byte for byte. The binary, IDL and typed client were copied back to the authoritative repository. The private program keypair remains ignored by Git.

## Reproduce the build and tests

These commands run inside Ubuntu WSL. Preserve and back up `anchor/target/deploy/tethx-keypair.json` before any clean or copy operation. Do not print or commit its contents.

```bash
cd /mnt/c/Users/vanessa/Downloads/tethx
mkdir -p ~/tethx-phase1/anchor/programs ~/tethx-phase1/anchor/target/deploy
cp anchor/Cargo.toml anchor/Cargo.lock anchor/rust-toolchain.toml anchor/Anchor.toml ~/tethx-phase1/anchor/
cp -r anchor/programs/. ~/tethx-phase1/anchor/programs/
cp anchor/target/deploy/tethx-keypair.json ~/tethx-phase1/anchor/target/deploy/
chmod 600 ~/tethx-phase1/anchor/target/deploy/tethx-keypair.json
sha256sum anchor/programs/tethx/src/lib.rs ~/tethx-phase1/anchor/programs/tethx/src/lib.rs
cd ~/tethx-phase1/anchor
solana address -k target/deploy/tethx-keypair.json
export NO_DNA=1
anchor build
cargo test --locked
```

Confirm the keypair address, `declare_id!`, `Anchor.toml` and IDL address all match the documented program ID. Do not regenerate the existing Tethx keypair.

## Deploy or upgrade

Use a funded **devnet** wallet. Check `solana config get`, `solana address`, `solana balance --url devnet`, and `solana rent 226549 --url devnet` first. For a new deployment, provide a named, ignored temporary buffer keypair so a failed CLI run does not print a recovery phrase. The successful deployment used QUIC transport:

```bash
cd ~/tethx-phase1/anchor
test -f target/deploy/tethx-buffer-keypair.json || \
  solana-keygen new --silent --no-bip39-passphrase -o target/deploy/tethx-buffer-keypair.json
chmod 600 target/deploy/tethx-buffer-keypair.json
solana program deploy target/deploy/tethx.so \
  --program-id target/deploy/tethx-keypair.json \
  --buffer target/deploy/tethx-buffer-keypair.json \
  --url devnet --use-quic --output json
solana program show Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T --url devnet
solana program dump Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T target/deploy/tethx-devnet-dump.so --url devnet
cmp target/deploy/tethx.so target/deploy/tethx-devnet-dump.so
```

The first attempt through the shared public RPC hit HTTP 429 and failed. Its temporary buffer was closed and its rent reclaimed before the successful QUIC retry. The [official Solana RPC documentation](https://solana.com/developers/docs/rpc) notes that public endpoints are rate limited. The CLI's public devnet airdrop endpoint is also [closed](https://solana.com/developers/cookbook/development/airdrops-and-faucets); use the [official web faucet](https://faucet.solana.com/) or a dedicated devnet RPC and funding source.

## Typed client and demo

Codama's Windows CLI hit an ESM path bug, so the typed client was generated under native WSL from the rebuilt IDL and copied to `app/generated/tethx`. To reproduce, copy `package.json`, `package-lock.json`, `codama.json`, and `anchor/target/idl/tethx.json` into the same paths in a native WSL checkout, run `npm ci` and `npm run codama:js`, then copy `app/generated/tethx` back. The existing `app/generated/vault` remains until the starter UI is migrated in Phase 3.

Run `node scripts/devnet-demo.mjs --check` for a read-only program check, then `node scripts/devnet-demo.mjs` from a checkout with installed Node dependencies and the built IDL. The script creates new ephemeral role identities and a unique **synthetic** receipt each run. It reads the configured local fee-payer keypair but never prints or saves private key material. Public transaction evidence is written to `artifacts/`.
