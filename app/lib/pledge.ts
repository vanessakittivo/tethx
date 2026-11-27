import { AccountRole, address, appendTransactionMessageInstructions, blockhash, compileTransaction, createTransactionMessage, getBase64EncodedWireTransaction, getTransactionDecoder, getTransactionEncoder, setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type ReadonlyUint8Array } from "@solana/kit";
import { findLenderRecordPda } from "../generated/tethx/pdas";
import { getPledgeAssetInstructionDataEncoder } from "../generated/tethx/instructions/pledgeAsset";
import { PROGRAM_ID, rpc } from "./protocol";
import type { WalletSession } from "./wallet/types";

export async function pledgeWithTwoWallets(asset: string, owner: WalletSession, lender: WalletSession, onStep: (step: string) => void) {
  if (!owner.signTransaction || !lender.signTransaction) throw new Error("Both wallets must support signing a transaction without sending it.");
  if (owner.account.address === lender.account.address) throw new Error("Owner and lender must be distinct wallet addresses.");
  const latest = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const [lenderRecord] = await findLenderRecordPda({ lender: lender.account.address });
  const ix = { programAddress: PROGRAM_ID, accounts: [
    { address: owner.account.address, role: AccountRole.WRITABLE_SIGNER },
    { address: lender.account.address, role: AccountRole.READONLY_SIGNER },
    { address: lenderRecord, role: AccountRole.READONLY },
    { address: address(asset), role: AccountRole.WRITABLE },
  ], data: getPledgeAssetInstructionDataEncoder().encode({}) };
  const message = appendTransactionMessageInstructions([ix], setTransactionMessageLifetimeUsingBlockhash({blockhash:blockhash(latest.value.blockhash),lastValidBlockHeight:BigInt(latest.value.lastValidBlockHeight)}, setTransactionMessageFeePayer(owner.account.address, createTransactionMessage({version:0}))));
  const original = compileTransaction(message);
  const codec = getTransactionEncoder(), decoder = getTransactionDecoder();
  onStep("Awaiting owner authorization");
  const ownerSigned = decoder.decode(await owner.signTransaction(new Uint8Array(codec.encode(original)), "solana:devnet"));
  await verify(ownerSigned, owner, original.messageBytes);
  onStep("Awaiting authorized lender co-signature");
  const lenderSigned = decoder.decode(await lender.signTransaction(new Uint8Array(codec.encode(ownerSigned)), "solana:devnet"));
  await verify(lenderSigned, owner, original.messageBytes);
  await verify(lenderSigned, lender, original.messageBytes);
  const height = await rpc<number>("getBlockHeight", [{ commitment: "confirmed" }]);
  if (height > latest.value.lastValidBlockHeight) throw new Error("Blockhash expired before both authorizations were complete. Restart the pledge.");
  onStep("Submitting both signatures to devnet");
  const signature = await rpc<string>("sendTransaction", [getBase64EncodedWireTransaction(lenderSigned), { encoding: "base64", skipPreflight: false, preflightCommitment: "confirmed" }]);
  onStep("Waiting for devnet confirmation");
  for (let attempt = 0; attempt < 35; attempt++) {
    const statuses = await rpc<{ value: Array<{ err: unknown; confirmationStatus: string } | null> }>("getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
    const status = statuses.value[0];
    if (status?.err) throw new Error(`Transaction failed on chain: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return signature;
    const nextHeight = await rpc<number>("getBlockHeight", [{ commitment: "confirmed" }]);
    if (nextHeight > latest.value.lastValidBlockHeight) throw new Error(`Blockhash expired before confirmation. Check signature ${signature} before retrying.`);
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  throw new Error(`Confirmation timed out. Check signature ${signature} before retrying.`);
}
async function verify(tx: ReturnType<ReturnType<typeof getTransactionDecoder>["decode"]>, wallet: WalletSession, message: ReadonlyUint8Array) {
  if (tx.messageBytes.length !== message.length || !tx.messageBytes.every((b,i)=>b===message[i])) throw new Error("Wallet changed the transaction message; authorization was stopped.");
  const signature = tx.signatures[wallet.account.address];
  if (!signature) throw new Error(`Required signature from ${wallet.account.address} is missing.`);
  const key = await crypto.subtle.importKey("raw", wallet.account.publicKey as BufferSource, { name: "Ed25519" }, false, ["verify"]);
  if (!await crypto.subtle.verify("Ed25519", key, new Uint8Array(signature) as BufferSource, new Uint8Array(message) as BufferSource)) throw new Error(`Signature from ${wallet.account.address} is invalid.`);
}
