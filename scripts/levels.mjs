// How fast the player's level climbs next to the coin for the next ship, for three sorts of player.
//   pnpm levels [planets=6] [days=150] [players=trader,fighter,claimer] [from=0,60,150,...]
// Each hull says when it could first be paid for, and when its level came: the level should be there a
// little sooner. With `from`, another table of levels is tried in place of the one in `LEVELS`.
// Times are of play at normal speed, and a bot never dawdles, so a person takes longer.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/levels";
const HOURS = 4 / 60;
const STEP = 25;
const WORKERS = 3;
const load = () => import(new URL(`../${outDir}/climb.js`, import.meta.url).href);

if (isMainThread) {
  const [planets = "6", last = "150", who = "trader,fighter,claimer", from, file] =
    process.argv.slice(2);
  await build({ logLevel: "error", build: { ssr: "src/bot/climb.ts", outDir, emptyOutDir: true } });
  const started = performance.now();
  const days = [2, 5, 10];
  for (let day = STEP; day < Number(last); day += STEP) days.push(day);
  days.push(Number(last));
  const table = from ? from.split(",").map(Number) : undefined;
  const jobs = Array.from({ length: Number(planets) }, (_, i) =>
    who.split(",").map((player) => ({ seed: `climb-${i}`, player })),
  )
    .flat()
    .values();
  const done = [];
  await Promise.all(Array.from({ length: WORKERS }, () => work({ days, table }, jobs, done)));
  if (file) writeFileSync(file, JSON.stringify(done));
  const { HULLS } = await load();
  for (const player of who.split(","))
    report(
      player,
      done.filter((c) => c.player === player),
      days,
      HULLS,
    );
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { climb } = await load();
  const { days, table } = workerData;
  parentPort.on("message", (job) => {
    if (job === null) return parentPort.close();
    parentPort.postMessage(climb(job.seed, job.player, days, table));
  });
}

/** One thread, which takes the next game whenever it is done with one. */
function work(data, jobs, done) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
    const more = () => {
      const { value, done: over } = jobs.next();
      worker.postMessage(over ? null : value);
    };
    worker.on("message", (climbed) => {
      done.push(climbed);
      more();
    });
    worker.on("error", reject);
    worker.on("exit", resolve);
    more();
  });
}

function row(name, ...cells) {
  console.log(String(name).padEnd(11) + cells.map((c) => String(c).padStart(16)).join(""));
}

/** The one in the middle, where never is later than any. */
function median(values) {
  const sorted = values.map((v) => v ?? Infinity).sort((a, b) => a - b);
  const half = (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2;
  return Number.isFinite(half) ? half : null;
}

/** The hours in the middle, with how many got there if not all of them did. */
function hours(whens) {
  const there = whens.filter(Boolean).length;
  const day = median(whens.map((w) => w?.day));
  const time = day === null ? "never" : `${(day * HOURS).toFixed(1)} h`;
  return there === whens.length ? time : `${time} (${there}/${whens.length})`;
}

/** Minutes from the level to the money, on the planet in the middle. Less than nothing: the money waited. */
function ahead(level, money) {
  const gaps = level.flatMap((l, i) =>
    money[i] ? [l ? (money[i].day - l.day) * 60 * HOURS : -Infinity] : [],
  );
  if (gaps.length === 0) return "-";
  const sorted = gaps.toSorted((a, b) => a - b);
  const say = (n) => (n === -Infinity ? "never" : n.toFixed(0));
  return `${say(sorted[0])} / ${say(sorted[sorted.length >> 1])}`;
}

function report(player, all, days, hulls) {
  console.log(`\n${player}, ${all.length} planets, the median of each:`);
  row("played", ...days.map((d) => `${(d * HOURS).toFixed(1)} h`));
  row("xp", ...days.map((_, i) => median(all.map((c) => c.xp[i])).toFixed(0)));
  console.log("Level reached:");
  const levels = all[0].levels.map((_, i) => i);
  row("level", ...levels.map((i) => i + 2));
  row("after", ...levels.map((i) => hours(all.map((c) => c.levels[i]))));
  row(
    "hull",
    "level",
    "level at",
    "money at",
    "xp then",
    "with a yard",
    "minutes ahead",
    "had one at",
  );
  for (const [id, { name, level }] of Object.entries(hulls)) {
    if (level < 2) continue;
    const reached = all.map((c) => c.levels[level - 2]);
    const money = all.map((c) => c.money[id]);
    const xp = median(money.map((m) => m?.xp));
    row(
      name,
      level,
      hours(reached),
      hours(money),
      xp?.toFixed(0) ?? "-",
      hours(all.map((c) => c.yard[id])),
      ahead(reached, money),
      hours(all.map((c) => c.had[id])),
    );
  }
  const refused = all.flatMap((c) => c.refused);
  if (refused.length > 0) console.log(`refused ${refused.length} times: ${[...new Set(refused)]}`);
}
