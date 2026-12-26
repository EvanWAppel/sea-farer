// Runs every check at once and prints the output of any that fail. The browser run builds the
// game itself, so it also covers `vite build`; a separate build here would fight it over dist/.
import { spawn } from "node:child_process";

const CHECKS = {
  lint: "biome check .",
  "types (tests)": "tsc --noEmit -p .",
  "types (app)": "tsc --noEmit -p tsconfig.app.json",
  "types (sim)": "tsc --noEmit -p tsconfig.sim.json",
  unit: "vitest run",
  browser: "playwright test",
};

function run(name, command) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn("pnpm", ["exec", ...command.split(" ")]);
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (code) => {
      const seconds = ((performance.now() - started) / 1000).toFixed(1);
      console.log(`${code === 0 ? "pass" : "FAIL"}  ${name}  ${seconds}s`);
      resolve({ name, code, output });
    });
  });
}

const results = await Promise.all(Object.entries(CHECKS).map(([n, c]) => run(n, c)));
const failed = results.filter((r) => r.code !== 0);
for (const f of failed) console.log(`\n--- ${f.name} ---\n${f.output}`);
process.exit(failed.length === 0 ? 0 : 1);
