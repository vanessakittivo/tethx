import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createKeyPairSignerFromPrivateKeyBytes, getTransactionDecoder, getTransactionEncoder } from "@solana/kit";

test("real devnet transaction lifecycle through browser Wallet Standard",async({page})=>{
  test.skip(process.env.TETHX_LIVE_BROWSER!=="1","Run explicitly with the restricted WSL browser fixture");
  test.setTimeout(600_000);
  const fixture=JSON.parse(execFileSync("wsl.exe",["-d","Ubuntu","--","cat","/tmp/tethx-browser-fixture.json"],{encoding:"utf8"}));
  const roles=["issuer","owner","lenderA"] as const;
  const signers=Object.fromEntries(await Promise.all(roles.map(async role=>[role,await createKeyPairSignerFromPrivateKeyBytes(new Uint8Array(Buffer.from(fixture.seeds[role],"base64")))]))) as Record<typeof roles[number],Awaited<ReturnType<typeof createKeyPairSignerFromPrivateKeyBytes>>>;
  const publicInfo=await Promise.all(roles.map(async role=>({role,address:signers[role].address,key:Array.from(new Uint8Array(await crypto.subtle.exportKey("raw",signers[role].keyPair.publicKey)))})));
  const signatures:Record<string,string>={};
  await page.exposeFunction("tethxLiveSign",async(role:typeof roles[number],raw:number[])=>{
    const tx=getTransactionDecoder().decode(new Uint8Array(raw));
    const signer=signers[role];
    const signature=new Uint8Array(await crypto.subtle.sign("Ed25519",signer.keyPair.privateKey,new Uint8Array(tx.messageBytes)));
    return Array.from(getTransactionEncoder().encode({...tx,signatures:{...tx.signatures,[signer.address]:signature}}));
  });
  await page.addInitScript((info)=>{
    const accounts=Object.fromEntries(info.map(({role,address,key})=>[role,{address,publicKey:new Uint8Array(key),chains:["solana:devnet"],features:["solana:signTransaction"]}]));
    let active="issuer";
    (window as typeof window & {tethxSwitch:(role:string)=>void}).tethxSwitch=(role:string)=>{active=role};
    const wallet={version:"1.0.0",name:"Tethx test Phantom",icon:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>",chains:["solana:devnet"],get accounts(){return [accounts[active]]},features:{"standard:connect":{version:"1.0.0",connect:async()=>({accounts:[accounts[active]]})},"standard:disconnect":{version:"1.0.0",disconnect:async()=>{}},"solana:signTransaction":{version:"1.0.0",supportedTransactionVersions:[0],signTransaction:async({transaction}:{transaction:Uint8Array})=>[{signedTransaction:new Uint8Array(await (window as typeof window & {tethxLiveSign:(role:string,bytes:number[])=>Promise<number[]>}).tethxLiveSign(active,Array.from(transaction)))}]}}};
    window.addEventListener("wallet-standard:app-ready",(event)=>{(event as CustomEvent<{register:(...entries:unknown[])=>void}>).detail.register(wallet)});
  },publicInfo);
  async function connect(role:typeof roles[number]){
    await page.evaluate(role=>(window as typeof window & {tethxSwitch:(role:string)=>void}).tethxSwitch(role),role);
    await page.getByRole("button",{name:"Connect Wallet"}).click();
    await page.getByRole("button",{name:"Tethx test Phantom"}).click();
  }
  async function disconnect(){await page.locator(".topbar-wallet button").last().click();await page.getByRole("button",{name:"Disconnect"}).click()}
  async function verify(expected:string){
    await page.goto("/verify");
    await page.getByPlaceholder("Solana receipt account address").fill(fixture.assetAddress);
    await page.getByRole("button",{name:/Verify identity/}).click();
    await expect(page.locator(".panel").last().getByText(expected,{exact:true})).toBeVisible({timeout:60000});
  }
  async function capture(label:string){const link=page.locator(`a[href*="/tx/"]`).last();const href=await link.getAttribute("href");expect(href).toContain("explorer.solana.com/tx/");signatures[label]=href!.split("/tx/")[1].split("?")[0]}

  await page.goto("/assets/new");await connect("issuer");
  await expect(page.getByText("Issuer authorization verified on devnet.")).toBeVisible();
  await page.getByLabel("External receipt identifier").fill(fixture.receiptIdentifier);
  await page.getByLabel("Commodity or asset").fill("Synthetic grain");
  await page.getByLabel("Quantity").fill("100");
  await page.getByLabel("Unit").fill("bags");
  await page.getByLabel("Custodian").fill("Synthetic test warehouse");
  await page.getByLabel("Asset owner wallet").fill(signers.owner.address);
  await page.getByRole("button",{name:/Register on devnet/}).click();
  await expect(page.getByText(/Registration submitted/)).toBeVisible({timeout:120000});await capture("register");
  await verify("Available");
  await disconnect();await page.goto(`/assets/${fixture.assetAddress}`);await connect("owner");
  await page.getByLabel("Authorized lender public address").fill(signers.lenderA.address);
  await page.getByRole("button",{name:/Sign as owner in Phantom/}).click();
  await expect(page.getByRole("button",{name:/Sign as lender and submit/})).toBeVisible();
  await page.evaluate(()=>(window as typeof window & {tethxSwitch:(role:string)=>void}).tethxSwitch("lenderA"));
  await page.getByRole("button",{name:/Sign as lender and submit/}).click();
  await expect(page.getByText(/Transaction confirmed/)).toBeVisible({timeout:120000});await capture("pledge");
  await verify("Pledged");
  await disconnect();await page.goto(`/assets/${fixture.assetAddress}`);await connect("lenderA");
  await page.getByRole("button",{name:/Release pledge/}).click();
  await expect(page.getByText(/Transaction confirmed/)).toBeVisible({timeout:120000});await capture("release");
  await verify("Available");
  await disconnect();await page.goto(`/assets/${fixture.assetAddress}`);await connect("issuer");
  await page.getByRole("button",{name:/Redeem receipt/}).click();
  await expect(page.getByText(/Transaction confirmed/)).toBeVisible({timeout:120000});await capture("redeem");
  await verify("Redeemed");
  await writeFile("artifacts/browser-live-transactions.json",JSON.stringify({assetAddress:fixture.assetAddress,signatures},null,2)+"\n");
});
