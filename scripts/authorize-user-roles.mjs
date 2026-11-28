import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import {
  AccountRole, address, appendTransactionMessageInstruction, compileTransaction,
  createKeyPairSignerFromBytes, createSolanaRpc, createTransactionMessage,
  getAddressEncoder, getBase64EncodedWireTransaction, getProgramDerivedAddress,
  getSignatureFromTransaction, setTransactionMessageFeePayer,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";

const [mode, issuerInput, lenderInput] = process.argv.slice(2);
if (!["--simulate", "--send"].includes(mode) || !issuerInput || !lenderInput) throw new Error("Usage: node scripts/authorize-user-roles.mjs --simulate|--send ISSUER LENDER");
const issuer = address(issuerInput), lender = address(lenderInput);
const adminAddress = address("Dp9Q3C98gUcYG46T4Ni8bcSoPXzeJYdyeb436pggobZP");
const programAddress = address("Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T");
const systemAddress = address("11111111111111111111111111111111");
const rpc = createSolanaRpc("https://api.devnet.solana.com");
const encode = getAddressEncoder();
const [config] = await getProgramDerivedAddress({ programAddress, seeds: [new TextEncoder().encode("protocol")] });
const configAccount = (await rpc.getAccountInfo(config, { encoding: "base64", commitment: "confirmed" }).send()).value;
if (!configAccount || configAccount.owner !== programAddress || !Buffer.from(configAccount.data[0], "base64").subarray(8, 40).equals(Buffer.from(encode.encode(adminAddress)))) throw new Error("Protocol administrator does not match expected wallet");
let admin;
if (mode === "--send") {
  const walletPath = process.env.TETHX_WALLET_KEYPAIR || path.join(homedir(), ".config/solana/id.json");
  const walletBytes = JSON.parse(await readFile(walletPath, "utf8"));
  if (!Array.isArray(walletBytes) || walletBytes.length !== 64) throw new Error("Invalid administrator keypair file");
  admin = await createKeyPairSignerFromBytes(Uint8Array.from(walletBytes));
  if (admin.address !== adminAddress) throw new Error("The local signer is not the expected protocol administrator");
}
const rows = [];
for (const [name, participant] of [["issuer", issuer], ["lender", lender]]) {
  const [record] = await getProgramDerivedAddress({ programAddress, seeds: [new TextEncoder().encode(name), encode.encode(participant)] });
  const existing = (await rpc.getAccountInfo(record, { encoding: "base64", commitment: "confirmed" }).send()).value;
  if (existing) { rows.push({ role: name, participant, record, result: "already_exists" }); continue; }
  const instructionName = name === "issuer" ? "authorize_issuer" : "authorize_lender";
  const discriminator = createHash("sha256").update(`global:${instructionName}`).digest().subarray(0, 8);
  const instruction = { programAddress, accounts: [
    { address: adminAddress, role: AccountRole.WRITABLE_SIGNER, ...(admin ? { signer: admin } : {}) },
    { address: config, role: AccountRole.READONLY },
    { address: participant, role: AccountRole.READONLY },
    { address: record, role: AccountRole.WRITABLE },
    { address: systemAddress, role: AccountRole.READONLY },
  ], data: discriminator };
  const latest = (await rpc.getLatestBlockhash({ commitment: "confirmed" }).send()).value;
  let message = createTransactionMessage({ version: 0 });
  message = admin ? setTransactionMessageFeePayerSigner(admin, message) : setTransactionMessageFeePayer(adminAddress, message);
  message = appendTransactionMessageInstruction(instruction, setTransactionMessageLifetimeUsingBlockhash(latest, message));
  const unsigned = compileTransaction(message);
  const simulation = (await rpc.simulateTransaction(getBase64EncodedWireTransaction(unsigned), { encoding: "base64", commitment: "confirmed", sigVerify: false }).send()).value;
  if (simulation.err) throw new Error(`${name} simulation failed: ${JSON.stringify({ error: simulation.err, logs: simulation.logs })}`);
  const item = { role: name, participant, record, simulation: "passed", estimatedFeePayer: adminAddress, network: "devnet" };
  if (mode === "--send") {
    const signed = await signTransactionMessageWithSigners(message);
    const signature = getSignatureFromTransaction(signed);
    const sent = await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64", skipPreflight: false, preflightCommitment: "confirmed" }).send();
    if (sent !== signature) throw new Error("RPC signature mismatch");
    let confirmed = false;
    for (let attempt = 0; attempt < 30; attempt++) {
      const status = (await rpc.getSignatureStatuses([signature], { searchTransactionHistory: true }).send()).value[0];
      if (status?.err) throw new Error(`${name} failed on chain: ${JSON.stringify(status.err)}`);
      if (["confirmed", "finalized"].includes(status?.confirmationStatus)) { confirmed = true; break; }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    if (!confirmed) throw new Error(`${name} confirmation timed out; inspect ${signature} before retrying`);
    item.signature = signature;
    item.result = "confirmed";
  }
  rows.push(item);
}
if (mode === "--send") await writeFile("artifacts/user-role-authorizations.json", JSON.stringify({ network: "devnet", programId: programAddress, transactions: rows }, null, 2) + "\n");
console.log(JSON.stringify(rows, null, 2));
