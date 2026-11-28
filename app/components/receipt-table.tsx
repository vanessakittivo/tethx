import Link from "next/link";
import { type Receipt, short, statusName } from "../lib/protocol";
export function ReceiptTable({ receipts }: { receipts: Receipt[] }) {
  if (!receipts.length) return <div className="empty">No registered receipt accounts found on devnet.</div>;
  return <div style={{overflowX:"auto"}}><table className="data-table receipt-table"><thead><tr><th>Receipt PDA</th><th>Category</th><th>Owner</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>{receipts.map(r => <tr key={r.address}><td className="mono">{short(r.address)}</td><td>{r.data.category}</td><td className="mono">{short(r.data.owner)}</td><td><span className={`status ${statusName(r.data.status)}`}>{statusName(r.data.status)}</span></td><td>{new Date(Number(r.data.updatedAt)*1000).toLocaleDateString()}</td><td><Link className="text-link" href={`/assets/${r.address}`}>Inspect →</Link></td></tr>)}</tbody></table></div>;
}
