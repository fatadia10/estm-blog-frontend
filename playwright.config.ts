import { defineConfig, devices } from "@playwright/test";

const apiPort = 3101;

export default defineConfig({
  testDir: "./tests/e2e",
  // Un seul worker : les scénarios de panne pilotent la fausse API partagée.
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3100", channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "mobile-chromium", use: { ...devices["Pixel 5"] } },
    { name: "desktop-chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [
    {
      command: "node tests/e2e/fake-api.mjs",
      env: { FAKE_API_PORT: String(apiPort) },
      url: `http://127.0.0.1:${apiPort}/api/v1/categories`,
      reuseExistingServer: false,
    },
    {
      command: "npm run dev -- --hostname 127.0.0.1 --port 3100",
      env: { ESTM_BLOG_API_URL: `http://127.0.0.1:${apiPort}` },
      url: "http://127.0.0.1:3100",
      reuseExistingServer: false,
    },
  ],
});
