import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const origin = process.env.TETHX_DEPLOYMENT_URL || "https://tethx01.vercel.app";
const receipt = "4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv";
const routes = process.env.TETHX_SMOKE_ROUTES?.split(",") || ["/", "/dashboard", "/assets", "/assets/new", `/assets/${receipt}`, "/commitments", "/verify", "/activity", "/demo", "/docs"];
const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
let failed = false;

try {
  for (const [size, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
    for (const path of routes) {
      const page = await browser.newPage({ viewport });
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("console", message => { if (message.type() === "error") errors.push(message.text()) });
      page.on("requestfailed", request => {
        if (!request.failure()?.errorText?.includes("ERR_ABORTED")) errors.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`);
      });
      try {
        const response = await page.goto(new URL(path, origin).href, { waitUntil: "domcontentloaded", timeout: 30_000 });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(1200);
        if (path === "/") {
          await page.locator(".sculpture-frame img").waitFor();
          await page.waitForTimeout(1600);
          await page.screenshot({ path: `artifacts/screenshots/deployed-${size}-hero.png` });
          await page.screenshot({ path: `artifacts/screenshots/deployed-${size}-homepage.png`, fullPage: true });
          const gallery = page.locator(".asset-gallery");
          await gallery.scrollIntoViewIfNeeded();
          await page.locator('.asset-gallery[data-running="true"]').waitFor();
          const imagesLoaded = await page.locator(".asset-gallery-set").first().locator("img").evaluateAll(images => images.every(image => image.naturalWidth > 0));
          assert.equal(imagesLoaded, true, "asset images failed to load");
          assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "horizontal page overflow");
          if (size === "desktop") {
            const box = await gallery.boundingBox();
            assert.ok(box, "carousel is not visible");
            await page.mouse.move(box.x + 40, box.y + 100);
            await page.locator('.asset-gallery[data-running="false"]').waitFor();
            const before = await page.locator(".asset-gallery-track").evaluate(element => getComputedStyle(element).transform);
            await page.waitForTimeout(200);
            const after = await page.locator(".asset-gallery-track").evaluate(element => getComputedStyle(element).transform);
            assert.equal(after, before, "carousel moved while hovered");
            await page.mouse.move(0, 0);
            await page.locator('.asset-gallery[data-running="true"]').waitFor();
          }
          await page.getByRole("button", { name: /Pause carousel/ }).click();
          await page.locator('.asset-gallery[data-running="false"]').waitFor();
          await page.locator(".asset-gallery-set").first().getByRole("button", { name: /Explore Warehouse receipts/ }).click();
          const dialog = page.getByRole("dialog");
          await dialog.getByText("Current prototype", { exact: true }).waitFor();
          await dialog.locator("img").evaluate(async image => { await image.decode() });
          await page.screenshot({ path: `artifacts/screenshots/deployed-${size}-asset-detail.png` });
          await dialog.getByRole("button", { name: "Close asset details" }).click();
          await page.getByRole("button", { name: /Play carousel/ }).click();
          await page.locator('.lifecycle-stage[data-stage="03"]').scrollIntoViewIfNeeded();
          await page.locator('.lifecycle-visual[data-active-stage="03"]').waitFor();
          await page.locator('.lifecycle-stage[data-stage="02"]').evaluate(element => element.scrollIntoView({ block: "center" }));
          await page.locator('.lifecycle-visual[data-active-stage="02"]').waitFor();
        }
        if (path === "/demo") {
          assert.equal(await page.locator(".demo-stages li").count(), 6);
          await page.getByRole("button", { name: /Reject conflicting lender pledge/ }).click();
          await page.getByText(/on-chain program rejected the attempt/).waitFor();
          const link = page.getByRole("link", { name: /Inspect this transaction/ });
          assert.match(await link.getAttribute("href") || "", /XxGXLvrh2mChs3sUX6opNrppkw9emYr7TVuiv2A4XYWEHhJkqn8jqypfK5XgBEHwRJNYMontYJ95Ejip1zVxnvx/);
          await page.screenshot({ path: `artifacts/screenshots/deployed-${size}-demo-rejection.png`, fullPage: true });
          await page.getByRole("button", { name: /Restart/ }).click();
          await page.locator('[role="progressbar"][aria-valuenow="2"]').waitFor({ timeout: 9000 });
          await page.getByRole("tab", { name: "Verify live state" }).click();
          await page.getByRole("button", { name: /Verify live state/ }).click();
          await page.locator(".demo-live-result").getByText("Redeemed", { exact: true }).first().waitFor();
          assert.match(await page.locator(".demo-live-result").innerText(), /4sPnhTXoj6zYUrFCvBoBjZvj9L8RrjjHH6iVrfvV5Bvv/);
          await page.screenshot({ path: `artifacts/screenshots/deployed-${size}-demo-live.png`, fullPage: true });
        }
        const status = response?.status() ?? 0;
        results.push({ size, path, status, errors });
        console.log(`${size} ${path}: ${status}, ${errors.length} errors`);
        if (status !== 200 || errors.length) failed = true;
      } catch (error) {
        results.push({ size, path, error: error instanceof Error ? error.message : String(error), errors });
        console.log(`${size} ${path}: ${error instanceof Error ? error.message : String(error)}`);
        failed = true;
      } finally {
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ origin, results, passed: results.filter(result => result.status === 200 && result.errors.length === 0).length, total: results.length }, null, 2));
if (failed) process.exitCode = 1;
