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
