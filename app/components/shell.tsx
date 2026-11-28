"use client";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { WalletButton } from "./wallet-button";
import { useWallet } from "../lib/wallet/context";
import { useBalance } from "../lib/hooks/use-balance";
import { lamportsToSolString } from "../lib/lamports";

const nav = [["/dashboard", "Overview"], ["/assets", "Assets"], ["/commitments", "Commitments"], ["/verify", "Verify"], ["/activity", "Activity"], ["/demo", "Demo"], ["/docs", "Docs"]];
export function Shell({ children, label, title, description, action }: { children: React.ReactNode; label: string; title: string; description?: string; action?: React.ReactNode }) {
  const pathname = usePathname();
  const { wallet } = useWallet();
  const balance = useBalance(wallet?.account.address);
  return <div className="app-frame">
    <aside className="sidebar"><Link href="/dashboard" className="brand"><Image src="/brand/tethx-mark.png" alt="" width={30} height={27} className="brand-icon" style={{height:"auto"}} /> Tethx</Link><p className="sidebar-caption">COLLATERAL INFRASTRUCTURE</p><nav aria-label="Main navigation">{nav.map(([href, text], i) => <Link key={href} href={href} className={`nav-link ${pathname === href || (href === "/assets" && pathname.startsWith("/assets")) ? "active" : ""}`}><span className="nav-index">0{i + 1}</span>{text}<span className="nav-arrow">↗</span></Link>)}</nav><div className="sidebar-foot"><span className="network-light"/> SOLANA DEVNET<br/><small>Program Et8A2r…mNZH9T</small></div></aside>
    <main className="main"><header className="topbar"><div className="mobile-brand"><Image src="/brand/tethx-mark.png" width={26} height={24} alt="" style={{height:"auto"}} />Tethx</div><span className="network-pill"><span className="network-light"/> DEVNET</span><div className="topbar-wallet">{wallet && <span className="balance">{balance.lamports != null ? lamportsToSolString(balance.lamports) : "—"} SOL</span>}<WalletButton /></div></header><div className="mobile-nav">{nav.map(([href,text])=><Link key={href} href={href} className={pathname===href?"active":""}>{text}</Link>)}</div><div className="content"><div className="page-intro"><div><div className="eyebrow">{label}</div><h1>{title}</h1>{description && <p className="lede">{description}</p>}</div>{action}</div>{children}</div><footer className="footer">TETHX / DEVNET PROTOTYPE <span>Registered identity commitments only. Physical assets and legal claims require independent diligence.</span></footer></main>
  </div>;
}
export function Notice({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "error" | "success" }) { return <div className={`notice ${tone}`}>{children}</div>; }
export function External({ href, children }: { href: string; children: React.ReactNode }) { return <a href={href} target="_blank" rel="noopener noreferrer" className="text-link">{children} ↗</a>; }
