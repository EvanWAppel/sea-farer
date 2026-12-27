import { defineConfig } from "@playwright/test";

// Headless Chromium against the built game on localhost only (D-006).
// Each folder gets its own port, so several worktrees can run their checks at once.
const folder = [...process.cwd()].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1000, 7);
const PORT = 4200 + folder;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 4 : 5,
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
    command: `${process.env.BUILT ? "" : "pnpm build && "}pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
