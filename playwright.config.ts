import { defineConfig } from "@playwright/test";

const baseURL = process.env.PW_BASE_URL || "http://127.0.0.1:4173/resumeforge/";
export default defineConfig({
  testDir: "./e2e", fullyParallel: true, workers: 2, timeout: 45_000,
  use: { baseURL, viewport: { width: 1440, height: 900 }, trace: "retain-on-failure" },
  webServer: process.env.PW_BASE_URL ? undefined : {
    command: "node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort", url: baseURL,
    env: { RESUMEFORGE_BASE_PATH: "/resumeforge/" }, reuseExistingServer: !process.env.CI,
  },
});
