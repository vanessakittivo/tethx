"use client";
import Link from "next/link";
import { Shell, Notice, External } from "../components/shell";
import { ReceiptTable } from "../components/receipt-table";
import { useReceipts, useActivity, useRoles } from "../lib/use-protocol";
import { useWallet } from "../lib/wallet/context";
import { explorer, short, statusName } from "../lib/protocol";
export default function Dashboard() {
  const receipts = useReceipts(), activity = useActivity(5), { wallet } = useWallet(), roles = useRoles(wallet?.account.address);
  const rows = receipts.data || [];
  return <Shell label="01 / Overview" title="Receipt overview" description="Live commitments from the Tethx program on Solana devnet." action={<Link className="button" href="/assets/new">Register receipt ↗</Link>}>
    <div className="hero-band"><div><div className="eyebrow">PROTOCOL STATUS / DEVNET</div><strong>One receipt.<br/>One active pledge.</strong></div><p>Tethx records the commitment state of a registered synthetic receipt identity. Every number below comes from devnet accounts.</p></div>
    {receipts.error && <Notice tone="error">Could not load devnet receipts: {String(receipts.error)} <button className="text-link" onClick={()=>receipts.mutate()}>Retry</button></Notice>}
    <div className="metric-grid"><div className="metric"><span>Registered assets</span><strong>{receipts.isLoading ? "—" : rows.length}</strong></div><div className="metric"><span>Available</span><strong>{receipts.isLoading ? "—" : rows.filter(r=>statusName(r.data.status)==="Available").length}</strong></div><div className="metric"><span>Active pledges</span><strong>{receipts.isLoading ? "—" : rows.filter(r=>statusName(r.data.status)==="Pledged").length}</strong></div><div className="metric"><span>Redeemed</span><strong>{receipts.isLoading ? "—" : rows.filter(r=>statusName(r.data.status)==="Redeemed").length}</strong></div></div>
    {wallet && <div className="section notice">Connected as <span className="mono">{short(wallet.account.address)}</span>. On-chain roles: {roles.isLoading ? "checking…" : roles.error ? "unavailable" : [roles.data?.administrator&&"administrator",roles.data?.issuer&&"issuer",roles.data?.lender&&"lender"].filter(Boolean).join(", ") || "asset owner / public verifier as applicable"}.</div>}
    <section className="section"><div className="section-title"><h2>Recent receipts</h2><Link className="text-link" href="/assets">View all</Link></div>{receipts.isLoading ? <div className="empty">Loading devnet accounts…</div> : <ReceiptTable receipts={rows.slice(0,5)}/>}</section>
    <section className="section"><div className="section-title"><h2>Protocol activity</h2><Link className="text-link" href="/activity">View ledger</Link></div>{activity.error ? <Notice tone="error">Activity unavailable: {String(activity.error)}</Notice> : activity.isLoading ? <div className="empty">Loading signatures…</div> : activity.data?.length ? <div className="panel">{activity.data.map(a=><div className="data-table" style={{padding:"10px 0",borderBottom:"1px solid #e9e1dd"}} key={a.signature}><External href={explorer("tx",a.signature)}>{short(a.signature)}</External> <span className="muted" style={{float:"right"}}>{a.err ? "Failed" : "Confirmed"} · {a.blockTime ? new Date(a.blockTime*1000).toLocaleString():"Pending time"}</span></div>)}</div> : <div className="empty">No recent program signatures.</div>}</section>
  </Shell>;
}
