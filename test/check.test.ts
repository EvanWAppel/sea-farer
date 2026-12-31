import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it, onTestFinished } from "vitest";
import { fresh } from "./helpers/fresh";
import { deferredOnCommit, slowTests } from "./helpers/slow";

it("finishes the other checks before starting the browser and reports every failure", () => {
  const dir = mkdtempSync(resolve("test", ".check-"));
  onTestFinished(() => rmSync(dir, { recursive: true }));
  // Only the stand-in is on PATH. Make the unit run finish last.
  writeFileSync(
    resolve(dir, "pnpm"),
    `#!/bin/sh
case "$2" in
  vitest) /bin/sleep 0.2; echo unit >> "$LOG"; echo "unit failure"; exit 1 ;;
  playwright) echo browser >> "$LOG"; echo "browser failure"; exit 1 ;;
  *) echo "$2" >> "$LOG" ;;
esac
`,
    { mode: 0o755 },
  );
  const log = resolve(dir, "log");
  const result = spawnSync(process.execPath, ["scripts/check.mjs"], {
    env: { PATH: dir, LOG: log },
    encoding: "utf8",
  });
  expect(result.status, result.stderr).toBe(1);
  const runs = readFileSync(log, "utf8").trim().split("\n");
  expect(runs[0]).toBe("vite");
  expect(runs).toContain("unit");
  expect(runs.at(-1)).toBe("browser");
  expect(result.stdout.match(/^(pass|FAIL) {2}/gm)).toHaveLength(runs.length);
  expect(result.stdout).toContain("unit failure");
  expect(result.stdout).toContain("browser failure");
});

it("only defers named test files that still exist", () => {
  expect(new Set(slowTests).size).toBe(slowTests.length);
  expect(slowTests.length).toBeGreaterThan(0);
  for (const file of slowTests) {
    expect(file).toMatch(/^test\/[\w/-]+\.test\.ts$/);
    expect(statSync(file).isFile(), file).toBe(true);
  }
});

it("builds a fixture once and gives each test its own nested state", () => {
  let builds = 0;
  const game = fresh(() => ({ ship: { cargo: [++builds] } }));
  game().ship.cargo.push(2);
  expect(game().ship.cargo).toEqual([1]);
  expect(builds).toBe(1);
});

it("runs a slow test on commit when it or its corresponding source changed", () => {
  const deferred = deferredOnCommit([
    "src/sim/routes.ts",
    "test/app/session.test.ts",
    "src/sim/boats.ts",
    "src/content/captains.ts",
  ]);
  expect(deferred).not.toContain("test/sim/routes.test.ts");
  expect(deferred).not.toContain("test/app/session.test.ts");
  expect(deferred).not.toContain("test/sim/boats.test.ts");
  expect(deferred).toContain("test/render/boats.test.ts");
  expect(deferred).toContain("test/sim/captains.test.ts");
  expect(deferredOnCommit([])).toEqual(slowTests);
});
