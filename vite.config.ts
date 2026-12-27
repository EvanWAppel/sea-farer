import { defineConfig } from "vitest/config";

export default defineConfig({
  // Explicit because the root tsconfig, where Vite looks for this, doesn't cover src/.
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: { target: "es2022", assetsInlineLimit: 0 },
  test: { include: ["test/**/*.test.ts"], environment: "node", testTimeout: 15_000 },
});
