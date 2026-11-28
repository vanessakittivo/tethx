import { getReceipts } from "../../../lib/protocol";
import { failure, json, parseAddress, rateLimited, receiptPdaMatches, receiptView } from "../../../lib/server/api";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (rateLimited(request)) return json({ error: "rate_limited" }, 429);
  const params = new URL(request.url).searchParams;
  const limit = Number(params.get("limit") || "50");
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) return json({ error: "invalid_limit" }, 400);
  const issuer = params.get("issuer");
  if (issuer) try { parseAddress(issuer); } catch { return json({ error: "invalid_issuer" }, 400); }
  const status = params.get("status");
  if (status && !["Available", "Pledged", "Redeemed"].includes(status)) return json({ error: "invalid_status" }, 400);
  try {
    const receipts = await getReceipts();
    const verified = await Promise.all(receipts.map(async r => (await receiptPdaMatches(r)) ? r : null));
    const rows = verified.filter(r => r !== null).map(receiptView).filter(r => (!issuer || r.issuer === issuer) && (!status || r.status === status));
    return json({ assets: rows.slice(0, limit), count: rows.length, network: "devnet", verifiedAt: new Date().toISOString(), source: "fresh Solana RPC" });
  } catch (error) { return failure(error); }
}
