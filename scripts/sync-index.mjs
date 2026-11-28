// Run against a local Tethx server with a server-only Supabase secret key.
// Every row originates from a fresh, validated Solana API response or transaction.
const origin = process.env.TETHX_APP_URL || "http://127.0.0.1:3000";
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
const programId = "Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T";
if (!supabaseUrl || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and server-only SUPABASE_SECRET_KEY");
const now = new Date().toISOString();

async function rpc(method, params = []) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const res = await fetch(rpcUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), signal: AbortSignal.timeout(15_000) });
    if (res.status === 429 || res.status === 503) {
      if (attempt === 5) throw new Error(`Solana RPC ${method} remained unavailable (HTTP ${res.status})`);
      const retryAfter = Number(res.headers.get("retry-after"));
      await new Promise(resolve => setTimeout(resolve, Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 30_000) : Math.min(1000 * 2 ** attempt, 16_000)));
      continue;
    }
    if (!res.ok) throw new Error(`Solana RPC ${method} returned ${res.status}`);
    const body = await res.json();
    if (body.error) throw new Error(`Solana RPC ${method}: ${body.error.message}`);
    return body.result;
  }
}
async function table(name, method, query = "", body) {
  const url = new URL(`/rest/v1/${name}${query}`, supabaseUrl);
  const res = await fetch(url, { method, headers: { apikey: secret, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=representation" }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Supabase ${name} ${method} returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.status === 204 ? null : await res.json();
}
const appResponse = await fetch(new URL("/api/v1/assets?limit=100", origin), { signal: AbortSignal.timeout(20_000) });
if (!appResponse.ok) throw new Error(`Tethx API returned ${appResponse.status}`);
const { assets, count } = await appResponse.json();
if (count > assets.length) throw new Error("More than 100 receipts exist. Increase indexer pagination before continuing.");
const slot = await rpc("getSlot", [{ commitment: "confirmed" }]);
const receiptRows = assets.map(asset => ({
  receipt_pda: asset.receiptPda, issuer: asset.issuer, owner_address: asset.owner,
  receipt_hash: asset.receiptHash, metadata_hash: asset.metadataCommitment,
  category: asset.category, cached_status: asset.status, active_lender: asset.activeLender,
  commitment_sequence: Number(asset.commitmentSequence), chain_updated_at: asset.chainUpdatedAt,
  last_synced_at: now, observed_slot: slot,
}));
if (receiptRows.length) await table("registered_receipts", "POST", "?on_conflict=receipt_pda", receiptRows);
await table("sync_checkpoints", "POST", "?on_conflict=stream", [{ stream: "receipts", observed_slot: slot, last_synced_at: now, last_error: null }]);

const known = new Set(assets.map(asset => asset.receiptPda));
const checkpoints = await table("sync_checkpoints", "GET", "?select=cursor_signature&stream=eq.transactions");
const cursor = checkpoints?.[0]?.cursor_signature;
const signatures = await rpc("getSignaturesForAddress", [programId, { limit: 100 }]);
const pending = [];
for (const item of signatures) {
  if (item.signature === cursor) break;
  pending.push(item);
}
if (pending.length === 100 && cursor) throw new Error("Transaction index is more than 100 signatures behind; backfill in bounded batches before advancing the checkpoint.");
const existingHistory = await table("commitment_history", "GET", "?select=receipt_pda,sequence,event_type");
const sequences = new Map();
for (const row of existingHistory || []) sequences.set(row.receipt_pda, Math.max(sequences.get(row.receipt_pda) ?? -1, Number(row.sequence)));
const transactionRows = [], historyRows = [];
for (const item of pending.reverse()) {
  await new Promise(resolve => setTimeout(resolve, 350));
  const tx = await rpc("getTransaction", [item.signature, { encoding: "json", commitment: "confirmed", maxSupportedTransactionVersion: 0 }]);
  if (!tx) throw new Error(`Transaction ${item.signature} unavailable; checkpoint was not advanced`);
  const keys = tx.transaction.message.accountKeys.map(value => typeof value === "string" ? value : value.pubkey);
  const instructionName = tx.meta?.logMessages?.map(line => /^Program log: Instruction: (\w+)$/.exec(line)?.[1]).find(Boolean) || null;
  const asset = keys.find(key => known.has(key)) || null;
  transactionRows.push({ signature: item.signature, receipt_pda: asset, slot: item.slot, block_time: item.blockTime ? new Date(item.blockTime * 1000).toISOString() : null, succeeded: !item.err, instruction_name: instructionName, error_json: item.err, last_synced_at: now });
  if (item.err || !asset) continue;
  const event = { RegisterAsset: "registered", PledgeAsset: "pledged", ReleasePledge: "released", RedeemAsset: "redeemed" }[instructionName];
  if (!event) continue;
  let sequence = sequences.get(asset);
  if (event === "registered") sequence = 0;
  else if (event === "pledged" && sequence !== undefined) sequence++;
  if (sequence === undefined) continue; // Do not guess a sequence from an incomplete history window.
  sequences.set(asset, sequence);
  const instruction = tx.transaction.message.instructions.find(ix => keys[ix.programIdIndex] === programId && ix.accounts?.some(index => keys[index] === asset));
  const lender = event === "pledged" ? keys[instruction?.accounts?.[1]] : event === "released" ? keys[instruction?.accounts?.[0]] : null;
  historyRows.push({ signature: item.signature, receipt_pda: asset, event_type: event, sequence, lender: lender || null, occurred_at: item.blockTime ? new Date(item.blockTime * 1000).toISOString() : null, observed_slot: item.slot });
}
if (transactionRows.length) await table("indexed_transactions", "POST", "?on_conflict=signature", transactionRows);
if (historyRows.length) await table("commitment_history", "POST", "?on_conflict=signature", historyRows);
if (signatures.length) await table("sync_checkpoints", "POST", "?on_conflict=stream", [{ stream: "transactions", cursor_signature: signatures[0].signature, observed_slot: slot, last_synced_at: now, last_error: null }]);
console.log(JSON.stringify({ receipts: receiptRows.length, transactions: transactionRows.length, history: historyRows.length, syncedAt: now }));
