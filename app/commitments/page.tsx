"use client";
import { Shell, Notice } from "../components/shell";
import { ReceiptTable } from "../components/receipt-table";
import { useReceipts } from "../lib/use-protocol";
import { statusName } from "../lib/protocol";
export default function Commitments(){const q=useReceipts();return <Shell label="03 / Commitments" title="Active pledges" description="Receipts currently committed to an authorized lender on devnet.">{q.error?<Notice tone="error">Could not load pledges: {String(q.error)} <button onClick={()=>q.mutate()} className="text-link">Retry</button></Notice>:q.isLoading?<div className="empty">Loading current commitments…</div>:<ReceiptTable receipts={(q.data||[]).filter(r=>statusName(r.data.status)==="Pledged")}/>}</Shell>}
