import { defineConfig } from "vitest/config";

export default defineConfig({
  // Explicit because the root tsconfig, where Vite looks for this, doesn't cover src/.
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: { target: "es2022", assetsInlineLimit: 0 },
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    // Says what is wrong with a place put on the planet by hand, once, instead of in every test with a game.
    globalSetup: "test/helpers/stories.ts",
    // Only to catch a test that never ends. On a busy machine, honest ones can take ten times as long.
    testTimeout: 300_000,
    maxWorkers: 5,
  },
});
