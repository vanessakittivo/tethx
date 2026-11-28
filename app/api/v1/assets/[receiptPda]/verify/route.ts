import { failure, json, parseAddress, rateLimited, receiptView, verifiedReceipt } from "../../../../../lib/server/api";
import { readMetadata } from "../../../../../lib/server/metadata";
export const dynamic = "force-dynamic";
export async function GET(request: Request, context: { params: Promise<{ receiptPda: string }> }) {
  if (rateLimited(request)) return json({ error: "rate_limited" }, 429);
  const { receiptPda } = await context.params;
  try { parseAddress(receiptPda); } catch { return json({ error: "invalid_receipt_pda" }, 400); }
  try {
    const receipt = await verifiedReceipt(receiptPda);
    if (!receipt) return json({ error: "receipt_not_found" }, 404);
    return json({ verification: receiptView(receipt), metadata: await readMetadata(receipt), source: "fresh Solana RPC" });
  } catch (error) { return failure(error); }
}
