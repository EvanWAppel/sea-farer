// Balance report: what the four powers make of each planet while the player sits at anchor at home.
//   pnpm powers [planets=24] [days=300] [name=realm]
// Another name gives other planets, to see that numbers tuned on some hold on the rest.
// Only the powers are run, since nothing else touches them. The last lines time them, and the whole game.
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/powers";
const load = () => import(new URL(`../${outDir}/powers.js`, import.meta.url).href);

if (isMainThread) {
  const [planets = "24", days = "300", name = "realm"] = process.argv.slice(2);
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/powers.ts", outDir, emptyOutDir: true },
  });
  const started = performance.now();
  const seeds = Array.from({ length: Number(planets) }, (_, i) => `${name}-${i}`);
  const crews = Math.min(seeds.length, Math.max(1, Math.min(2, availableParallelism() - 1)));
  const parts = await Promise.all(
    Array.from({ length: crews }, (_, n) => {
      const mine = seeds.filter((_, i) => i % crews === n);
      return new Promise((resolve, reject) => {
        const worker = new Worker(fileURLToPath(import.meta.url), {
          workerData: { seeds: mine, days: Number(days) },
        });
        worker.on("message", resolve);
        worker.on("error", reject);
      });
    }),
  );
  report(parts.flat(), Number(days));
  await time(Number(days));
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { watch } = await load();
  parentPort.postMessage(workerData.seeds.map((seed) => watch(seed, workerData.days)));
}

function row(name, ...cells) {
  console.log(String(name).padEnd(14) + cells.map((c) => String(c).padStart(12)).join(""));
}
function mean(values) {
  return values.reduce((sum, v) => sum + v, 0) / Math.max(1, values.length);
}
function spread(values) {
  const middle = mean(values);
  return Math.sqrt(mean(values.map((v) => (v - middle) ** 2)));
}
function percent(share) {
  return `${Math.round(share * 100)}%`;
}

function report(all, days) {
  const ids = Object.keys(all[0].standings[0].islands);
  const at = (chronicle, day) => chronicle.standings.find((s) => s.day === day);
  const marks = [0, 30, 60, 100, 150, 200, 250, 300, 400].filter((d) => d <= days);
  console.log(`${all.length} planets, ${days} days.\n`);
  for (const what of ["islands", "regions", "coin"]) {
    row(what, ...marks.map((d) => `day ${d}`));
    for (const id of ids)
      row(
        id,
        ...marks.map((d) => {
          const values = all.map((c) => at(c, d)[what][id]);
          return `${mean(values).toFixed(1)} ±${spread(values).toFixed(1)}`;
        }),
      );
    console.log();
  }
  row("free ports", ...marks.map((d) => `day ${d}`));
  for (const ring of ["inner", "middle", "rim"])
    row(ring, ...marks.map((d) => percent(mean(all.map((c) => at(c, d).free[ring])))));
  console.log();
  row("largest", ...marks.map((d) => `day ${d}`));
  for (const id of ids)
    row(id, ...marks.map((d) => percent(mean(all.map((c) => lead(at(c, d), id))))));
  console.log();
  const total = (s) => ids.reduce((sum, id) => sum + s.islands[id], 0);
  const shares = (of) => marks.map((d) => all.map((c) => of(at(c, d)) / c.islands));
  row("all four", ...shares(total).map((v) => percent(mean(v))));
  row("  least", ...shares(total).map((v) => percent(Math.min(...v))));
  row("  most", ...shares(total).map((v) => percent(Math.max(...v))));
  const top = shares((s) => Math.max(...ids.map((id) => s.islands[id])));
  row("largest has", ...top.map((v) => percent(mean(v))));
  row("over 40%", ...top.map((v) => `${v.filter((s) => s > 0.4).length}/${all.length}`));
  console.log("\nIslands changing hands in ten days, and how many were another power's:");
  const tens = marks.slice(1);
  row("up to", ...tens.map((d) => `day ${d}`));
  const until = (c, d, list) => c[list].slice(0, d / 10).slice(-3);
  row("average", ...tens.map((d) => mean(all.flatMap((c) => until(c, d, "taken"))).toFixed(1)));
  row("from others", ...tens.map((d) => mean(all.flatMap((c) => until(c, d, "won"))).toFixed(1)));
  const slow = all.map((c) => c.taken.filter((n) => n < 3).length / c.taken.length);
  console.log(
    `Tens with fewer than 3: ${percent(mean(slow))} of them, ${percent(Math.max(...slow))} on the quietest planet.`,
  );
  const calm = all.map((c) => mean(c.taken.slice(-10)));
  console.log(
    `Average over the last hundred days: under 3 on ${calm.filter((n) => n < 3).length}/${all.length}, least ${Math.min(...calm).toFixed(1)}.\n`,
  );
  row("", "fell", "by day 150", "wars", "as target");
  for (const id of ids) {
    const fell = all.flatMap((c) => c.fell.filter((f) => f.power === id));
    const wars = all.flatMap((c) => c.wars.filter((w) => w.between.includes(id)));
    const hit = wars.filter((w) => w.between[1] === id);
    row(
      id,
      `${fell.length}/${all.length}`,
      `${fell.filter((f) => f.day <= 150).length}/${all.length}`,
      (wars.length / all.length).toFixed(1),
      (hit.length / all.length).toFixed(1),
    );
  }
  const early = all.filter((c) => c.fell.some((f) => f.day <= 150)).length;
  const over = all.flatMap((c) => c.wars.map((w) => w.days).filter((d) => d !== null));
  const first = all.map((c) => c.wars[0]?.day ?? days);
  console.log(
    `Planets with a fall by day 150: ${early}/${all.length}. Wars last ${mean(over).toFixed(0)} days (±${spread(over).toFixed(0)}), the first from day ${mean(first).toFixed(0)}.\n`,
  );
}

/** 1 for the largest, shared out if there are several. */
function lead({ islands }, id) {
  const most = Math.max(...Object.values(islands));
  return islands[id] < most ? 0 : 1 / Object.values(islands).filter((n) => n === most).length;
}

/** What the powers cost in a day late in the game, and the whole game on the same planet. */
async function time(days) {
  const { settled, step, STRIDE, tick } = await load();
  const game = settled("realm-0", days);
  // The same ten days over and over. A tick that is slow every time is slow, and the rest is
  // whatever else the computer was doing.
  const runs = Array.from({ length: 5 }, () => {
    const copy = structuredClone(game);
    return Array.from({ length: (10 * 7200) / STRIDE }, () => clock(() => tick(copy)));
  });
  const ticks = runs[0].map((_, i) => Math.min(...runs.map((r) => r[i])));
  const powers = ticks.reduce((sum, t) => sum + t, 0);
  const worst = Math.max(...runs.flat());
  const whole = clock(() => {
    for (let i = 0; i < 3 * 7200; i++) step(game, []);
  });
  ticks.sort((a, b) => b - a);
  console.log(
    `On day ${days}: the powers take ${(powers / 10).toFixed(1)} ms a day, ${ticks[0].toFixed(2)} ms at most in one tick (then ${ticks[1].toFixed(2)}, ${ticks[2].toFixed(2)}), ${worst.toFixed(2)} with interruptions. The whole game takes ${(whole / 3).toFixed(0)} ms a day.`,
  );
}

function clock(work) {
  const from = performance.now();
  work();
  return performance.now() - from;
}
