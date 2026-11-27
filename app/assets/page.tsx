"use client";
import Link from "next/link";
import { Shell, Notice } from "../components/shell";
import { ReceiptTable } from "../components/receipt-table";
import { useReceipts } from "../lib/use-protocol";
export default function Assets() { const q=useReceipts(); return <Shell label="02 / Registry" title="Registered assets" description="Each row is a receipt PDA read from the deployed Tethx program." action={<Link className="button" href="/assets/new">Register receipt ↗</Link>}>{q.error && <Notice tone="error">Devnet read failed: {String(q.error)} <button className="text-link" onClick={()=>q.mutate()}>Retry</button></Notice>}{q.isLoading ? <div className="empty">Loading receipt accounts…</div> : <ReceiptTable receipts={q.data||[]}/>}</Shell> }
