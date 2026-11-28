import { hex, PROGRAM_ID, rpc } from "../../../lib/protocol";
import { json, parseAddress, rateLimited, verifiedReceipt } from "../../../lib/server/api";
import { canonicalMetadataHash } from "../../../lib/server/metadata";
import { upsertMetadata } from "../../../lib/server/supabase";
export const dynamic = "force-dynamic";

type ChainTransaction = { meta: { err: unknown; logMessages?: string[] } | null; transaction: { message: { accountKeys: Array<string | { pubkey: string }> }; signatures: string[] } } | null;
export async function POST(request: Request) {
  if (rateLimited(request)) return json({ error: "rate_limited" }, 429);
  if (Number(request.headers.get("content-length") || "0") > 10_000) return json({ error: "payload_too_large" }, 413);
  try {
    const body = await request.text();
    if (body.length > 10_000) return json({ error: "payload_too_large" }, 413);
    const input = JSON.parse(body) as { receiptPda?: string; canonicalJson?: string; registrationSignature?: string };
    if (!input.receiptPda || !input.canonicalJson || !input.registrationSignature) return json({ error: "invalid_input" }, 400);
    try { parseAddress(input.receiptPda); } catch { return json({ error: "invalid_receipt_pda" }, 400); }
    if (!/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(input.registrationSignature)) return json({ error: "invalid_signature" }, 400);
    if (new TextEncoder().encode(input.canonicalJson).length > 8192) return json({ error: "payload_too_large" }, 413);
    const metadata = JSON.parse(input.canonicalJson) as Record<string, unknown>;
    if (!metadata || Array.isArray(metadata) || typeof metadata !== "object" || metadata.synthetic !== true || metadata.category !== "warehouse-receipt") return json({ error: "invalid_metadata" }, 400);
    const receipt = await verifiedReceipt(input.receiptPda);
    if (!receipt) return json({ error: "receipt_not_found" }, 404);
    const commitment = hex(receipt.data.metadataHash);
    if (await canonicalMetadataHash(input.canonicalJson) !== commitment) return json({ error: "metadata_hash_mismatch" }, 409);
    const tx = await rpc<ChainTransaction>("getTransaction", [input.registrationSignature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
    if (!tx || tx.meta?.err || !tx.transaction.signatures.includes(input.registrationSignature) || !tx.meta?.logMessages?.some(log => log.includes("Instruction: RegisterAsset"))) return json({ error: "registration_not_verified" }, 409);
    const keys = tx.transaction.message.accountKeys.map(item => typeof item === "string" ? item : item.pubkey);
    if (!keys.includes(input.receiptPda) || !keys.includes(PROGRAM_ID) || !keys.includes(receipt.data.issuer)) return json({ error: "registration_not_verified" }, 409);
    await upsertMetadata({ receipt_pda: input.receiptPda, issuer: receipt.data.issuer, canonical_json: input.canonicalJson, metadata_hash: commitment, registration_signature: input.registrationSignature });
    return json({ stored: true, receiptPda: input.receiptPda, metadataCommitment: commitment }, 201);
  } catch (error) {
    return json({ error: "metadata_unavailable", message: error instanceof Error ? error.message : "Metadata service unavailable" }, 503);
  }
}
