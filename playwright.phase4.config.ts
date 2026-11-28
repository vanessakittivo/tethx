import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/browser",
  timeout: 120_000,
  expect: { timeout: 30_000 },
  use: { baseURL: "http://localhost:3000", browserName: "chromium", channel: "chrome", headless: true },
  reporter: [["list"], ["json", { outputFile: "artifacts/browser-results.json" }]],
});
