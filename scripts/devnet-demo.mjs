/**
 * Tethx devnet demonstration. Uses the configured local fee-payer keypair,
 * creates ephemeral role signers, and writes public evidence only in the normal mode.
 * --browser-fixture is an explicit local test mode: it writes disposable synthetic
 * signer seeds to a restricted WSL /tmp file, never the admin signer.
 *
 * Run after deployment: node scripts/devnet-demo.mjs
 * Read-only check:     node scripts/devnet-demo.mjs --check
 */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import {
  AccountRole,
  address,
  appendTransactionMessageInstruction,
  createKeyPairSignerFromBytes,
  createKeyPairSignerFromPrivateKeyBytes,
  createSolanaRpc,
  createTransactionMessage,
  generateKeyPairSigner,
  getAddressEncoder,
  getBase58Decoder,
  getBase64EncodedWireTransaction,
  getProgramDerivedAddress,
  getSignatureFromTransaction,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
} from "@solana/kit";

const RPC_URL = "https://api.devnet.solana.com";
const PROGRAM_ID = address("Et8A2rE8tzHEnVswrfzuXCA8X3C49U3uPC9ygnmNZH9T");
const SYSTEM_ID = address("11111111111111111111111111111111");
const rpc = createSolanaRpc(RPC_URL);
const browserFixtureMode = process.argv.includes("--browser-fixture");
const encodeAddress = getAddressEncoder();
const decodeBase58 = getBase58Decoder();
const textEncoder = new TextEncoder();
const idl = JSON.parse(await readFile("anchor/target/idl/tethx.json", "utf8"));
if (idl.address !== PROGRAM_ID) throw new Error("IDL program ID mismatch");

function json(value) {
  return JSON.stringify(value, (_, item) => typeof item === "bigint" ? item.toString() : item);
}

function discriminator(name) {
  const entry = idl.instructions.find((item) => item.name === name);
  if (!entry || entry.discriminator.length !== 8) throw new Error(`Missing IDL instruction: ${name}`);
  return Buffer.from(entry.discriminator);
}

async function pda(...seeds) {
  const [derived] = await getProgramDerivedAddress({ programAddress: PROGRAM_ID, seeds });
  return derived;
}

function bytes(addressValue) {
  return encodeAddress.encode(addressValue);
}

function sha256(value) {
  return createHash("sha256").update(value).digest();
}

function u64(value) {
  const encoded = Buffer.alloc(8);
  encoded.writeBigUInt64LE(BigInt(value));
  return encoded;
}

function meta(value, role, signer) {
  return signer ? { address: value, role, signer } : { address: value, role };
}

function instruction(name, accounts, args = Buffer.alloc(0)) {
  return {
    programAddress: PROGRAM_ID,
    accounts,
    data: Buffer.concat([discriminator(name), args]),
  };
}

async function signedTransaction(feePayer, programInstruction) {
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  let message = createTransactionMessage({ version: 0 });
  message = setTransactionMessageFeePayerSigner(feePayer, message);
  message = setTransactionMessageLifetimeUsingBlockhash(blockhash, message);
  message = appendTransactionMessageInstruction(programInstruction, message);
  const signed = await signTransactionMessageWithSigners(message);
  return {
    wire: getBase64EncodedWireTransaction(signed),
    signature: getSignatureFromTransaction(signed),
  };
}

async function waitForSignature(signature) {
  for (let attempt = 0; attempt < 45; attempt++) {
    const response = await rpc.getSignatureStatuses([signature], { searchTransactionHistory: true }).send();
    const status = response.value[0];
    if (status && ["confirmed", "finalized"].includes(status.confirmationStatus)) return status;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Timed out confirming ${signature}`);
}

const evidence = {
  cluster: "devnet",
  rpcUrl: RPC_URL,
  programId: PROGRAM_ID,
  generatedAt: new Date().toISOString(),
  transactions: [],
};

async function submit(label, feePayer, programInstruction, expectFailure = false) {
  const { wire, signature } = await signedTransaction(feePayer, programInstruction);
  const simulation = await rpc.simulateTransaction(wire, {
    encoding: "base64",
    commitment: "confirmed",
    sigVerify: true,
  }).send();
  const simulationError = simulation.value.err;
  const simulationLogs = simulation.value.logs ?? [];
  if (expectFailure && simulationError === null) {
    throw new Error(`${label}: expected rejection, but simulation succeeded`);
  }
  if (!expectFailure && simulationError !== null) {
    throw new Error(`${label}: simulation failed: ${json({ simulationError, simulationLogs })}`);
  }

  const item = {
    label,
    simulation: {
      error: simulationError,
      logs: expectFailure ? simulationLogs : undefined,
    },
  };
  if (expectFailure) {
    console.log(`${label}: simulation rejected: ${json(simulationError)}`);
  }
  try {
    const sentSignature = await rpc.sendTransaction(wire, {
      encoding: "base64",
      skipPreflight: expectFailure,
      preflightCommitment: "confirmed",
      maxRetries: 3n,
    }).send();
    if (sentSignature !== signature) throw new Error("RPC signature mismatch");
    const status = await waitForSignature(signature);
    if (expectFailure && status.err === null) throw new Error(`${label}: unexpectedly succeeded on-chain`);
    if (!expectFailure && status.err !== null) throw new Error(`${label}: on-chain failure: ${json(status.err)}`);
    item.submitted = true;
    item.signature = signature;
    item.explorerUrl = `https://explorer.solana.com/tx/${signature}?cluster=devnet`;
    item.onChainError = status.err;
    console.log(`${label}: ${item.explorerUrl}${status.err ? ` error=${json(status.err)}` : ""}`);
  } catch (error) {
    if (!expectFailure) throw error;
    item.submitted = false;
    item.sendError = String(error);
    console.log(`${label}: rejected by RPC before network submission: ${error}`);
  }
  evidence.transactions.push(item);
  await mkdir("artifacts", { recursive: true });
  if (!browserFixtureMode) await writeFile("artifacts/latest-devnet-demo.json", json(evidence) + "\n");
  return item;
}

async function fetchAccount(accountAddress) {
  const response = await rpc.getAccountInfo(accountAddress, {
    encoding: "base64",
    commitment: "confirmed",
  }).send();
  return response.value;
}

function decodedAccountData(info) {
  if (!info) throw new Error("Account does not exist");
  if (info.owner !== PROGRAM_ID) throw new Error("Unexpected account owner");
  if (!Array.isArray(info.data) || info.data[1] !== "base64") throw new Error("Unexpected account encoding");
  return Buffer.from(info.data[0], "base64");
}

async function receiptState(assetAddress) {
  const data = decodedAccountData(await fetchAccount(assetAddress));
  const expected = Buffer.from(idl.accounts.find((item) => item.name === "AssetReceipt").discriminator);
  if (data.length < 196 || !data.subarray(0, 8).equals(expected)) {
    throw new Error("Receipt discriminator or length mismatch");
  }
  const statusCode = data.readUInt8(138);
  return {
    address: assetAddress,
    receiptHash: data.subarray(8, 40).toString("hex"),
    issuer: decodeBase58.decode(data.subarray(40, 72)),
    owner: decodeBase58.decode(data.subarray(72, 104)),
    category: data.readUInt16LE(104),
    metadataHash: data.subarray(106, 138).toString("hex"),
    status: ["Available", "Pledged", "Redeemed"][statusCode] ?? `Invalid(${statusCode})`,
    activeLender: decodeBase58.decode(data.subarray(139, 171)),
    sequence: data.readBigUInt64LE(171).toString(),
    registeredAt: data.readBigInt64LE(179).toString(),
    updatedAt: data.readBigInt64LE(187).toString(),
    bump: data.readUInt8(195),
  };
}

async function assertStatus(assetAddress, expected) {
  const state = await receiptState(assetAddress);
  if (state.status !== expected) throw new Error(`Expected ${expected}, got ${state.status}`);
  console.log(`Receipt status: ${state.status}, sequence: ${state.sequence}`);
  return state;
}

const programInfo = await fetchAccount(PROGRAM_ID);
if (!programInfo?.executable) throw new Error("Tethx program is not executable on devnet");
if (process.argv.includes("--check")) {
  console.log(json({ programId: PROGRAM_ID, executable: programInfo.executable, owner: programInfo.owner }));
  process.exit(0);
}

const walletPath = process.env.TETHX_WALLET_KEYPAIR ?? path.join(homedir(), ".config/solana/id.json");
const walletBytes = JSON.parse(await readFile(walletPath, "utf8"));
if (!Array.isArray(walletBytes) || walletBytes.length !== 64) throw new Error("Invalid fee-payer keypair file");
const admin = await createKeyPairSignerFromBytes(Uint8Array.from(walletBytes));
const testSeeds = browserFixtureMode ? [randomBytes(32), randomBytes(32), randomBytes(32), randomBytes(32)] : null;
const [issuer, owner, lenderA, lenderB] = testSeeds
  ? await Promise.all(testSeeds.map((seed) => createKeyPairSignerFromPrivateKeyBytes(seed)))
  : await Promise.all([generateKeyPairSigner(), generateKeyPairSigner(), generateKeyPairSigner(), generateKeyPairSigner()]);
evidence.identities = {
  admin: admin.address,
  issuer: issuer.address,
  owner: owner.address,
  lenderA: lenderA.address,
  lenderB: lenderB.address,
};
const receiptIdentifier = `SYNTHETIC-DEMO-WAREHOUSE-RECEIPT-${new Date().toISOString()}-${randomUUID()}`;
const receiptHash = sha256(`tethx:receipt:v1:${receiptIdentifier}`);
const metadataHash = sha256(json({ synthetic: true, receiptIdentifier, category: "warehouse-receipt" }));
evidence.syntheticReceiptIdentifier = receiptIdentifier;
evidence.receiptHash = receiptHash.toString("hex");
const config = await pda(textEncoder.encode("protocol"));
const issuerRecord = await pda(textEncoder.encode("issuer"), bytes(issuer.address));
const lenderARecord = await pda(textEncoder.encode("lender"), bytes(lenderA.address));
const lenderBRecord = await pda(textEncoder.encode("lender"), bytes(lenderB.address));
const asset = await pda(textEncoder.encode("asset"), bytes(issuer.address), receiptHash);
evidence.assetAddress = asset;
const existingConfig = await fetchAccount(config);
if (!existingConfig) {
  await submit("initialize_protocol", admin, instruction("initialize_protocol", [
    meta(admin.address, AccountRole.WRITABLE_SIGNER, admin),
    meta(config, AccountRole.WRITABLE),
    meta(SYSTEM_ID, AccountRole.READONLY),
  ]));
} else {
  const data = decodedAccountData(existingConfig);
  const expected = Buffer.from(idl.accounts.find((item) => item.name === "ProtocolConfig").discriminator);
  if (!data.subarray(0, 8).equals(expected) || !data.subarray(8, 40).equals(Buffer.from(bytes(admin.address)))) {
    throw new Error("Existing protocol config belongs to a different admin");
  }
  evidence.protocolInitialization = "existing verified config; skipped on rerun";
}
for (const [label, name, participant, record] of [
  ["authorize_issuer", "authorize_issuer", issuer, issuerRecord],
  ["authorize_lender_a", "authorize_lender", lenderA, lenderARecord],
  ["authorize_lender_b", "authorize_lender", lenderB, lenderBRecord],
]) {
  await submit(label, admin, instruction(name, [
    meta(admin.address, AccountRole.WRITABLE_SIGNER, admin),
    meta(config, AccountRole.READONLY),
    meta(participant.address, AccountRole.READONLY),
    meta(record, AccountRole.WRITABLE),
    meta(SYSTEM_ID, AccountRole.READONLY),
  ]));
}

// The issuer pays rent for the receipt PDA. Keep its balance small and synthetic.
await submit("fund_synthetic_issuer", admin, {
  programAddress: SYSTEM_ID,
  accounts: [
    meta(admin.address, AccountRole.WRITABLE_SIGNER, admin),
    meta(issuer.address, AccountRole.WRITABLE),
  ],
  data: Buffer.concat([Buffer.from([2, 0, 0, 0]), u64(10_000_000n)]),
});
if (browserFixtureMode) {
  for (const [name, signer] of [["owner", owner], ["lenderA", lenderA], ["lenderB", lenderB]]) {
    await submit(`fund_synthetic_${name}`, admin, {
      programAddress: SYSTEM_ID,
      accounts: [meta(admin.address, AccountRole.WRITABLE_SIGNER, admin), meta(signer.address, AccountRole.WRITABLE)],
      data: Buffer.concat([Buffer.from([2, 0, 0, 0]), u64(10_000_000n)]),
    });
  }
  const privateFixture = {
    receiptIdentifier,
    assetAddress: asset,
    seeds: Object.fromEntries(["issuer", "owner", "lenderA", "lenderB"].map((name, i) => [name, testSeeds[i].toString("base64")])),
    identities: evidence.identities,
  };
  const fixturePath = "/tmp/tethx-browser-fixture.json";
  await writeFile(fixturePath, json(privateFixture), { mode: 0o600 });
  console.log(`Browser fixture prepared at ${fixturePath}; private synthetic seeds were not printed.`);
  process.exit(0);
}
await submit("register_synthetic_asset", admin, instruction("register_asset", [
  meta(issuer.address, AccountRole.WRITABLE_SIGNER, issuer),
  meta(issuerRecord, AccountRole.READONLY),
  meta(asset, AccountRole.WRITABLE),
  meta(SYSTEM_ID, AccountRole.READONLY),
], Buffer.concat([receiptHash, Buffer.from(bytes(owner.address)), Buffer.from([1, 0]), metadataHash])));
await assertStatus(asset, "Available");

const pledge = (lender, lenderRecord) => instruction("pledge_asset", [
  meta(owner.address, AccountRole.READONLY_SIGNER, owner),
  meta(lender.address, AccountRole.READONLY_SIGNER, lender),
  meta(lenderRecord, AccountRole.READONLY),
  meta(asset, AccountRole.WRITABLE),
]);
await submit("pledge_lender_a", admin, pledge(lenderA, lenderARecord));
await assertStatus(asset, "Pledged");
await submit("reject_conflicting_lender_b_pledge", admin, pledge(lenderB, lenderBRecord), true);
await assertStatus(asset, "Pledged");
const redeem = () => instruction("redeem_asset", [
  meta(issuer.address, AccountRole.READONLY_SIGNER, issuer),
  meta(asset, AccountRole.WRITABLE),
]);
await submit("reject_redemption_while_pledged", admin, redeem(), true);
await submit("reject_unauthorized_release", admin, instruction("release_pledge", [
  meta(lenderB.address, AccountRole.READONLY_SIGNER, lenderB),
  meta(asset, AccountRole.WRITABLE),
], u64(1n)), true);
await submit("release_lender_a", admin, instruction("release_pledge", [
  meta(lenderA.address, AccountRole.READONLY_SIGNER, lenderA),
  meta(asset, AccountRole.WRITABLE),
], u64(1n)));
await assertStatus(asset, "Available");
await submit("redeem_synthetic_asset", admin, redeem());
evidence.finalReceipt = await assertStatus(asset, "Redeemed");
await submit("reject_pledge_after_redemption", admin, pledge(lenderB, lenderBRecord), true);
evidence.finalReceipt = await assertStatus(asset, "Redeemed");
await mkdir("artifacts", { recursive: true });
const outputPath = path.join("artifacts", `devnet-demo-${Date.now()}.json`);
await writeFile(outputPath, json(evidence) + "\n");
console.log(`Public evidence written to ${outputPath}`);
