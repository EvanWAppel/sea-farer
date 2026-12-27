// Balance report for fights: the opponent plays itself thousands of times, on several cores.
//   pnpm fights [fights for each line, each way=90]
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/fights";
const skiff = (hands, more) => ({ hull: "skiff", hands, ...more });
const cutter = (hands, more) => ({ hull: "cutter", hands, ...more });

const equals = [
  ["skiff 3 v 3", skiff(3), skiff(3)],
  ["skiff 5 v 5", skiff(5), skiff(5)],
  ["cutter 6 v 6", cutter(6), cutter(6)],
  ["cutter 10 v 10", cutter(10), cutter(10)],
];
const uneven = [
  ["1.5: skiff 3 v 2", skiff(3), skiff(2)],
  ["1.5: cutter 6 v 4", cutter(6), cutter(4)],
  ["1.5: cutter 9 v 6", cutter(9), cutter(6)],
  ["1.25: skiff 5 v 4", skiff(5), skiff(4)],
  ["1.25: cutter 10 v 8", cutter(10), cutter(8)],
  ["2: cutter 10 v 5", cutter(10), cutter(5)],
  ["skiff 5 v cutter 5", skiff(5), cutter(5)],
];
const others = [
  ["v trader, skiff 3 v 3", skiff(3), skiff(3, { kind: "trader" })],
  ["v trader, unarmed", skiff(3), skiff(3, { kind: "trader", unarmed: true })],
  ["v weak trader, 5 v 3", skiff(5), skiff(3, { kind: "trader" })],
  ["you unarmed, skiff 3 v 3", skiff(3, { unarmed: true }), skiff(3)],
];

/** Every line of the report, each fought once with you moving first and once with them. */
const lines = [
  // Close calls need more fights to call.
  ...equals.map(([name, you, them]) => ({ name, you, them, style: "thinking", times: 4 })),
  ...uneven.flatMap(([name, a, b]) => [
    { name, you: a, them: b, style: "thinking" },
    { name: `  the other way`, you: b, them: a, style: "thinking" },
  ]),
  ...others.map(([name, you, them]) => ({ name, you, them, style: "thinking" })),
  ...["all at the crew", "all at the sails", "always boarding"].flatMap((style) =>
    [equals[0], equals[3]].map(([name, you, them]) => ({
      name: `${style}, ${name}`,
      you,
      them,
      style,
    })),
  ),
];

if (isMainThread) {
  const n = Number(process.argv[2] ?? 90);
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/duel.ts", outDir, emptyOutDir: true },
  });
  const started = performance.now();
  const crews = Math.max(1, Math.min(3, cpus().length - 2));
  const parts = await Promise.all(
    Array.from(
      { length: crews },
      (_, w) =>
        new Promise((resolve, reject) => {
          const data = { from: Math.floor((n * w) / crews), to: Math.floor((n * (w + 1)) / crews) };
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
          worker.on("message", resolve);
          worker.on("error", reject);
        }),
    ),
  );
  report(lines.map((_, i) => ["you", "them"].map((first) => parts.flatMap((p) => p[i][first]))));
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { duels, planet } = await import(new URL(`../${outDir}/duel.js`, import.meta.url).href);
  const { from, to } = workerData;
  const game = planet(`fights-${from}`);
  parentPort.postMessage(
    lines.map(({ times = 1, ...line }, i) =>
      Object.fromEntries(
        ["you", "them"].map((first) => [
          first,
          duels(game, `${i}-${first}`, { ...line, first }, from * times, to * times),
        ]),
      ),
    ),
  );
}

function report(results) {
  const share = (all, test) => `${Math.round((all.filter(test).length / all.length) * 100)}%`;
  const wins = (all) => (all.filter((r) => r.winner === "you").length / all.length) * 100;
  const mean = (all, of) => all.reduce((sum, r) => sum + of(r), 0) / all.length;
  const row = (name, ...cells) =>
    console.log(name.padEnd(34) + cells.map((c) => String(c).padStart(9)).join(""));
  row("", "you win", "edge", "rounds", "lost", "struck", "boarded", "fled", "stuck");
  lines.forEach(({ name }, i) => {
    const [first, second] = results[i];
    const all = [...first, ...second];
    row(
      name,
      `${wins(all).toFixed(1)}%`,
      (wins(first) - wins(second)).toFixed(1),
      mean(all, (r) => r.rounds).toFixed(1),
      `${Math.round(mean(all, (r) => r.lost) * 100)}%`,
      ...["struck", "boarded", "fled", "unfinished"].map((how) => share(all, (r) => r.how === how)),
    );
  });
  console.log("Edge: points gained by moving first. Lost: share of the winner's crew.");
}
