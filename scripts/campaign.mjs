// Whether the planet can be won: a bot that goes on taking regions, one after another.
//   pnpm campaign [planets=4] [days=300] [given=0] [first=0] [on=campaign]
// With `on` as `frozen` it is always the planet everybody plays on, with other luck each time.
// With `given` it starts with that many regions, each with an office, which asks only whether it can
// hold them, and at the end everybody goes away to see how long they last.
// Days are counted from the start of the game. A hundred of them take a minute or more, so a long
// campaign on several planets is something to leave running. Each planet is printed when it is done.
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/campaign";
/** Hours of play at normal speed in a day. */
const HOURS = 4 / 60;
const MARKS = [25, 50, 100, 150, 200, 250, 300];
/** Regions it is worth knowing the day of. The last of them opens the hub. */
const STEPS = [1, 3, 6, 9, 12];
/** Planets played at once. */
const WORKERS = 3;

const time = (won) =>
  won == null ? "never" : `day ${won.toFixed(0)}, ${(won * HOURS).toFixed(0)} h`;
/** The day in the middle, where never is later than any. */
const median = (days) => {
  const sorted = days.map((d) => d ?? Infinity).sort((a, b) => a - b);
  const half = (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
  return Number.isFinite(half) ? half : null;
};
const sum = (lost) => Object.values(lost).reduce((a, b) => a + b, 0);

if (isMainThread) {
  const [planets = "4", days = "300", given = "0", first = "0", on = "campaign"] =
    process.argv.slice(2);
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/campaign.ts", outDir, emptyOutDir: true },
  });
  const started = performance.now();
  const marks = [...new Set([...MARKS.filter((d) => d < Number(days)), Number(days)])];
  const seeds = Array.from({ length: Number(planets) }, (_, i) => `${on}-${Number(first) + i}`);
  const next = seeds.values();
  const done = [];
  await Promise.all(
    Array.from({ length: Math.min(WORKERS, seeds.length) }, () =>
      work({ marks, given: Number(given) }, next, done),
    ),
  );
  report(marks, done);
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { campaign } = await import(new URL(`../${outDir}/campaign.js`, import.meta.url).href);
  parentPort.on("message", (seed) => {
    if (seed === null) return parentPort.close();
    parentPort.postMessage(campaign(seed, workerData.marks, workerData.given));
  });
}

/** One thread, which takes the next planet whenever it is done with one. */
function work(data, next, done) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
    const more = () => {
      const { value, done: over } = next.next();
      worker.postMessage(over ? null : value);
    };
    worker.on("message", (planet) => {
      done.push(planet);
      describe(planet);
      more();
    });
    worker.on("error", reject);
    worker.on("exit", resolve);
    more();
  });
}

function row(name, ...cells) {
  console.log(String(name).padEnd(10) + cells.map((c) => String(c).padStart(9)).join(""));
}

function describe({ seed, marks, progress, alone }) {
  const { regions, answered } = progress;
  console.log(`\n${seed}: twelve regions ${time(regions[12])}, the end ${time(answered)}`);
  row(
    "day",
    "regions",
    "offices",
    "islands",
    "captains",
    "hull",
    "coin",
    "gain/day",
    "sales/day",
    "wars",
    "tribute",
    "wrecks",
    "lost",
  );
  for (const m of marks) {
    const numbers = [m.coin, m.gain, m.sales].map((n) => n.toFixed(0));
    row(
      m.day,
      m.regions,
      m.offices,
      m.islands,
      m.captains,
      m.hull,
      ...numbers,
      m.wars,
      m.tribute,
      m.wrecks,
      sum(m.lost),
    );
    const purse = Object.entries(m.purse).filter(([, c]) => Math.abs(c) >= 0.5);
    console.log(`  a day: ${purse.map(([w, c]) => `${w} ${c}`).join(", ")}`);
    if (m.stuck) console.log(`  stuck at ${m.stuck}`);
    if (m.refused) console.log(`  refused ${m.refused} times`);
  }
  if (alone) {
    const [half] = alone.gone.slice(Math.floor(alone.had / 2));
    const days = (n) => (n === undefined ? "never" : `day ${n.toFixed(0)}`);
    console.log(
      `  left alone with ${alone.had}: first lost ${days(alone.gone[0])}, half ${days(half)}, ${alone.gone.length} in 60 days, ${alone.regions} regions left`,
    );
  }
  const last = marks.at(-1).time;
  const shares = Object.entries(last).sort((a, b) => b[1] - a[1]);
  console.log(`  time: ${shares.map(([w, s]) => `${w} ${(s * 100).toFixed(0)}%`).join(", ")}`);
}

function report(days, all) {
  const mean = (of) => all.reduce((s, c) => s + of(c), 0) / all.length;
  console.log(`\n${all.length} planets, on average:`);
  row(
    "day",
    "regions",
    "offices",
    "islands",
    "gain/day",
    "wars",
    "wrecks",
    "hunger",
    "neglect",
    "bare",
    "raids",
    "taken",
  );
  for (const [i, day] of days.entries()) {
    const at = (of) => mean((c) => of(c.marks[i]) ?? 0).toFixed(1);
    const lost = ["hunger", "neglect", "bare", "raids", "taken"].map((w) => at((m) => m.lost[w]));
    row(
      day,
      at((m) => m.regions),
      at((m) => m.offices),
      at((m) => m.islands),
      at((m) => m.gain),
      at((m) => m.wars),
      at((m) => m.wrecks),
      ...lost,
    );
  }
  console.log("Lost: islands since the day above, by what did for them.");
  console.log(
    "First day with so many regions, and of the end: how many got there, and the median.",
  );
  const line = (what, day) => {
    const reached = all.map((c) => day(c.progress));
    row(
      what,
      `${reached.filter((d) => d != null).length} of ${all.length}`,
      `  ${time(median(reached))}`,
    );
  };
  for (const n of STEPS) line(n, (p) => p.regions[n]);
  line("the end", (p) => p.answered);
}
