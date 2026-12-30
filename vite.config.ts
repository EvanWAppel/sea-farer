import { execFileSync } from "node:child_process";
import { unwatchFile, watchFile } from "node:fs";
import { defineConfig } from "vitest/config";
import { buildVersion } from "./scripts/releases.ts";

const version = buildVersion();

export default defineConfig({
  envDir: false,
  define: { __SEA_VERSION__: JSON.stringify(version) },
  plugins: [
    {
      name: "sea-build-version",
      configureServer(server) {
        // The reflog path belongs to this worktree, including when the branch changes.
        const head = execFileSync("git", ["rev-parse", "--git-path", "logs/HEAD"], {
          encoding: "utf8",
        }).trim();
        const refresh = () => {
          if (version !== buildVersion()) void server.restart();
        };
        watchFile(head, { interval: 1000, persistent: false }, refresh);
        server.httpServer?.once("close", () => unwatchFile(head, refresh));
      },
    },
  ],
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
