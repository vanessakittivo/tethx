# Real Phantom extension check

The issuer/owner `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb` and lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx` have confirmed authorization records on devnet. Use their two accounts in the same Phantom extension. Never share a recovery phrase.

The existing registered synthetic receipt is `4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv`. It was verified Available after the earlier failed pledge. Preserve this receipt; do not register another just for this test.

1. Open `http://localhost:3000/assets/4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv`. In Phantom, select owner `7LYzPAMHcL4BuHnBz6FbVAAJ5fttQWkKsidsj34YNMjb`. Connect or reconnect the page to Phantom. Confirm that the header and receipt detail show this exact owner.
2. In **Authorized lender public address**, enter `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx`. Wait for the on-chain lender authorization check to pass. Click **Sign as owner in Phantom** and approve only if Phantom shows the owner account. The transaction includes explicit compute budget instructions so Phantom should not add a priority fee instruction and change the message while signing. The page must then say **Owner signature verified**. Do not switch Phantom before this point.
3. Switch Phantom to lender `VJHR1x7n8wSCGCAaM9BaHYppVq31MtCeggrxugaqTtx` while keeping the same page open. Click **Sign as lender and submit**. Approve only if Phantom shows that exact lender. Both signatures must cover the same transaction. If the blockhash expires, restart from step 1 with a fresh owner signature. Confirm **Pledged** on the receipt page and at `http://localhost:3000/verify`. Record the pledge signature.
4. With lender still active, reconnect the page if necessary, then click **Release pledge** on the same receipt. Confirm **Available** at `/verify` and record the release signature.
5. Switch Phantom back to issuer/owner, reconnect the page, and click **Redeem receipt**. Confirm **Redeemed** at `/verify` and record the redemption signature.

If Phantom refuses the partially signed transaction, reports a different selected account, or rejects the request, stop and report the exact step and error. The app must not submit a transaction without both independently verified signatures. No off-chain metadata availability is required for these Solana transitions.
