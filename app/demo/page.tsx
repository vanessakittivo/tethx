"use client";

import { useEffect, useState } from "react";
import evidence from "../../artifacts/devnet-demo-1795811045078.json";
import { External, Notice, Shell } from "../components/shell";
import { explorer } from "../lib/protocol";
import "./demo.css";

const realPhantomReceipt = "4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv";
const stages = [
  { title: "Register asset", label: "register_synthetic_asset", explanation: "An authorized issuer registered one synthetic warehouse receipt identity. The asset became available for a collateral commitment." },
  { title: "Create authorized collateral pledge", label: "pledge_lender_a", explanation: "The owner and an authorized lender approved the same pledge. The receipt moved to Pledged, with that lender recorded as the active claimant." },
  { title: "Reject conflicting lender pledge", label: "reject_conflicting_lender_b_pledge", explanation: "A second lender tried to pledge this already committed receipt. The on-chain program rejected the attempt and kept the existing pledge in place." },
  { title: "Reject premature redemption", label: "reject_redemption_while_pledged", explanation: "The issuer tried to redeem the receipt while it was pledged. The on-chain program rejected redemption and preserved the active commitment." },
  { title: "Release active commitment", label: "release_lender_a", explanation: "The recorded lender released its pledge. The receipt became available again, while the commitment sequence remained part of its history." },
  { title: "Redeem asset", label: "redeem_synthetic_asset", explanation: "The issuer redeemed the available receipt. Redeemed is a terminal state for this receipt identity." },
] as const;

type Verification = {
  receiptPda: string;
  status: string;
  activeLender: string | null;
  commitmentSequence: string;
  verifiedAt: string;
  explorerUrl: string;
};
type VerificationResponse = { verification: Verification; metadata?: { state: string }; source: string };

export default function Demo() {
  const [mode, setMode] = useState<"demo" | "verify">("demo");
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [receipt, setReceipt] = useState(realPhantomReceipt);
  const [result, setResult] = useState<VerificationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      if (current === stages.length - 1) setPlaying(false);
      else setCurrent(value => value + 1);
    }, 5200);
    return () => window.clearTimeout(timer);
  }, [current, playing]);

  const stage = stages[current];
  const transaction = evidence.transactions.find(item => item.label === stage.label);
  const rejected = Boolean(transaction?.onChainError);

  async function verify() {
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(`/api/v1/assets/${receipt}/verify`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Live verification returned HTTP ${response.status}`);
      const body = await response.json() as VerificationResponse;
      if (body.source !== "fresh Solana RPC" || body.verification.receiptPda !== receipt) throw new Error("Fresh receipt verification was unavailable");
      setResult(body);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not reach Solana devnet");
    } finally {
      setLoading(false);
    }
  }

  return <Shell label="06 / Demonstration" title="See the invariant hold." description="Six guided stages from genuine historical devnet transactions, including two rejected attempts.">
    <div className="hero-band"><div><div className="eyebrow">DEVNET EVIDENCE</div><strong>One asset.<br/>No double pledge.</strong></div><p>Explore an independently inspectable synthetic transaction history, then read the current account state directly from devnet.</p></div>
    <div className="demo-tabs" role="tablist" aria-label="Demonstration mode">
      <button type="button" role="tab" aria-selected={mode === "demo"} className={mode === "demo" ? "button" : "button-secondary"} onClick={() => { setPlaying(false); setMode("demo") }}>Play protocol demo</button>
      <button type="button" role="tab" aria-selected={mode === "verify"} className={mode === "verify" ? "button" : "button-secondary"} onClick={() => { setPlaying(false); setMode("verify") }}>Verify live state</button>
    </div>

    {mode === "demo" ? <section role="tabpanel" className="demo-panel">
      <Notice>Historical playback of synthetic receipt <strong className="mono">{evidence.assetAddress}</strong>. These stored records are application evidence; their transaction signatures link to independently inspectable Solana devnet records. Playback does not submit a new transaction or require a wallet.</Notice>
      <div className="demo-progress"><div role="progressbar" aria-label="Protocol demo progress" aria-valuemin={1} aria-valuemax={stages.length} aria-valuenow={current + 1} style={{ "--demo-progress": `${((current + 1) / stages.length) * 100}%` } as React.CSSProperties} /><span>{String(current + 1).padStart(2, "0")} / {String(stages.length).padStart(2, "0")}</span></div>
      <div className="demo-layout"><ol className="demo-stages">{stages.map((item, index) => <li key={item.label}><button type="button" className={index === current ? "active" : ""} aria-current={index === current ? "step" : undefined} onClick={() => { setPlaying(false); setCurrent(index) }}><span>{String(index + 1).padStart(2, "0")}</span><strong>{item.title}</strong><small>{index === 2 || index === 3 ? "Rejected" : "Accepted"}</small></button></li>)}</ol>
        <article className="demo-evidence" aria-live="polite"><div className="eyebrow">STAGE {String(current + 1).padStart(2, "0")} / 06 · HISTORICAL TRANSACTION</div><h2>{stage.title}</h2><span className={rejected ? "demo-result rejected" : "demo-result accepted"}>{rejected ? "Rejected by program" : "Accepted on devnet"}</span><p className="lede">{stage.explanation}</p><div className="demo-signature"><span>Devnet transaction signature</span><code>{transaction?.signature}</code></div>{transaction?.signature && <External href={explorer("tx", transaction.signature)}>Inspect this transaction on Solana Explorer</External>}<p className="demo-state-note">{rejected ? "The failed transaction did not change the asset's on-chain state." : "This transaction changed the receipt state in the historical demonstration."}</p></article>
      </div>
      <div className="demo-controls"><button type="button" className="button" onClick={() => { if (current === stages.length - 1) setCurrent(0); setPlaying(true) }} disabled={playing}>Play ▶</button><button type="button" className="button-secondary" onClick={() => setPlaying(false)} disabled={!playing}>Pause Ⅱ</button><button type="button" className="button-secondary" onClick={() => { setCurrent(0); setPlaying(true) }}>Restart ↺</button><button type="button" className="button-secondary" onClick={() => { setPlaying(false); setCurrent(value => Math.max(0, value - 1)) }} disabled={current === 0}>← Previous step</button><button type="button" className="button-secondary" onClick={() => { setPlaying(false); setCurrent(value => Math.min(stages.length - 1, value + 1)) }} disabled={current === stages.length - 1}>Next step →</button></div>
    </section> : <section role="tabpanel" className="demo-live"><Notice>Each request reads the selected receipt account from Solana devnet. The two examples are separate receipts with separate histories; their transactions are not combined into one lifecycle.</Notice><div className="demo-live-intro"><h2>Verify the current on-chain state.</h2><p>No wallet connection is needed. Select an existing receipt, then request a fresh account read.</p></div><div className="demo-live-options"><label><input type="radio" name="receipt" checked={receipt === realPhantomReceipt} onChange={() => { setReceipt(realPhantomReceipt); setResult(null) }} /> Real Phantom lifecycle receipt <code>{realPhantomReceipt}</code></label><label><input type="radio" name="receipt" checked={receipt === evidence.assetAddress} onChange={() => { setReceipt(evidence.assetAddress); setResult(null) }} /> Synthetic negative-test receipt <code>{evidence.assetAddress}</code></label></div><button type="button" className="button" onClick={verify} disabled={loading}>{loading ? "Reading Solana devnet…" : "Verify live state ↗"}</button>{error && <Notice tone="error">{error}. The historical demo remains available.</Notice>}{result && <div className="demo-live-result" aria-live="polite"><div className="eyebrow">FRESH SOLANA RPC READ</div><h3>{result.verification.status}</h3><dl><div><dt>Receipt identity</dt><dd className="mono">{result.verification.receiptPda}</dd></div><div><dt>Current collateral status</dt><dd>{result.verification.status}</dd></div><div><dt>Active lender</dt><dd className="mono">{result.verification.activeLender ?? "None"}</dd></div><div><dt>Commitment sequence</dt><dd>{result.verification.commitmentSequence}</dd></div><div><dt>Verified at</dt><dd>{new Date(result.verification.verifiedAt).toISOString().replace("T", " ").replace("Z", " UTC")}</dd></div><div><dt>Off-chain metadata</dt><dd>{result.metadata?.state ?? "Unavailable"}</dd></div></dl>{result.metadata?.state === "not_found" && <p>Descriptive metadata was not ingested for this receipt. Its on-chain status is still verified above.</p>}<External href={result.verification.explorerUrl}>Inspect receipt on Solana Explorer</External></div>}</section>}
  </Shell>;
}
