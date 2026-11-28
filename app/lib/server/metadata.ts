import { hex, type Receipt } from "../protocol";

type Stored = { canonical_json: string; metadata_hash: string; last_synced_at: string };
export type MetadataResult = { state: "verified" | "mismatch" | "not_found" | "unavailable"; value: Record<string, unknown> | null; lastSyncedAt: string | null };
export async function readMetadata(receipt: Receipt): Promise<MetadataResult> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return { state: "unavailable", value: null, lastSyncedAt: null };
  try {
    const endpoint = new URL("/rest/v1/asset_metadata", url);
    endpoint.searchParams.set("select", "canonical_json,metadata_hash,last_synced_at");
    endpoint.searchParams.set("receipt_pda", `eq.${receipt.address}`);
    endpoint.searchParams.set("limit", "1");
    const response = await fetch(endpoint, { headers: { apikey: key }, cache: "no-store", signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`Metadata service returned ${response.status}`);
    const rows = await response.json() as Stored[];
    if (!rows.length) return { state: "not_found", value: null, lastSyncedAt: null };
    const row = rows[0];
    const parsed = JSON.parse(row.canonical_json) as Record<string, unknown>;
    const digest = hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(row.canonical_json))));
    const chainHash = hex(receipt.data.metadataHash);
    if (digest !== chainHash || row.metadata_hash !== chainHash || typeof parsed !== "object" || !parsed || Array.isArray(parsed)) return { state: "mismatch", value: null, lastSyncedAt: row.last_synced_at };
    return { state: "verified", value: parsed, lastSyncedAt: row.last_synced_at };
  } catch {
    return { state: "unavailable", value: null, lastSyncedAt: null };
  }
}

// Registration still uses metadataHash(JSON object), which hashes JSON.stringify in insertion order.
export async function canonicalMetadataHash(json: string) {
  return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json))));
}
