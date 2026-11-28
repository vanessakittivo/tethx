import { address, getAddressEncoder, getBytesEncoder, getProgramDerivedAddress } from "@solana/kit";

const programAddress = address("Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T");
const rpcUrl = process.env.NEXT_PUBLIC_SOLANA_RPC_URL || "https://api.devnet.solana.com";
const [issuerInput, lenderInput] = process.argv.slice(2);
if (!issuerInput || !lenderInput) throw new Error("Usage: node scripts/check-roles.mjs ISSUER_ADDRESS LENDER_ADDRESS");
async function role(name, value) {
  const authority = address(value);
  const [pda] = await getProgramDerivedAddress({ programAddress, seeds: [getBytesEncoder().encode(new TextEncoder().encode(name)), getAddressEncoder().encode(authority)] });
  const response = await fetch(rpcUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getAccountInfo", params: [pda, { encoding: "base64", commitment: "confirmed" }] }), signal: AbortSignal.timeout(12_000) });
  if (!response.ok) throw new Error(`RPC returned HTTP ${response.status}`);
  const result = await response.json();
  if (result.error) throw new Error(result.error.message);
  return { authority, rolePda: pda, authorized: result.result.value?.owner === programAddress && Buffer.from(result.result.value.data[0], "base64").length === 41 };
}
console.log(JSON.stringify({ issuer: await role("issuer", issuerInput), lender: await role("lender", lenderInput) }, null, 2));
