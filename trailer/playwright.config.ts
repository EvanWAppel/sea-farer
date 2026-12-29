import { defineConfig } from "@playwright/test";

// The trailer's own run: headless Chromium against the built game on localhost only (D-006), one
// browser at a time, each scene recorded as it is played. `pnpm trailer` runs it and then joins
// what was kept. The port is this folder's, and never the one the checks in `e2e` use.
const folder = [...process.cwd()].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 1000, 7);
// From 7200 up, clear of the ports Chromium won't open (6000 is one).
const PORT = 7200 + folder;

export default defineConfig({
  testDir: ".",
  testMatch: "record.spec.ts",
  outputDir: "out/test-results",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 240_000,
  retries: 0,
  use: {
    baseURL: `http://localhost:${PORT}`,
    headless: true,
    actionTimeout: 10_000,
  },
  webServer: {
    command: `${process.env.BUILT ? "" : "pnpm build && "}pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
