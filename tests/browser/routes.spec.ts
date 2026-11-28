import { test, expect } from "@playwright/test";
import { mkdir } from "node:fs/promises";
const receipt = "45aw9VLGpKPFvKn69owb94pZf9ZK5UfyD24xftFi7WuH";
const routes: Array<[string,string,string]> = [["/dashboard","Collateral overview","dashboard"],["/assets","Registered assets","assets"],["/assets/new","Register a receipt","register"],[`/assets/${receipt}`,"Receipt detail","detail"],["/commitments","Active pledges","commitments"],["/verify","Verify an asset commitment.","verify"],["/activity","Protocol activity","activity"],["/demo","See the invariant hold.","demo"],["/docs","Build on Tethx","docs"]];
test.beforeAll(async()=>{await mkdir("artifacts/screenshots",{recursive:true})});
for (const [size,viewport] of [["desktop",{width:1440,height:900}],["mobile",{width:390,height:844}]] as const) {
  test(`${size}: all nine routes render without app errors`,async({page})=>{
    await page.setViewportSize(viewport);
    const exceptions:string[]=[],network:string[]=[],consoleErrors:string[]=[];
    page.on("pageerror",e=>exceptions.push(e.message));
    page.on("console",message=>{if(message.type()==="error")consoleErrors.push(message.text())});
    page.on("requestfailed",r=>network.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`));
    for(const [path,title,name] of routes){
      const response=await page.goto(path,{waitUntil:"domcontentloaded"});
      expect(response?.status(),path).toBe(200);
      await expect(page.getByRole("heading",{level:1,name:title})).toBeVisible();
      await expect(page.locator(size==="mobile"?".mobile-brand":".brand")).toBeVisible();
      if(name==="dashboard")await expect(page.getByRole("row",{name:/45aw9/})).toBeVisible();
      if(name==="assets")await expect(page.getByRole("row",{name:/45aw9/})).toBeVisible();
      if(name==="detail")await expect(page.getByText("Redeemed",{exact:true})).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:`artifacts/screenshots/${size}-${name}.png`,fullPage:true});
    }
    expect(exceptions,"browser exceptions").toEqual([]);
    expect(network.filter(x=>x.includes("127.0.0.1")&&!x.includes("ERR_ABORTED")),"failed local requests").toEqual([]);
    expect(consoleErrors.filter(x=>!x.includes("net::ERR_ABORTED")),"browser console errors").toEqual([]);
    console.log(`${size} failed network requests: ${JSON.stringify(network)}`);
  });
}
test("public verification reads the genuine devnet receipt",async({page})=>{
  await page.goto("/verify");
  await page.getByPlaceholder("Solana receipt account address").fill(receipt);
  await page.getByRole("button",{name:/Verify identity/}).click();
  await expect(page.locator(".panel").last().getByText("Redeemed",{exact:true})).toBeVisible();
  await expect(page.locator(".panel").last().getByText(receipt)).toBeVisible();
});
test("supplied Satoshi and General Sans fonts load locally",async({page})=>{
  const remoteFonts:string[]=[];
  page.on("request",request=>{if(request.url().includes("fontshare.com"))remoteFonts.push(request.url())});
  await page.goto("/dashboard");
  const faces=await page.evaluate(async()=>{await document.fonts.ready;return Array.from(document.fonts).map(face=>({family:face.family,status:face.status}))});
  expect(faces.some(face=>face.family.toLowerCase().includes("satoshi")&&face.status==="loaded"),JSON.stringify(faces)).toBe(true);
  expect(faces.some(face=>face.family.toLowerCase().includes("general")&&face.status==="loaded"),JSON.stringify(faces)).toBe(true);
  expect(remoteFonts).toEqual([]);
});
test("public verifier rejects accounts outside the Tethx program",async({page})=>{
  await page.route("https://api.devnet.solana.com/**",async route=>{
    const request=JSON.parse(route.request().postData()||"{}");
    if(request.method==="getAccountInfo")await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({jsonrpc:"2.0",id:request.id,result:{value:{owner:"11111111111111111111111111111111",data:[Buffer.alloc(196).toString("base64"),"base64"]}}})});
    else await route.continue();
  });
  await page.goto("/verify");
  await page.getByPlaceholder("Solana receipt account address").fill(receipt);
  await page.getByRole("button",{name:/Verify identity/}).click();
  await expect(page.getByText(/Not found\. No registered Tethx receipt identity/)).toBeVisible();
});
test("six-stage demo plays historical transactions and verifies live state",async({page})=>{
  await page.goto("/demo");
  await expect(page.getByText(/Historical playback of synthetic receipt/)).toBeVisible();
  await expect(page.locator(".demo-stages li")).toHaveCount(6);
  await expect(page.getByText("9WQpeDZD5k9euLBiT9kSXTGNJZKYCTFtW8Kige3ZYS5LbTbXByA6VbYHcEaSjL8WWh6Jj6kEmYJBXJCqET4Nymu")).toBeVisible();
  await page.getByRole("button",{name:/Reject conflicting lender pledge/}).click();
  await expect(page.getByText(/on-chain program rejected the attempt/)).toBeVisible();
  await expect(page.getByText("XxGXLvrh2mChs3sUX6opNrppkw9emYr7TVuiv2A4XYWEHhJkqn8jqypfK5XgBEHwRJNYMontYJ95Ejip1zVxnvx")).toBeVisible();
  await expect(page.getByRole("link",{name:/Inspect this transaction/})).toHaveAttribute("href",/XxGXLvrh2mChs3sUX6opNrppkw9emYr7TVuiv2A4XYWEHhJkqn8jqypfK5XgBEHwRJNYMontYJ95Ejip1zVxnvx/);
  await page.screenshot({path:"artifacts/screenshots/desktop-demo-rejection.png",fullPage:true});
  await page.getByRole("button",{name:/Restart/}).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow","1");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow","2",{timeout:8000});
  await page.getByRole("button",{name:/Pause/}).click();
  await page.getByRole("tab",{name:"Verify live state"}).click();
  await page.getByRole("button",{name:/Verify live state/}).click();
  await expect(page.locator(".demo-live-result")).toContainText("Redeemed");
  await expect(page.locator(".demo-live-result")).toContainText("4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv");
  await expect(page.locator(".demo-live-result")).toContainText("None");
  await expect(page.locator(".demo-live-result")).toContainText("Verified at");
  await page.screenshot({path:"artifacts/screenshots/desktop-demo-live.png",fullPage:true});
});
test("loading and RPC error states are explicit",async({page})=>{
  await page.route("https://api.devnet.solana.com/**",async route=>{
    if(route.request().postData()?.includes("getProgramAccounts"))await route.fulfill({status:503,body:"Unavailable"});
    else await route.continue();
  });
  await page.goto("/dashboard");
  await expect(page.getByText(/Could not load devnet receipts/)).toBeVisible();
});
test("wallet-standard connector can connect, reveal on-chain role, and disconnect",async({page})=>{
  await page.goto("/dashboard");
  await page.getByRole("button",{name:"Connect Wallet"}).click();
  await page.evaluate(()=>{
    const account={address:"3FvoZLSo3Xzw8pCbX8scnKcNTFsqrJNL9sQnCwbXWWoN",publicKey:new Uint8Array(32),chains:["solana:devnet"],features:["solana:signTransaction"]};
    const wallet={version:"1.0.0",name:"Playwright synthetic wallet",icon:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>",chains:["solana:devnet"],accounts:[account],features:{"standard:connect":{version:"1.0.0",connect:async()=>({accounts:[account]})},"standard:disconnect":{version:"1.0.0",disconnect:async()=>{}},"solana:signTransaction":{version:"1.0.0",supportedTransactionVersions:[0],signTransaction:async()=>{throw Error("User rejected")}}}};
    window.dispatchEvent(new CustomEvent("wallet-standard:register-wallet",{detail:(api:{register:(w:typeof wallet)=>void})=>api.register(wallet)}));
  });
  await page.getByRole("button",{name:"Playwright synthetic wallet"}).click();
  await expect(page.getByText(/On-chain roles: issuer/)).toBeVisible();
  await page.getByRole("button",{name:/3Fvo/}).click();
  await page.getByRole("button",{name:"Disconnect"}).click();
  await expect(page.getByRole("button",{name:"Connect Wallet"})).toBeVisible();
});
