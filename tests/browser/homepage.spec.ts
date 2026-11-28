import { test, expect } from "@playwright/test";

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]] as const) {
  test(`marketing homepage ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()) });
    const response = await page.goto("/", { waitUntil: "networkidle" });
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: /One asset.*One active claim/s })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Trust shouldn't be fragmented/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /A new foundation for/ })).toBeVisible();
    await expect(page.locator(".sculpture-frame img")).toBeVisible();
    await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", /icon\.png/);
    await page.screenshot({ path: `artifacts/screenshots/${name}-homepage.png`, fullPage: true });
    expect(errors).toEqual([]);
    const launch = page.getByRole("link", { name: /Launch app/i }).first();
    await launch.click();
    await expect(page).toHaveURL(/\/dashboard$/);
  });
}

test("marketing scroll story reverses and keeps asset gallery accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const failures: string[] = [];
  page.on("pageerror", error => failures.push(error.message));
  page.on("requestfailed", request => failures.push(`${request.method()} ${request.url()}`));
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".liquid-glass")).toHaveCount(2);
  await expect(page.locator(".asset-gallery-item")).toHaveCount(6);
  await expect(page.locator(".product-preview img")).toBeVisible();
  await expect.poll(() => page.locator(".product-preview img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.locator('.lifecycle-stage[data-stage="03"]').scrollIntoViewIfNeeded();
  await expect(page.locator(".lifecycle-visual")).toHaveAttribute("data-active-stage", "03");
  await page.screenshot({ path: "artifacts/screenshots/desktop-lifecycle.png" });
  await page.locator('.lifecycle-stage[data-stage="02"]').scrollIntoViewIfNeeded();
  await expect(page.locator(".lifecycle-visual")).toHaveAttribute("data-active-stage", "02");
  await page.locator(".asset-gallery").focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => page.locator(".asset-gallery").evaluate(element => element.scrollLeft)).toBeGreaterThan(0);
  await page.locator(".product-preview").scrollIntoViewIfNeeded();
  await page.screenshot({ path: "artifacts/screenshots/desktop-product-preview.png" });
  expect(failures).toEqual([]);
});

test("reduced motion keeps the hero and navigation usable", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".sculpture-frame img")).toBeVisible();
  const animation = await page.locator(".sculpture-frame img").evaluate(element => getComputedStyle(element).animationName);
  expect(animation).toBe("none");
  await page.getByRole("link", { name: /Launch app/i }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
});
