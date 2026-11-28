import { address } from "@solana/kit";
import { explorer, getReceipt, hex, PROGRAM_ID, statusName, type Receipt } from "../protocol";
import { findAssetPda } from "../../generated/tethx/pdas";

export const LIMITATION = "Tethx verifies a registered devnet identity and its program state. It cannot establish physical asset existence, legal ownership, or external liens.";

const requests = new Map<string, { count: number; reset: number }>();
export function rateLimited(request: Request) {
  const now = Date.now();
  if (requests.size > 10_000) for (const [key, value] of requests) if (value.reset < now) requests.delete(key);
  const ip = request.headers.get("x-real-ip") || request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const key = `${ip}:${new URL(request.url).pathname}`;
  const current = requests.get(key);
  if (!current || current.reset < now) { requests.set(key, { count: 1, reset: now + 60_000 }); return false; }
  current.count++;
  return current.count > 60;
}
export const headers = { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" };
export function json(body: unknown, status = 200) { return Response.json(body, { status, headers }); }
export function failure(error: unknown) { return json({ error: "rpc_unavailable", message: error instanceof Error ? error.message : "Devnet RPC is unavailable" }, 503); }
export function parseAddress(value: string) { return address(value); }

export async function verifiedReceipt(key: string): Promise<Receipt | null> {
  const receipt = await getReceipt(key);
  if (!receipt) return null;
  return await receiptPdaMatches(receipt) ? receipt : null;
}
export async function receiptPdaMatches(receipt: Receipt) {
  const [expected] = await findAssetPda({ issuer: receipt.data.issuer, receiptHash: receipt.data.receiptHash });
  return expected === receipt.address;
}

export function receiptView(receipt: Receipt) {
  const status = statusName(receipt.data.status);
  return {
    receiptPda: receipt.address,
    issuer: receipt.data.issuer,
    owner: receipt.data.owner,
    status,
    activeLender: status === "Pledged" ? receipt.data.activeLender : null,
    commitmentSequence: receipt.data.sequence.toString(),
    category: receipt.data.category,
    receiptHash: hex(receipt.data.receiptHash),
    metadataCommitment: hex(receipt.data.metadataHash),
    chainUpdatedAt: new Date(Number(receipt.data.updatedAt) * 1000).toISOString(),
    network: "devnet" as const,
    programId: PROGRAM_ID,
    verifiedAt: new Date().toISOString(),
    explorerUrl: explorer("address", receipt.address),
    limitation: LIMITATION,
  };
}
