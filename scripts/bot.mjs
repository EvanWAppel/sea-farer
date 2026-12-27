// Balance report: the bot plays many planets at once, on several cores, and says how it went.
//   pnpm bot [planets=60] [plan=muskets] [nerve=2] [hunt]
// With "hunt" it goes on to fight, until it has taken a bigger ship.
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/bot";

if (isMainThread) {
  const [planets = "60", plan = "muskets", nerve = "2", hunting] = process.argv.slice(2);
  await build({ logLevel: "error", build: { ssr: "src/bot/bot.ts", outDir, emptyOutDir: true } });
  const started = performance.now();
  const seeds = Array.from({ length: Number(planets) }, (_, i) => `bot-${i}`);
  const crews = Math.max(1, Math.min(4, cpus().length - 2));
  const reports = (
    await Promise.all(
      Array.from({ length: crews }, (_, w) => {
        const share = seeds.filter((_, i) => i % crews === w);
        return new Promise((resolve, reject) => {
          const data = {
            share,
            plan: plan.split(","),
            nerve: Number(nerve),
            hunting: hunting === "hunt",
          };
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
          worker.on("message", resolve);
          worker.on("error", reject);
        });
      }),
    )
  ).flat();

  const at = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
  const spread = (values, digits = 1) => {
    const s = [...values].sort((a, b) => a - b);
    return [0, 0.1, 0.5, 0.9, 1].map((q) => at(s, q)?.toFixed(digits)).join(" / ");
  };
  console.log(`${planets} planets, nerve ${nerve}. Spread is min / 10% / median / 90% / max.`);
  plan.split(",").forEach((id, i) => {
    const done = reports.map((r) => r.minutes[i]).filter((m) => m !== null);
    console.log(`${id}: made on ${done.length} of ${planets}, after ${spread(done)} minutes`);
  });
  const share = (test) => `${Math.round((reports.filter(test).length / reports.length) * 100)}%`;
  console.log(
    `trips home: ${spread(
      reports.map((r) => r.trips),
      0,
    )}`,
  );
  console.log(
    `strange trades: ${spread(
      reports.map((r) => r.trades),
      0,
    )}`,
  );
  console.log(`went hungry: ${share((r) => r.hungry)}, lost a ship: ${share((r) => r.losses > 0)}`);
  console.log(
    `knocks against land: ${spread(
      reports.map((r) => r.knocks),
      0,
    )}`,
  );
  if (hunting === "hunt") {
    const taken = reports.map((r) => r.bigger).filter((m) => m !== null);
    console.log(
      `took a bigger ship: on ${taken.length} of ${planets}, after ${spread(taken)} minutes`,
    );
    for (const how of ["won", "lost", "fled", "they-fled"]) {
      const all = reports.map((r) => r.fights[how]);
      console.log(`fights ${how}: ${all.reduce((a, b) => a + b, 0)} in all, ${spread(all, 0)}`);
    }
    console.log(
      `coin at the end: ${spread(
        reports.map((r) => r.coin),
        0,
      )}`,
    );
  }
  console.log(
    `tolls paid: ${spread(
      reports.map((r) => r.tolls),
      0,
    )}`,
  );
  const never = reports.filter((r) => r.minutes.includes(null)).map((r) => r.seed);
  if (never.length > 0) console.log(`never finished: ${never.join(", ")}`);
  for (const r of reports) if (r.stuck) console.log(`stuck: ${r.seed} at ${r.stuck}`);
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { play } = await import(new URL(`../${outDir}/bot.js`, import.meta.url).href);
  const { share, plan, nerve, hunting } = workerData;
  parentPort.postMessage(share.map((s) => play(s, plan, nerve, hunting ? 240 : 120, hunting)));
}
