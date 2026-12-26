import { defineConfig } from "@playwright/test";

// Headless Chromium against the built game on localhost only (D-006).
const PORT = 4179;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 4 : 6,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  // Fail fast: the slowest test takes about five seconds.
  timeout: process.env.CI ? 25_000 : 12_000,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    headless: true,
    actionTimeout: 5_000,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
