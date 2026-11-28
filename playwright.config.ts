import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: { baseURL: "http://127.0.0.1:3001", browserName: "chromium", channel: "chrome", headless: true },
  reporter: [["list"], ["json", { outputFile: "artifacts/browser-results.json" }]],
  webServer: { command: "npm run start -- -p 3001", url: "http://127.0.0.1:3001/dashboard", reuseExistingServer: process.env.PLAYWRIGHT_REUSE_SERVER === "1", timeout: 60_000 },
});
