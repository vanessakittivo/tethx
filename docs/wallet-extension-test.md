# Real Phantom extension check

The issuer/owner `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb` and lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx` have confirmed authorization records on Solana devnet. One Phantom extension completed registration, owner and lender co-signing of the same pledge transaction, lender release, and issuer redemption. All four transactions were independently verified as finalized; see [the transaction evidence](../artifacts/manual-phantom-pledge.md).

Receipt `4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv` is terminal **Redeemed**, with no active lender and commitment sequence 1. Do not try to pledge, release, or redeem it again.

## Final deployed HTTPS connector check

This checks whether the deployed origin connects to the same Phantom accounts. It requires **no new transaction, signature, or devnet SOL**.

1. Put Phantom in Testnet Mode for **Solana devnet** and select issuer `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb`.
2. Open [the deployed dashboard](https://tethx01.vercel.app/dashboard) in the browser that has Phantom. Click **Connect Wallet**, choose **Phantom**, and approve the connection request. The header should show the issuer's shortened address; the dashboard should say **On-chain roles: issuer**.
3. Click the shortened address in the header, check that the full public address is the issuer address above, then click **Disconnect**. The header should return to **Connect Wallet**.
4. Switch Phantom to lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx`. Connect again on the same HTTPS dashboard. The header should show the lender's shortened address and the dashboard should say **On-chain roles: lender**. Check the full address in the header menu, then disconnect.
5. Without a wallet, open [the protocol demo](https://tethx01.vercel.app/demo), choose **Verify live state**, keep the **Real Phantom lifecycle receipt** selected, and click **Verify live state**. The fresh result should show the receipt address, **Redeemed**, **None** for active lender, sequence **1**, a verification timestamp, and a Solana Explorer link.

If Phantom offers a signing or transaction prompt during this connector-only check, reject it and report the page, button, selected public address, and prompt text. No recovery phrase or private key should be shared. A different live transaction lifecycle would require a new uniquely identified synthetic receipt and separate explicit approval; the completed receipt above must remain unchanged.
