import { chromium } from "@playwright/test";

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
          await page.locator('.lifecycle-stage[data-stage="03"]').scrollIntoViewIfNeeded();
          await page.locator('.lifecycle-visual[data-active-stage="03"]').waitFor();
          await page.locator('.lifecycle-stage[data-stage="02"]').evaluate(element => element.scrollIntoView({ block: "center" }));
          await page.locator('.lifecycle-visual[data-active-stage="02"]').waitFor();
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
