import { AccountRole, address, appendTransactionMessageInstructions, blockhash, compileTransaction, createTransactionMessage, getBase64EncodedWireTransaction, getCompiledTransactionMessageDecoder, getTransactionDecoder, getTransactionEncoder, setTransactionMessageFeePayer, setTransactionMessageLifetimeUsingBlockhash, type ReadonlyUint8Array } from "@solana/kit";
import { findLenderRecordPda } from "../generated/tethx/pdas";
import { getPledgeAssetInstructionDataEncoder } from "../generated/tethx/instructions/pledgeAsset";
import { PROGRAM_ID, rpc } from "./protocol";
import type { WalletSession } from "./wallet/types";

const encoder = getTransactionEncoder();
const decoder = getTransactionDecoder();
const COMPUTE_BUDGET_PROGRAM = address("ComputeBudget111111111111111111111111111111");

export type PendingPledge = {
  asset: string;
  owner: WalletSession;
  lenderAddress: string;
  ownerSignedBytes: Uint8Array;
  messageBytes: Uint8Array;
  lastValidBlockHeight: number;
};

export async function beginPledge(asset: string, owner: WalletSession, lenderAddress: string): Promise<PendingPledge> {
  if (!owner.signTransaction) throw new Error("The owner wallet must support signing without sending.");
  const lender = address(lenderAddress);
  if (owner.account.address === lender) throw new Error("Owner and lender must have distinct addresses.");
  const latest = await rpc<{ value: { blockhash: string; lastValidBlockHeight: number } }>("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const [lenderRecord] = await findLenderRecordPda({ lender });
  const ix = { programAddress: PROGRAM_ID, accounts: [
    { address: owner.account.address, role: AccountRole.WRITABLE_SIGNER },
    { address: lender, role: AccountRole.READONLY_SIGNER },
    { address: lenderRecord, role: AccountRole.READONLY },
    { address: address(asset), role: AccountRole.WRITABLE },
  ], data: getPledgeAssetInstructionDataEncoder().encode({}) };
  // Phantom otherwise adds a priority-fee instruction to an unsigned transaction,
  // changing the message before the owner signs. Set both budget values explicitly.
  const computeLimit = { programAddress: COMPUTE_BUDGET_PROGRAM, accounts: [], data: new Uint8Array([2, 64, 13, 3, 0]) }; // 200,000 units
  const computePrice = { programAddress: COMPUTE_BUDGET_PROGRAM, accounts: [], data: new Uint8Array([3, 1, 0, 0, 0, 0, 0, 0, 0]) }; // 1 micro-lamport/unit
  const message = appendTransactionMessageInstructions([computeLimit, computePrice, ix], setTransactionMessageLifetimeUsingBlockhash({ blockhash: blockhash(latest.value.blockhash), lastValidBlockHeight: BigInt(latest.value.lastValidBlockHeight) }, setTransactionMessageFeePayer(owner.account.address, createTransactionMessage({ version: 0 }))));
  const original = compileTransaction(message);
  const originalWire = new Uint8Array(encoder.encode(original));
  const localRoundTrip = decoder.decode(originalWire);
  if (!sameBytes(localRoundTrip.messageBytes, original.messageBytes)) {
    throw new Error("Local transaction serialization changed the message before Phantom received it.");
  }
  const ownerSignedBytes = await owner.signTransaction(originalWire, "solana:devnet");
  const ownerSigned = decoder.decode(ownerSignedBytes);
  await verify(ownerSigned, owner, original.messageBytes);
  return { asset, owner, lenderAddress: lender, ownerSignedBytes, messageBytes: new Uint8Array(original.messageBytes), lastValidBlockHeight: latest.value.lastValidBlockHeight };
}

export async function finishPledge(pending: PendingPledge, lender: WalletSession, onStep: (step: string) => void): Promise<string> {
  if (!lender.signTransaction) throw new Error("The lender wallet must support signing without sending.");
  if (lender.account.address !== pending.lenderAddress) throw new Error(`Select lender ${pending.lenderAddress} in Phantom before continuing.`);
  await checkBlockHeight(pending.lastValidBlockHeight);
  const ownerSigned = decoder.decode(pending.ownerSignedBytes);
  await verify(ownerSigned, pending.owner, pending.messageBytes);
  onStep("Awaiting lender authorization in Phantom");
  const lenderSigned = decoder.decode(await lender.signTransaction(pending.ownerSignedBytes, "solana:devnet"));
  await verify(lenderSigned, lender, pending.messageBytes);
  // Merge only signatures independently verified over identical message bytes.
  const combined = { ...lenderSigned, signatures: { ...lenderSigned.signatures, [pending.owner.account.address]: ownerSigned.signatures[pending.owner.account.address] } };
  await verify(combined, pending.owner, pending.messageBytes);
  await verify(combined, lender, pending.messageBytes);
  await checkBlockHeight(pending.lastValidBlockHeight);
  onStep("Submitting both signatures to devnet");
  const signature = await rpc<string>("sendTransaction", [getBase64EncodedWireTransaction(combined), { encoding: "base64", skipPreflight: false, preflightCommitment: "confirmed" }]);
  onStep("Waiting for devnet confirmation");
  for (let attempt = 0; attempt < 35; attempt++) {
    const statuses = await rpc<{ value: Array<{ err: unknown; confirmationStatus: string } | null> }>("getSignatureStatuses", [[signature], { searchTransactionHistory: true }]);
    const status = statuses.value[0];
    if (status?.err) throw new Error(`Transaction failed on chain: ${JSON.stringify(status.err)}`);
    if (status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized") return signature;
    await checkBlockHeight(pending.lastValidBlockHeight);
    await new Promise(resolve => setTimeout(resolve, 1200));
  }
  throw new Error(`Confirmation timed out. Check signature ${signature} before retrying.`);
}

async function checkBlockHeight(lastValidBlockHeight: number) {
  const height = await rpc<number>("getBlockHeight", [{ commitment: "confirmed" }]);
  if (height > lastValidBlockHeight) throw new Error("Blockhash expired before both authorizations completed. Restart the pledge with the owner account.");
}

async function verify(tx: ReturnType<ReturnType<typeof getTransactionDecoder>["decode"]>, wallet: WalletSession, message: ReadonlyUint8Array) {
  if (!sameBytes(tx.messageBytes, message)) {
    throw new Error(await describeMismatch(tx, wallet, message));
  }
  const signature = tx.signatures[wallet.account.address];
  if (!signature) throw new Error(`Required signature from ${wallet.account.address} is missing.`);
  const key = await crypto.subtle.importKey("raw", wallet.account.publicKey as BufferSource, { name: "Ed25519" }, false, ["verify"]);
  if (!await crypto.subtle.verify("Ed25519", key, new Uint8Array(signature) as BufferSource, new Uint8Array(message) as BufferSource)) throw new Error(`Signature from ${wallet.account.address} is invalid.`);
}

function sameBytes(a: ReadonlyUint8Array, b: ReadonlyUint8Array) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

async function describeMismatch(tx: ReturnType<ReturnType<typeof getTransactionDecoder>["decode"]>, wallet: WalletSession, expected: ReadonlyUint8Array) {
  const actual = tx.messageBytes;
  const first = Array.from({ length: Math.min(expected.length, actual.length) }).findIndex((_, i) => expected[i] !== actual[i]);
  const firstDifference = first < 0 ? Math.min(expected.length, actual.length) : first;
  const decode = getCompiledTransactionMessageDecoder();
  const before = decode.decode(expected);
  const after = decode.decode(actual);
  const changes: string[] = [];
  if (before.version !== after.version) changes.push(`version ${before.version} → ${after.version}`);
  if (JSON.stringify(before.header) !== JSON.stringify(after.header)) changes.push(`header ${JSON.stringify(before.header)} → ${JSON.stringify(after.header)}`);
  if (before.staticAccounts[0] !== after.staticAccounts[0]) changes.push(`fee payer ${before.staticAccounts[0]} → ${after.staticAccounts[0]}`);
  if (JSON.stringify(before.staticAccounts) !== JSON.stringify(after.staticAccounts)) changes.push(`account ordering ${before.staticAccounts.join("|")} → ${after.staticAccounts.join("|")}`);
  if (before.lifetimeToken !== after.lifetimeToken) changes.push(`blockhash ${before.lifetimeToken} → ${after.lifetimeToken}`);
  const formatInstructions = (items: readonly { programAddressIndex: number; accountIndices?: number[]; data?: ReadonlyUint8Array }[], keys: readonly string[]) => items.map(ix => ({ program: keys[ix.programAddressIndex], accounts: ix.accountIndices?.map(i => keys[i]), data: Array.from(ix.data || []).map(byte => byte.toString(16).padStart(2, "0")).join("") }));
  if ("instructions" in before && "instructions" in after) {
    const expectedInstructions = JSON.stringify(formatInstructions(before.instructions, before.staticAccounts));
    const returnedInstructions = JSON.stringify(formatInstructions(after.instructions, after.staticAccounts));
    if (expectedInstructions !== returnedInstructions) changes.push(`instructions ${expectedInstructions} → ${returnedInstructions}`);
  }
  if ("addressTableLookups" in before && "addressTableLookups" in after && JSON.stringify(before.addressTableLookups) !== JSON.stringify(after.addressTableLookups)) changes.push("address table lookups");
  const signature = tx.signatures[wallet.account.address];
  let signed: string = "missing signature";
  if (signature) {
    const key = await crypto.subtle.importKey("raw", wallet.account.publicKey as BufferSource, { name: "Ed25519" }, false, ["verify"]);
    const validOriginal = await crypto.subtle.verify("Ed25519", key, new Uint8Array(signature) as BufferSource, new Uint8Array(expected) as BufferSource);
    const validReturned = await crypto.subtle.verify("Ed25519", key, new Uint8Array(signature) as BufferSource, new Uint8Array(actual) as BufferSource);
    signed = `signature valid on original=${validOriginal}, returned=${validReturned}`;
  }
  const digest = async (bytes: ReadonlyUint8Array) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new Uint8Array(bytes) as BufferSource))).map(byte => byte.toString(16).padStart(2, "0")).join("").slice(0, 16);
  return `Transaction message mismatch (no submission). Fields: ${changes.join(", ") || "none after decode"}; lengths ${expected.length} → ${actual.length}; first differing byte ${firstDifference}; SHA-256 prefixes ${await digest(expected)} → ${await digest(actual)}; ${signed}.`;
}
