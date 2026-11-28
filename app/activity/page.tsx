"use client";
import Link from "next/link";
import useSWR from "swr";
import { Shell, Notice, External } from "../components/shell";
import { useActivity } from "../lib/use-protocol";
import { explorer, short } from "../lib/protocol";

type IndexedTransaction = { signature: string; instruction_name: string | null; receipt_pda: string | null; last_synced_at: string };
async function getIndexedTransactions(signatures: string[]): Promise<{ rows: IndexedTransaction[]; available: boolean }> {
  const response = await fetch(`/api/internal/indexed-transactions?signatures=${signatures.join(",")}`);
  if (!response.ok) throw new Error(`Index returned ${response.status}`);
  return response.json();
}

export default function Activity() {
  const q = useActivity(30);
  const index = useSWR(q.data?.length ? ["indexed-activity", q.data.map(item => item.signature).join(",")] : null, () => getIndexedTransactions(q.data!.map(item => item.signature)));
  const indexed = new Map(index.data?.rows.map(row => [row.signature, row]) || []);
  return <Shell label="05 / Ledger" title="Protocol activity" description="Recent devnet transactions mentioning Tethx. Outcomes come from Solana; index labels are supplementary.">
    {q.error ? <Notice tone="error">Activity read failed: {String(q.error)} <button className="text-link" onClick={() => q.mutate()}>Retry</button></Notice> : q.isLoading ? <div className="empty">Loading devnet signatures…</div> : !q.data?.length ? <div className="empty">No recent signatures found.</div> : <>
      {(index.error || index.data?.available === false) && <Notice>Supplementary transaction labels are unavailable. The Solana transaction list remains current.</Notice>}
      <div className="panel" style={{ overflowX: "auto" }}><table className="data-table"><thead><tr><th>Signature</th><th>Outcome</th><th>Indexed action</th><th>Receipt</th><th>Time</th><th>Explorer</th></tr></thead><tbody>{q.data.map(a => { const row = indexed.get(a.signature); return <tr key={a.signature}><td className="mono">{short(a.signature)}</td><td><span className={`status ${a.err ? "Pledged" : "Available"}`}>{a.err ? "Failed" : "Confirmed"}</span></td><td>{row?.instruction_name || "—"}{row && <small className="muted" style={{display:"block"}}>Indexed {new Date(row.last_synced_at).toLocaleString()}</small>}</td><td>{row?.receipt_pda ? <Link className="text-link mono" href={`/assets/${row.receipt_pda}`}>{short(row.receipt_pda)}</Link> : "—"}</td><td>{a.blockTime ? new Date(a.blockTime * 1000).toLocaleString() : "—"}</td><td><External href={explorer("tx", a.signature)}>Inspect</External></td></tr>; })}</tbody></table></div>
    </>}
  </Shell>;
}
