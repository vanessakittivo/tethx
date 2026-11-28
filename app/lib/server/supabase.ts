export function supabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("Supabase server credentials are not configured");
  return { url, key };
}

export async function upsertMetadata(row: Record<string, unknown>) {
  const { url, key } = supabaseConfig();
  const endpoint = new URL("/rest/v1/asset_metadata", url);
  endpoint.searchParams.set("on_conflict", "receipt_pda");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates,return=minimal" },
    body: JSON.stringify(row),
    cache: "no-store",
    signal: AbortSignal.timeout(7_000),
  });
  if (!response.ok) throw new Error(`Metadata service returned HTTP ${response.status}`);
}
