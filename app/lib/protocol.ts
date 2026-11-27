import { address, type Address, type ReadonlyUint8Array } from "@solana/kit";
import { getAssetReceiptDecoder, type AssetReceipt } from "../generated/tethx/accounts/assetReceipt";
import { getRoleRecordDecoder } from "../generated/tethx/accounts/roleRecord";
import { getProtocolConfigDecoder } from "../generated/tethx/accounts/protocolConfig";
import { findAssetPda, findConfigPda, findIssuerRecordPda, findLenderRecordPda } from "../generated/tethx/pdas";
import { TETHX_PROGRAM_ADDRESS } from "../generated/tethx/programs";

export const PROGRAM_ID = TETHX_PROGRAM_ADDRESS;
export const RPC_URL = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
export const explorer = (kind: "address" | "tx", value: string) => `https://explorer.solana.com/${kind}/${value}?cluster=devnet`;

export async function rpc<T>(method: string, params: unknown[] = []): Promise<T> {
  const response = await fetch(RPC_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }), cache: "no-store" });
  if (!response.ok) throw new Error(`Devnet RPC returned HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(body.error.message || "Devnet RPC error");
  return body.result as T;
}

const bytes = (base64: string) => Uint8Array.from(atob(base64), c => c.charCodeAt(0));
export const hex = (value: ReadonlyUint8Array) => Array.from(value, b => b.toString(16).padStart(2, "0")).join("");
export const statusName = (status: number) => ["Available", "Pledged", "Redeemed"][status] || "Unknown";
export const date = (seconds: bigint) => new Date(Number(seconds) * 1000).toLocaleString();
export const short = (value: string) => `${value.slice(0, 5)}…${value.slice(-5)}`;

export async function receiptHash(identifier: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`tethx:receipt:v1:${identifier.trim()}`)));
}
export async function metadataHash(data: Record<string, unknown>) {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(data))));
}
export async function receiptPda(issuer: string, identifier: string) {
  return (await findAssetPda({ issuer: address(issuer), receiptHash: await receiptHash(identifier) }))[0];
}

type RpcAccount = { data: [string, string] };
export type Receipt = { address: Address; data: AssetReceipt };
export async function getReceipt(key: string): Promise<Receipt | null> {
  const result = await rpc<{ value: RpcAccount | null }>("getAccountInfo", [key, { encoding: "base64", commitment: "confirmed" }]);
  if (!result.value) return null;
  return { address: address(key), data: getAssetReceiptDecoder().decode(bytes(result.value.data[0])) };
}
export async function getReceipts(): Promise<Receipt[]> {
  const result = await rpc<Array<{ pubkey: string; account: RpcAccount }>>("getProgramAccounts", [PROGRAM_ID, { encoding: "base64", commitment: "confirmed", filters: [{ dataSize: 196 }] }]);
  return result.map(item => ({ address: address(item.pubkey), data: getAssetReceiptDecoder().decode(bytes(item.account.data[0])) }));
}
export async function getRoles(wallet: string) {
  const [configPda] = await findConfigPda();
  const [issuerPda] = await findIssuerRecordPda({ issuer: address(wallet) });
  const [lenderPda] = await findLenderRecordPda({ lender: address(wallet) });
  const values = await Promise.all([configPda, issuerPda, lenderPda].map(a => rpc<{ value: RpcAccount | null }>("getAccountInfo", [a, { encoding: "base64" }])));
  const config = values[0].value ? getProtocolConfigDecoder().decode(bytes(values[0].value.data[0])) : null;
  const issuer = values[1].value ? getRoleRecordDecoder().decode(bytes(values[1].value.data[0])) : null;
  const lender = values[2].value ? getRoleRecordDecoder().decode(bytes(values[2].value.data[0])) : null;
  return { administrator: config?.admin === wallet, issuer: issuer?.authority === wallet, lender: lender?.authority === wallet };
}
export type Activity = { signature: string; blockTime: number | null; err: unknown };
export async function getActivity(limit = 12) {
  return rpc<Activity[]>("getSignaturesForAddress", [PROGRAM_ID, { limit }]);
}
