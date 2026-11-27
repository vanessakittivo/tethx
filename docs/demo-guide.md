# Synthetic devnet demonstration

This guide describes **synthetic demonstration records only**. No warehouse, lender, government agency or real asset is represented or claimed as integrated. The public evidence is in [`artifacts/devnet-demo-1795811045078.json`](../artifacts/devnet-demo-1795811045078.json). Program: [Tethx on devnet](https://explorer.solana.com/address/Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T?cluster=devnet).

The demonstration used distinct public identities: issuer `3FvoZLSo3Xzw8pCbX8scnKcNTFsqrJNL9sQnCwbXWWoN`, owner `6MdhQZqkE2vsAjMADqWy6V5Kdp5VrcgMeuGzqARxZBV6`, lender A `3W3erMhBwKE28AzJN6sYSnNprAsLSRte6ztVvg8nqKgN`, and lender B `2zs8mtTVULMkuChoMFsYvQeQzZD5Utu1XWsMhk6tdZLh`. The admin and fee payer was `Dp9Q3C98gUcYG46T4Ni8bcSoPXzeJYdyeb436pggobZP`. The role signers were ephemeral and their private keys were neither printed nor saved.

The receipt PDA is [`45aw9VLGpKPFvKn69owb94pZf9ZK5UfyD24xftFi7WuH`](https://explorer.solana.com/address/45aw9VLGpKPFvKn69owb94pZf9ZK5UfyD24xftFi7WuH?cluster=devnet). Its unique synthetic receipt identifier and SHA-256 commitment are recorded in the evidence JSON. The script generates new values on every run.

## Successful transactions

| Step | Devnet transaction |
| --- | --- |
| Initialize protocol | [`5UeBDQm3…AChVA2D`](https://explorer.solana.com/tx/5UeBDQm3WFHgwxBGfPSWvuYiiqKd2mKUT9LaX4xoria5kA4ZzyFjgWfEvrNCdBNjQ4uWdAPScyQKcnUytAChVA2D?cluster=devnet) |
| Authorize synthetic issuer | [`2maZDw3P…FiLAAt`](https://explorer.solana.com/tx/2maZDw3PrhLbjeyC8gN6V4D5oz9JSjaztoSxAChK4Tjr8WKUCC8B4CWy2dckuseVP7Xo5ErGiZukamz26QFiLAAt?cluster=devnet) |
| Authorize lender A | [`5qcPDrdC…kUyzF`](https://explorer.solana.com/tx/5qcPDrdCshFueHhVXamqscGJ7mDhijcoHmM9KtYhPxy1wLe2y1zTemMVobt2s3cPkRWqM6cSwBwJNEKnodTkUyzF?cluster=devnet) |
| Authorize lender B | [`5NQTcy6b…tA17u`](https://explorer.solana.com/tx/5NQTcy6bksDWLz4UZDR94CcsPUY42XHJCa8LFz1tWAEgQoVTi1egxisexp1HKzSjBgYYQuCd9NwjbimjCTUtA17u?cluster=devnet) |
| Fund synthetic issuer with 0.01 devnet SOL | [`5zspZraH…WQ5Q`](https://explorer.solana.com/tx/5zspZraHToVe61uWb7HdkLVzg1GSvbirjkqSeudnv7WX6GH7KCrYrNg6R9CvdR3pwJ2bXKor3VftXyJvJeaXWQ5Q?cluster=devnet) |
| Register synthetic receipt | [`9WQpeDZD…4Nymu`](https://explorer.solana.com/tx/9WQpeDZD5k9euLBiT9kSXTGNJZKYCTFtW8Kige3ZYS5LbTbXByA6VbYHcEaSjL8WWh6Jj6kEmYJBXJCqET4Nymu?cluster=devnet) |
| Pledge to lender A | [`5Te9QhDW…F9rF`](https://explorer.solana.com/tx/5Te9QhDW71ogemx3ySEVh7T6vSoXYRgegH2Ssi5eVCo9QtAAdTL3mgdf3ZspDaX8zXd2Vr2yFrf9Nbr8u6pF9rF?cluster=devnet) |
| Release by lender A | [`4uEmyNrJ…jpPqv`](https://explorer.solana.com/tx/4uEmyNrJ6GMiTpNy89LPVzpLoHEVcjXayY5dhfxnHbTK2ntkwVYngmHULBP8dcBy54DLhcwX2p1dcGioQMGjpPqv?cluster=devnet) |
| Redeem by issuer | [`2NsSEU3J…xXP9`](https://explorer.solana.com/tx/2NsSEU3JUAxZNDyP3FPr8xQx3eGbptgEfpxGFKoWnrcTRskJwJKv9JPcpL8mch74oAxkL7ttKgksU3Xd2xEExXP9?cluster=devnet) |

The receipt was read directly from devnet after registration (**Available**, sequence 0), pledge (**Pledged**, sequence 1), release (**Available**, sequence 1), and redemption (**Redeemed**, sequence 1).

## Rejected transactions

Each rejected instruction first failed preflight simulation, then was deliberately submitted with `skipPreflight` and confirmed as failed on-chain. These are actual failed transactions, not successful state changes or invented outputs.

| Attempt | On-chain error | Failed devnet transaction |
| --- | --- | --- |
| Competing lender B pledge | `Custom(6004)`, AssetNotAvailable | [`XxGXLvrh…Vxnvx`](https://explorer.solana.com/tx/XxGXLvrh2mChs3sUX6opNrppkw9emYr7TVuiv2A4XYWEHhJkqn8jqypfK5XgBEHwRJNYMontYJ95Ejip1zVxnvx?cluster=devnet) |
| Redeem while pledged | `Custom(6004)`, AssetNotAvailable | [`62vG7EJn…7enY`](https://explorer.solana.com/tx/62vG7EJnbmkerzFQi5yqTart4EvPU1vRc2F6LDkCz75XksazxDAn2fN6ga3tGkn9HAKW1FVzPAS8aUnNJ6yn7enY?cluster=devnet) |
| Release by lender B | `Custom(6006)`, WrongLender | [`5aMRFciM…xtm9`](https://explorer.solana.com/tx/5aMRFciMhGhbSdharzGJ13uQjbBxk5uir7T7entg9y2dCp9u3aAtVYUyPTya1xvHMW2ttZJyTKKyHVrZWbRdxtm9?cluster=devnet) |
| Pledge after redemption | `Custom(6004)`, AssetNotAvailable | [`515vjnX1…Qhaq`](https://explorer.solana.com/tx/515vjnX1Cn6wm74SBDByd8rDiJA9t8f7bwHj8ebhcWWctXQkZZ9JNGJLLDCp5ama5pX2iYzJna4CLZNexG8yQhaq?cluster=devnet) |

## Final direct account read

The devnet receipt account is owned by the Tethx program, has a valid `AssetReceipt` discriminator and 196-byte data length, and decodes to **Redeemed**, sequence **1**, active lender `11111111111111111111111111111111` (the empty public key). The receipt remains on-chain, so its canonical identity cannot be registered again.

Run the reproducible script from a checkout with the built IDL and installed Node dependencies:

```bash
node scripts/devnet-demo.mjs --check
node scripts/devnet-demo.mjs
```

On reruns, the existing protocol config is verified and reused; fresh role identities and a new uniquely named synthetic receipt are generated. The script requires a funded local devnet fee-payer keypair at `~/.config/solana/id.json` or the optional `TETHX_WALLET_KEYPAIR` path. It never writes private keys. Public results are saved under `artifacts/`.
