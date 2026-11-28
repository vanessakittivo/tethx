"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { address } from "@solana/kit";
import { getRegisterAssetInstructionAsync } from "../../generated/tethx/instructions/registerAsset";
import { Shell, Notice, External } from "../../components/shell";
import { useWallet } from "../../lib/wallet/context";
import { useRoles } from "../../lib/use-protocol";
import { useSendTransaction } from "../../lib/hooks/use-send-transaction";
import { explorer, metadataHash, receiptHash, receiptPda } from "../../lib/protocol";
import { parseTransactionError } from "../../lib/errors";
export default function Register() {
  const { wallet, signer } = useWallet(), roles=useRoles(wallet?.account.address), tx=useSendTransaction(), router=useRouter();
  const [form,setForm]=useState({identifier:"",category:"1",commodity:"",quantity:"",unit:"",custodian:"",owner:"",description:""});
  const [error,setError]=useState(""),[signature,setSignature]=useState(""),[pda,setPda]=useState(""),[metadataWarning,setMetadataWarning]=useState("");
  const set=(key:keyof typeof form)=>(e:React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>)=>setForm({...form,[key]:e.target.value});
  async function submit(e:React.FormEvent){e.preventDefault();setError("");setSignature("");setMetadataWarning("");if(!signer||!wallet||!roles.data?.issuer){setError("Connect an issuer wallet authorized on chain.");return}try{
    const category=Number(form.category);if(!Number.isInteger(category)||category<0||category>65535)throw new Error("Category must be an integer from 0 to 65535.");
    const owner=address(form.owner.trim());
    const receipt=await receiptHash(form.identifier);
    const metadata={synthetic:true,receiptIdentifier:form.identifier.trim(),category:"warehouse-receipt",commodity:form.commodity.trim(),quantity:form.quantity.trim(),unit:form.unit.trim(),custodian:form.custodian.trim(),description:form.description.trim()};
    const ix=await getRegisterAssetInstructionAsync({issuer:signer,receiptHash:receipt,owner,category,metadataHash:await metadataHash(metadata)});
    const id=await receiptPda(wallet.account.address,form.identifier);setPda(id);
    const sig=await tx.send({instructions:[ix]});setSignature(sig);
    try {
      const response=await fetch("/api/internal/metadata",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({receiptPda:id,canonicalJson:JSON.stringify(metadata),registrationSignature:sig})});
      if(!response.ok)throw new Error(`Metadata service returned HTTP ${response.status}`);
    } catch { setMetadataWarning("Receipt registered on devnet, but descriptive metadata could not be indexed. Keep your original details; the on-chain receipt remains valid."); }
  }catch(err){setError(parseTransactionError(err))}}
  return <Shell label="02 / Registry / New" title="Register a receipt" description="An on-chain authorized issuer can register a synthetic warehouse receipt identity." action={<button className="button-secondary" onClick={()=>router.push("/assets")}>← All assets</button>}>
    <div className="grid-2"><form className="panel" onSubmit={submit}><h2>Receipt information</h2>
      {([ ["identifier","External receipt identifier"],["commodity","Commodity or asset"],["quantity","Quantity"],["unit","Unit"],["custodian","Custodian"],["owner","Asset owner wallet"]] as const).map(([key,label])=><div className="field" key={key}><label htmlFor={key}>{label}</label><input id={key} value={form[key]} onChange={set(key)} required placeholder={key==="owner"?"Solana public address":undefined}/></div>)}
      <div className="field"><label htmlFor="category">Category code (u16)</label><input id="category" type="number" min="0" max="65535" value={form.category} onChange={set("category")} required/></div><div className="field"><label htmlFor="description">Description (optional)</label><textarea id="description" value={form.description} onChange={set("description")} rows={3}/></div>
      {!wallet?<Notice>Connect a wallet to register.</Notice>:roles.isLoading?<Notice>Checking issuer authorization…</Notice>:roles.error?<Notice tone="error">Role check failed: {String(roles.error)}</Notice>:!roles.data?.issuer?<Notice tone="error">This wallet is not an authorized issuer.</Notice>:<Notice tone="success">Issuer authorization verified on devnet.</Notice>}
      {error&&<p className="inline-error" role="alert">{error}</p>}{signature&&<Notice tone="success">Registration submitted: <External href={explorer("tx",signature)}>{signature}</External><br/><a className="text-link" href={`/assets/${pda}`}>Open receipt →</a></Notice>}{metadataWarning&&<Notice tone="error">{metadataWarning}</Notice>}
      <div className="form-actions" style={{marginTop:20}}><button className="button" disabled={!roles.data?.issuer||tx.isSending}>{tx.isSending?"Authorizing and submitting…":"Register on devnet ↗"}</button></div>
    </form><div><div className="panel"><div className="eyebrow">WHAT IS COMMITTED</div><h2>Hash, address, status.</h2><p className="lede">The program stores a hash of the receipt identifier, issuer and owner addresses, a numeric category, metadata hash, status, lender and timestamps. Plain text fields stay in this browser session; copy them to your own records if needed. The metadata hash uses SHA-256 of the JSON fields in the order shown by this form.</p></div><div className="notice section">A registration records a synthetic identity within Tethx. It does not independently inspect a physical asset or establish legal title.</div></div></div>
  </Shell>;
}
