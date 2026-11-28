import { test, expect } from "@playwright/test";
import { address } from "@solana/kit";
import { getReceipt, metadataHash, type Receipt } from "../../app/lib/protocol";
import { readMetadata } from "../../app/lib/server/metadata";

const knownReceipt = "CLmhxKpTEKho4gAN3GqCcyYgk33EsZxL3vw8ytKhL4S8";

test("developer API describes the devnet protocol", async ({ request }) => {
  const response = await request.get("/api/v1/protocol");
  expect(response.status()).toBe(200);
  expect(response.headers()["cache-control"]).toBe("no-store");
  const data = await response.json();
  expect(data.programId).toBe("Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T");
  expect(data.limitation).toContain("physical asset existence");
});

test("developer API rejects malformed inputs", async ({ request }) => {
  expect((await request.get("/api/v1/assets?limit=999")).status()).toBe(400);
  expect((await request.get("/api/v1/assets?issuer=bad")).status()).toBe(400);
  expect((await request.get("/api/v1/assets/not-a-solana-address/verify")).status()).toBe(400);
});

test("developer API verifies a real devnet receipt when RPC is reachable", async ({ request }) => {
  const response = await request.get(`/api/v1/assets/${knownReceipt}/verify`);
  expect(response.status()).toBe(200);
  const data = await response.json();
  expect(data.verification.receiptPda).toBe(knownReceipt);
  expect(data.verification.status).toBe("Redeemed");
  expect(data.verification.network).toBe("devnet");
  expect(data.source).toBe("fresh Solana RPC");
});

test("RPC failures do not become available receipts", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("synthetic RPC outage"); };
  try { await expect(getReceipt(knownReceipt)).rejects.toThrow("synthetic RPC outage"); }
  finally { globalThis.fetch = original; }
});

test("metadata integrity compares exact canonical bytes", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const canonical = JSON.stringify({ synthetic: true, receiptIdentifier: "test", category: "warehouse-receipt", commodity: "maize", quantity: "1", unit: "tonne", custodian: "test", description: "" });
  const parsed = JSON.parse(canonical);
  const hash = await metadataHash(parsed);
  const receipt = { address: address(knownReceipt), data: { metadataHash: hash } } as unknown as Receipt;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "test-public-key";
  try {
    globalThis.fetch = async () => Response.json([{ canonical_json: canonical, metadata_hash: Array.from(hash, x => x.toString(16).padStart(2, "0")).join(""), last_synced_at: "2026-11-28T00:00:00Z" }]);
    expect((await readMetadata(receipt)).state).toBe("verified");
    globalThis.fetch = async () => Response.json([{ canonical_json: canonical.replace("maize", "rice"), metadata_hash: Array.from(hash, x => x.toString(16).padStart(2, "0")).join(""), last_synced_at: "2026-11-28T00:00:00Z" }]);
    expect((await readMetadata(receipt)).state).toBe("mismatch");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL; else process.env.NEXT_PUBLIC_SUPABASE_URL = originalUrl;
    if (originalKey === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; else process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = originalKey;
  }
});
