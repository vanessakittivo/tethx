import Link from "next/link";
import { Shell, External } from "../components/shell";
import { explorer, PROGRAM_ID } from "../lib/protocol";

const sample = `const receiptPda = "CLmhxKpTEKho4gAN3GqCcyYgk33EsZxL3vw8ytKhL4S8";
const response = await fetch(
  \`https://tethx01.vercel.app/api/v1/assets/\${receiptPda}/verify\`,
  { cache: "no-store" }
);
if (!response.ok) throw new Error(\`Verification failed: \${response.status}\`);
const { verification, metadata } = await response.json();
// Check verification.status only after this fresh response.
// metadata.state === "verified" means its bytes match the chain hash.`;

const response = `{
  "verification": {
    "receiptPda": "CLmhxKpTEKho4gAN3GqCcyYgk33EsZxL3vw8ytKhL4S8",
    "issuer": "<registered issuer address>",
    "owner": "<registered owner address>",
    "status": "Redeemed",
    "activeLender": null,
    "commitmentSequence": "1",
    "metadataCommitment": "<64-character SHA-256 hex>",
    "network": "devnet",
    "verifiedAt": "<ISO 8601 timestamp>",
    "explorerUrl": "<Solana Explorer address URL>"
  },
  "metadata": { "state": "not_found", "value": null, "lastSyncedAt": null },
  "source": "fresh Solana RPC"
}`;

export default function Docs() {
  return <Shell label="07 / Developer integration" title="Build on Tethx" description="A small public API for participating lending applications. Solana devnet remains the source of collateral state.">
    <div className="grid-2"><div className="panel"><div className="eyebrow">PROTOCOL</div><h2>One asset. One active claim.</h2><p className="lede">An authorized issuer registers a receipt PDA derived from its address and a canonical receipt hash. The owner and an authorized lender sign one pledge transaction. The recorded lender can release it; the issuer can redeem only while available.</p><p><External href={explorer("address",PROGRAM_ID)}>Program {PROGRAM_ID}</External></p></div><div className="panel"><div className="eyebrow">ARCHITECTURE</div><h2>Live state, optional index.</h2><p className="lede">Verification reads the program-owned Solana account, validates its layout and PDA, and returns the current status. Supabase stores descriptive metadata and transaction indexes. Its cached status never replaces a fresh Solana read.</p><p><Link className="text-link" href="/verify">Try the public verifier →</Link></p></div></div>
    <div className="panel section"><div className="eyebrow">API / V1</div><h2>Read-only verification</h2><div className="detail-grid"><div><strong className="mono">GET /api/v1/protocol</strong><p>Network, program address and limitations.</p></div><div><strong className="mono">GET /api/v1/assets?limit=50</strong><p>Fresh devnet receipt list. Optional issuer and status filters. Limit 1–100.</p></div><div><strong className="mono">GET /api/v1/assets/:receiptPda</strong><p>One live receipt plus optional verified metadata.</p></div><div><strong className="mono">GET /api/v1/assets/:receiptPda/verify</strong><p>Verification result with a timestamp and Explorer link.</p></div></div><p className="muted">HTTP 400: invalid input · 404: no Tethx receipt · 429: rate limited · 503: fresh Solana read unavailable. Responses use Cache-Control: no-store. Do not treat a 503 as an available receipt.</p></div>
    <div className="grid-2 section"><div className="panel"><div className="eyebrow">JAVASCRIPT / TYPESCRIPT</div><h2>Verify before lending</h2><pre style={{whiteSpace:"pre-wrap",overflowX:"auto"}}><code>{sample}</code></pre></div><div className="panel"><div className="eyebrow">EXAMPLE RESPONSE</div><h2>Current state</h2><pre style={{whiteSpace:"pre-wrap",overflowX:"auto"}}><code>{response}</code></pre></div></div>
    <div className="panel section"><div className="eyebrow">INTEGRATION GUIDE</div><h2>Using the open protocol</h2><ol><li>Derive or obtain a receipt PDA and call the verify endpoint immediately before a decision.</li><li>Require the expected issuer and owner, check the returned network and status, and retain the verification timestamp.</li><li>If using descriptive metadata, require <span className="mono">metadata.state === &quot;verified&quot;</span>. A metadata warning does not change the on-chain state.</li><li>Inspect the <External href={explorer("address",PROGRAM_ID)}>deployed program on Solana Explorer</External> and use the generated Tethx client in this repository for direct integration.</li></ol><div className="notice section">Tethx verifies only a registered identity and its program state. It cannot establish physical inventory, legal ownership, priority or external liens. Devnet is a test network; the program remains upgradeable.</div></div>
  </Shell>;
}
