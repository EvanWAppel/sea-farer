// Balance report: the bot builds an empire of each size on a few planets, and looks after it alone.
//   pnpm empire [planets=6] [islands=1,3,5,8,12] [days=40] [ways=outpost,agreement] [builds=fort,hall,storehouse] [given]
// Days are counted from the first muskets. "all" islands means as many as it can keep comfortable.
// With "given" it is handed the islands at the start, which asks only whether it can keep them.
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/empire";

if (isMainThread) {
  const [
    planets = "6",
    islands = "1,3,5,8,12",
    days = "40",
    ways = "outpost,agreement",
    builds = "fort,hall,storehouse",
    given,
  ] = process.argv.slice(2);
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/reign.ts", outDir, emptyOutDir: true },
  });
  const started = performance.now();
  const seeds = Array.from({ length: Number(planets) }, (_, i) => `empire-${i}`);
  const sizes = islands.split(",");
  const list = (words) => words.split(",").filter((w) => w !== "" && w !== "none");
  const crews = Math.min(seeds.length, Math.max(1, Math.min(3, cpus().length - 2)));
  const reigns = [];
  // One planet at a time each, because some take far longer than others.
  const next = seeds.values();
  await Promise.all(
    Array.from(
      { length: crews },
      () =>
        new Promise((resolve, reject) => {
          const data = {
            sizes,
            days: Number(days),
            ways: list(ways),
            builds: list(builds),
            given: given === "given",
          };
          const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
          const more = () => {
            const { value, done } = next.next();
            worker.postMessage(done ? null : value);
          };
          worker.on("message", (done) => {
            reigns.push(...done);
            more();
          });
          worker.on("error", reject);
          worker.on("exit", resolve);
          more();
        }),
    ),
  );
  report(sizes, reigns, days);
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { arm, endow, reign } = await import(
    new URL(`../${outDir}/reign.js`, import.meta.url).href
  );
  const { sizes, days, ways, builds, given } = workerData;
  parentPort.on("message", (seed) => {
    if (seed === null) return parentPort.close();
    const start = arm(seed);
    parentPort.postMessage(
      sizes.map((size) => {
        const from = structuredClone(start);
        if (given) endow(from.game, Number(size));
        const islands = size === "all" ? null : Number(size);
        return reign(from, { islands, ways, builds }, days);
      }),
    );
  });
}

function report(sizes, reigns, days) {
  const mean = (all, of) => all.reduce((sum, r) => sum + of(r), 0) / all.length;
  const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const time = (values) => {
    const known = values.filter((v) => v !== null);
    return known.length === 0 ? "never" : `${median(known).toFixed(0)}`;
  };
  const armed = reigns.filter((r) => String(r.islands ?? "all") === sizes[0]).map((r) => r.armed);
  console.log(
    `${armed.length} planets, ${days} days each after muskets, which took ${median(armed).toFixed(0)} minutes (median).`,
  );
  const row = (name, ...cells) =>
    console.log(String(name).padEnd(9) + cells.map((c) => String(c).padStart(9)).join(""));
  row(
    "islands",
    "1st min",
    "all min",
    "reached",
    "kept all",
    "at end",
    "lost",
    "hunger",
    "neglect",
    "bare",
    "raids",
  );
  for (const size of sizes) {
    const all = reigns.filter((r) => String(r.islands ?? "all") === size);
    const lost = all.flatMap((r) => r.lost);
    const to = (cause) => (lost.filter((l) => l.cause === cause).length / all.length).toFixed(1);
    const share = (test) => `${all.filter(test).length}/${all.length}`;
    row(
      size,
      time(all.map((r) => r.first)),
      time(all.map((r) => r.reached)),
      share((r) => r.reached !== null),
      share((r) => r.reached !== null && r.lost.length === 0),
      mean(all, (r) => r.held).toFixed(1),
      (lost.length / all.length).toFixed(1),
      ...["hunger", "neglect", "bare", "raids"].map(to),
    );
  }
  console.log("Lost: islands on each planet, and what did for them.\n");
  row(
    "islands",
    "upkeep",
    "working",
    "claiming",
    "raids",
    "met",
    "held",
    "coin/day",
    "sales/day",
    "regions",
    "1st region",
    "wrecks",
  );
  for (const size of sizes) {
    const all = reigns.filter((r) => String(r.islands ?? "all") === size);
    const spent = (...whys) =>
      `${Math.round(mean(all, (r) => whys.reduce((sum, why) => sum + (r.time[why] ?? 0), 0)) * 100)}%`;
    const came = mean(all, (r) => r.raids.came);
    row(
      size,
      spent("visit", "food", "raid"),
      spent("earn", "mend", "look", "none"),
      spent("kit", "claim", "build"),
      came.toFixed(1),
      mean(all, (r) => r.raids.met).toFixed(1),
      `${Math.round((mean(all, (r) => r.raids.held) / Math.max(came, 0.01)) * 100)}%`,
      mean(all, (r) => r.coin).toFixed(0),
      mean(all, (r) => r.sales).toFixed(0),
      mean(all, (r) => r.regions).toFixed(1),
      time(all.map((r) => r.region)),
      mean(all, (r) => r.wrecks).toFixed(1),
    );
  }
  console.log("1st region: minutes from the start of the game. Upkeep: share of its time.");
  for (const r of reigns) {
    if (r.stuck) console.log(`stuck: ${r.seed}, ${r.islands ?? "all"} islands, ${r.stuck}`);
    if (r.refused.length > 0)
      console.log(
        `refused: ${r.seed}, ${r.islands ?? "all"} islands, ${r.refused.length} times, ${r.refused[0]}`,
      );
  }
}
