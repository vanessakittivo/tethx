import { json, rateLimited } from "../../../lib/server/api";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  if (rateLimited(request)) return json({ error: "rate_limited" }, 429);
  const signatures = new URL(request.url).searchParams.get("signatures")?.split(",") || [];
  if (!signatures.length || signatures.length > 30 || signatures.some(sig => !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(sig))) return json({ error: "invalid_signatures" }, 400);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return json({ rows: [], available: false });
  try {
    const endpoint = new URL("/rest/v1/indexed_transactions", url);
    endpoint.searchParams.set("select", "signature,instruction_name,receipt_pda,last_synced_at");
    endpoint.searchParams.set("signature", `in.(${signatures.join(",")})`);
    const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`Index returned ${response.status}`);
    return json({ rows: await response.json(), available: true });
  } catch { return json({ rows: [], available: false }); }
}
