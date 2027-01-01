import { defineConfig, devices } from "@playwright/test";
import { FAKE_KEY } from "./tests/support/fake-credentials.mjs";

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
      // Clé FACTICE : elle prime sur toute valeur d'un fichier .env du poste et ne correspond à aucun compte réel.
      env: { ESTM_BLOG_API_URL: `http://127.0.0.1:${apiPort}`, ESTM_BLOG_API_KEY: FAKE_KEY, ESTM_BLOG_FEED_CACHE_MS: "1500" },
      url: "http://127.0.0.1:3100",
      reuseExistingServer: false,
    },
  ],
});
