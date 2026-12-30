import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: "shared.spec.ts",
  workers: 1,
  reporter: "list",
  use: { headless: true, viewport: { width: 1280, height: 800 } },
});
