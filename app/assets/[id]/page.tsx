"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { getReleasePledgeInstruction } from "../../generated/tethx/instructions/releasePledge";
import { getRedeemAssetInstruction } from "../../generated/tethx/instructions/redeemAsset";
import { Shell, Notice, External } from "../../components/shell";
import { useReceipt, useRoles } from "../../lib/use-protocol";
import { useWallet } from "../../lib/wallet/context";
import { useSendTransaction } from "../../lib/hooks/use-send-transaction";
import { discoverWallets } from "../../lib/wallet/standard";
import type { WalletSession } from "../../lib/wallet/types";
import { pledgeWithTwoWallets } from "../../lib/pledge";
import { date, explorer, hex, statusName } from "../../lib/protocol";
import { parseTransactionError } from "../../lib/errors";
export default function AssetDetail(){
  const {id}=useParams<{id:string}>(),q=useReceipt(id),{wallet,signer}=useWallet(),roles=useRoles(wallet?.account.address),tx=useSendTransaction();
  const [lender,setLender]=useState<WalletSession>(),[selected,setSelected]=useState(""),[busy,setBusy]=useState(false),[step,setStep]=useState(""),[error,setError]=useState(""),[signature,setSignature]=useState("");
  const lenderRoles=useRoles(lender?.account.address);
  const data=q.data?.data,status=data?statusName(data.status):"";
  const owner=wallet?.account.address===data?.owner,issuer=wallet?.account.address===data?.issuer,activeLender=wallet?.account.address===data?.activeLender;
  async function run(action:"release"|"redeem"){if(!signer||!data)return;setError("");setSignature("");try{const ix=action==="release"?getReleasePledgeInstruction({lender:signer,asset:q.data!.address,expectedSequence:data.sequence}):getRedeemAssetInstruction({issuer:signer,asset:q.data!.address});const sig=await tx.send({instructions:[ix]});setSignature(sig);await q.mutate()}catch(e){setError(parseTransactionError(e))}}
  async function pledge(){if(!wallet||!data||!lender)return;setBusy(true);setError("");setSignature("");try{if(!lenderRoles.data?.lender)throw new Error("The lender wallet is not authorized on chain.");const sig=await pledgeWithTwoWallets(id,wallet,lender,setStep);setSignature(sig);setStep("Confirmed on devnet");await q.mutate()}catch(e){setError(parseTransactionError(e))}finally{setBusy(false)}}
  async function connectLender(){setError("");try{const connector=discoverWallets().find(c=>c.id===selected);if(!connector)throw new Error("Choose a lender wallet.");const session=await connector.connect();if(session.account.address===wallet?.account.address)throw new Error("Select a distinct lender wallet/account.");setLender(session)}catch(e){setError(parseTransactionError(e))}}
  return <Shell label="02 / Registry / Receipt" title="Receipt detail" description={id} action={<External href={explorer("address",id)}>View on Explorer</External>}>
    {q.error&&<Notice tone="error">Could not read receipt: {String(q.error)} <button className="text-link" onClick={()=>q.mutate()}>Retry</button></Notice>}{q.isLoading?<div className="empty">Reading receipt PDA from devnet…</div>:!data?<Notice>Receipt not found at this address on devnet.</Notice>:<>
      <div className="grid-2"><div className="panel"><div className="eyebrow">CURRENT ON-CHAIN STATE</div><h2><span className={`status ${status}`}>{status}</span></h2><div className="detail-grid"><div><label>Receipt identifier</label><strong className="mono">SHA-256 {hex(data.receiptHash)}</strong></div><div><label>Category code</label><strong>{data.category}</strong></div><div><label>Issuer / custodian signer</label><strong className="mono">{data.issuer}</strong></div><div><label>Owner</label><strong className="mono">{data.owner}</strong></div><div><label>Active lender</label><strong className="mono">{status==="Pledged"?data.activeLender:"None"}</strong></div><div><label>Commitment sequence</label><strong>{data.sequence.toString()}</strong></div><div><label>Metadata commitment</label><strong className="mono">{hex(data.metadataHash)}</strong></div><div><label>Registration time</label><strong>{date(data.registeredAt)}</strong></div><div><label>Updated time</label><strong>{date(data.updatedAt)}</strong></div><div><label>Receipt PDA</label><strong className="mono">{id}</strong></div></div></div>
      <div><div className="panel"><div className="eyebrow">AVAILABLE ACTIONS</div><h2>Authorize a transition</h2>{!wallet&&<Notice>Connect the relevant signer wallet to see actions.</Notice>}
        {status==="Available"&&owner&&<div><h3>Pledge this receipt</h3><p className="lede">The connected owner pays the network fee and authorizes the same transaction as an authorized lender. Both wallets must support transaction signing. Confirm the receipt PDA and lender address before signing.</p><div className="field" style={{marginTop:20}}><label>Lender wallet connector</label><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Choose connector</option>{discoverWallets().map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></div><div className="form-actions"><button className="button-secondary" onClick={connectLender} disabled={!selected}>Connect lender wallet</button>{lender&&<span className="mono">{lender.account.address}</span>}</div>{lender&&<div style={{marginTop:15}}>{lenderRoles.isLoading?<Notice>Checking lender role on devnet…</Notice>:lenderRoles.error?<Notice tone="error">Could not check lender role: {String(lenderRoles.error)}</Notice>:!lenderRoles.data?.lender?<Notice tone="error">This lender wallet is not authorized on chain.</Notice>:<button className="button" onClick={pledge} disabled={busy}>{busy?step:"Authorize owner + lender ↗"}</button>}</div>}</div>}
        {status==="Pledged"&&activeLender&&<div><p className="lede">Only the recorded lender can release sequence {data.sequence.toString()}.</p><button className="button" onClick={()=>run("release")} disabled={tx.isSending}>{tx.isSending?"Submitting…":"Release pledge ↗"}</button></div>}
        {status==="Available"&&issuer&&roles.data?.issuer&&<div style={{marginTop:20}}><p className="lede">The original authorized issuer can redeem this available receipt.</p><button className="button" onClick={()=>run("redeem")} disabled={tx.isSending}>{tx.isSending?"Submitting…":"Redeem receipt ↗"}</button></div>}
        {wallet&&!(status==="Available"&&owner)&&!(status==="Pledged"&&activeLender)&&!(status==="Available"&&issuer&&roles.data?.issuer)&&<Notice>No transition is available for this signer and current state.</Notice>}
        {error&&<p className="inline-error" role="alert">{error}</p>}{step&&<p className="muted">{step}</p>}{signature&&<Notice tone="success">Transaction confirmed: <External href={explorer("tx",signature)}>{signature}</External></Notice>}
      </div><div className="notice section">This is the state of a registered identity in Tethx. “Available” does not establish that the underlying asset has no external lien.</div></div></div>
    </>}
  </Shell>;
}
