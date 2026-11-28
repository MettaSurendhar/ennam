import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./",
  timeout: 30000,
  outputDir: "../../qa/test-results",
  use: {
    baseURL: "http://localhost:3000",
    headless: true,
    channel: "msedge",
  },
  reporter: [["list"]],
});
