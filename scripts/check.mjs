// Runs every check at once and prints the output of any that fail. The game is built first,
// for the browser run.
// Unit tests run in shards, because the slowest files otherwise queue behind each other.
import { spawn } from "node:child_process";

const SHARDS = 4;
const shard = (n) => [`unit ${n}/${SHARDS}`, `vitest run --shard=${n}/${SHARDS} --maxWorkers=2`];

const CHECKS = {
  lint: "biome check .",
  "types (tests)": "tsc --noEmit -p .",
  "types (app)": "tsc --noEmit -p tsconfig.app.json",
  "types (sim)": "tsc --noEmit -p tsconfig.sim.json",
  ...Object.fromEntries(Array.from({ length: SHARDS }, (_, i) => shard(i + 1))),
  browser: "playwright test",
};

function run(name, command) {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn("pnpm", ["exec", ...command.split(" ")], {
      env: { ...process.env, BUILT: "1" },
    });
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

const built = await run("build", "vite build");
if (built.code !== 0) {
  console.log(built.output);
  process.exit(1);
}
const results = await Promise.all(Object.entries(CHECKS).map(([n, c]) => run(n, c)));
const failed = results.filter((r) => r.code !== 0);
for (const f of failed) console.log(`\n--- ${f.name} ---\n${f.output}`);
process.exit(failed.length === 0 ? 0 : 1);
