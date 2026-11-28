import { test, expect } from "@playwright/test";
import { address, generateKeyPairSigner, getCompiledTransactionMessageDecoder, getCompiledTransactionMessageEncoder, getTransactionDecoder, getTransactionEncoder } from "@solana/kit";
import { getAssetReceiptEncoder } from "../../app/generated/tethx/accounts/assetReceipt";
import { getRoleRecordEncoder } from "../../app/generated/tethx/accounts/roleRecord";
import { AssetStatus } from "../../app/generated/tethx/types/assetStatus";
import { findLenderRecordPda } from "../../app/generated/tethx/pdas";
import { PROGRAM_ID } from "../../app/lib/protocol";
const asset="45aw9VLGpKPFvKn69owb94pZf9ZK5UfyD24xftFi7WuH";
const fakeSignature="5Te9QhDW71ogemx3ySEVh7T6vSoXYRgegH2Ssi5eVCo9QtAAdTL3mgdf3ZspDaX8zXd2Vr2yFrf9Nbr8u6pF9rF";
for(const mode of ["success","missing","expired","rejected","mutated"] as const){
  test(`browser wallet co-sign: ${mode}`,async({page})=>{
    const owner=await generateKeyPairSigner(),lender=await generateKeyPairSigner();
    const [lenderPda]=await findLenderRecordPda({lender:lender.address});
    const receiptBytes=getAssetReceiptEncoder().encode({receiptHash:new Uint8Array(32),issuer:owner.address,owner:owner.address,category:1,metadataHash:new Uint8Array(32),status:AssetStatus.Available,activeLender:address("11111111111111111111111111111111"),sequence:0n,registeredAt:1n,updatedAt:1n,bump:1});
    const roleBytes=getRoleRecordEncoder().encode({authority:lender.address,bump:1});
    const b64=(bytes:Uint8Array)=>Buffer.from(bytes).toString("base64");
    let submitted=false;const signedMessages:Uint8Array[]=[];
    await page.route("https://api.devnet.solana.com/**",async route=>{
      const req=JSON.parse(route.request().postData()||"{}");let result:unknown=null;
      if(req.method==="getAccountInfo")result={value:req.params[0]===asset?{data:[b64(new Uint8Array(receiptBytes)),"base64"],owner:PROGRAM_ID}:req.params[0]===lenderPda?{data:[b64(new Uint8Array(roleBytes)),"base64"],owner:PROGRAM_ID}:null};
      if(req.method==="getBalance")result={context:{slot:1},value:1_000_000_000};
      if(req.method==="getLatestBlockhash")result={value:{blockhash:"11111111111111111111111111111111",lastValidBlockHeight:1000}};
      if(req.method==="getBlockHeight")result=mode==="expired"?1001:10;
      if(req.method==="sendTransaction"){submitted=true;result=fakeSignature}
      if(req.method==="getSignatureStatuses")result={value:[{err:null,confirmationStatus:"confirmed"}]};
      await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({jsonrpc:"2.0",id:req.id,result})});
    });
    await page.exposeFunction("tethxTestSign",async(who:"owner"|"lender",raw:number[])=>{
      if(mode==="rejected"&&who==="owner")throw new Error("User rejected");
      const decoded=getTransactionDecoder().decode(new Uint8Array(raw));
      signedMessages.push(new Uint8Array(decoded.messageBytes));
      if(mode==="missing"&&who==="lender")return raw;
      const signer=who==="owner"?owner:lender;
      const compiled=getCompiledTransactionMessageDecoder().decode(decoded.messageBytes);
      const messageBytes=(mode==="mutated"&&who==="owner"?new Uint8Array(getCompiledTransactionMessageEncoder().encode({...compiled,lifetimeToken:"SysvarRent111111111111111111111111111111111"})):decoded.messageBytes) as typeof decoded.messageBytes;
      const sig=new Uint8Array(await crypto.subtle.sign("Ed25519",signer.keyPair.privateKey,new Uint8Array(messageBytes)));
      return Array.from(getTransactionEncoder().encode({...decoded,messageBytes,signatures:{...decoded.signatures,[signer.address]:sig}}));
    });
    await page.goto(`/assets/${asset}`);
    await expect(page.getByText("Available",{exact:true})).toBeVisible();
    await page.getByRole("button",{name:"Connect Wallet"}).click();
    await page.evaluate(({ownerAddress,lenderAddress,ownerKey,lenderKey})=>{
      const accounts={owner:{address:ownerAddress,publicKey:new Uint8Array(ownerKey),chains:["solana:devnet"],features:["solana:signTransaction"]},lender:{address:lenderAddress,publicKey:new Uint8Array(lenderKey),chains:["solana:devnet"],features:["solana:signTransaction"]}};
      let active:"owner"|"lender"="owner";
      (window as typeof window & {tethxSwitch:(who:"owner"|"lender")=>void}).tethxSwitch=who=>{active=who};
      const wallet={version:"1.0.0",name:"Phantom test wallet",icon:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>",chains:["solana:devnet"],get accounts(){return [accounts[active]]},features:{"standard:connect":{version:"1.0.0",connect:async()=>({accounts:[accounts[active]]})},"standard:disconnect":{version:"1.0.0",disconnect:async()=>{}},"solana:signTransaction":{version:"1.0.0",supportedTransactionVersions:[0],signTransaction:async({transaction}:{transaction:Uint8Array})=>[{signedTransaction:new Uint8Array(await (window as typeof window & {tethxTestSign:(who:"owner"|"lender",bytes:number[])=>Promise<number[]>}).tethxTestSign(active,Array.from(transaction)))}]}}};
      window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet",{detail:(api:{register:(w:typeof wallet)=>void})=>api.register(wallet)}));
    },{ownerAddress:owner.address,lenderAddress:lender.address,ownerKey:Array.from(new Uint8Array(await crypto.subtle.exportKey("raw",owner.keyPair.publicKey))),lenderKey:Array.from(new Uint8Array(await crypto.subtle.exportKey("raw",lender.keyPair.publicKey)))});
    await page.getByRole("button",{name:"Phantom test wallet"}).click();
    await page.getByLabel("Authorized lender public address").fill(lender.address);
    await expect(page.getByRole("button",{name:/Sign as owner in Phantom/})).toBeEnabled();
    await page.getByRole("button",{name:/Sign as owner in Phantom/}).click();
    if(mode!=="rejected"&&mode!=="mutated"){
      await expect(page.getByRole("button",{name:/Sign as lender and submit/})).toBeVisible();
      await page.evaluate(()=>(window as typeof window & {tethxSwitch:(who:"owner"|"lender")=>void}).tethxSwitch("lender"));
      await page.getByRole("button",{name:/Sign as lender and submit/}).click();
    }
    if(mode==="success"){
      await expect(page.getByText(/Transaction confirmed/)).toBeVisible();
      expect(submitted).toBe(true);expect(signedMessages.length).toBe(2);expect(Array.from(signedMessages[0])).toEqual(Array.from(signedMessages[1]));
    }else{
      await expect(page.locator(".inline-error")).toBeVisible();expect(submitted).toBe(false);
      if(mode==="missing")await expect(page.locator(".inline-error")).toContainText("missing");
      if(mode==="expired")await expect(page.locator(".inline-error")).toContainText("expired");
      if(mode==="rejected")await expect(page.locator(".inline-error")).toContainText("declined");
      if(mode==="mutated")await expect(page.locator(".inline-error")).toContainText("blockhash");
    }
  });
}
