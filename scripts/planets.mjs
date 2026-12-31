// Looks for a planet for everybody to play on (T-1005): goes through many names, throws out the planets
// that break a limit, and says how good the rest are. The limits and likes are in src/bot/planets.ts.
//   pnpm planets [names=512] [show=20]
//   pnpm planets "Brim Major,Tilt Proper" [lucks=0]
//   pnpm planets frozen [lucks=0]
// The last is the planet everybody plays on, as it is kept in src/content (T-1007).
// With names it says everything about those, whatever they break, and with `lucks` it plays them that many
// times from each start, with other luck each time: twenty seconds or so of one core for each.
import { cpus } from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/planets";
const load = () => import(new URL(`../${outDir}/pace.js`, import.meta.url).href);
const STARTS = ["sail", "steam", "solar"];
/** Hours of play after which a bot that hasn't got there never will. */
const HOURS = { begin: 2.5, climb: 4 };

if (isMainThread) {
  const [what = "512", more = "20"] = process.argv.slice(2);
  await build({ logLevel: "error", build: { ssr: "src/bot/pace.ts", outDir, emptyOutDir: true } });
  const bot = await load();
  const started = performance.now();
  const isCount = /^\d+$/.test(what);
  const names = isCount ? bot.namesToTry(Number(what)) : what.split(",").map((n) => n.trim());
  const surveys = await share(names.map((name) => ({ does: "survey", with: [name] })));
  const all = surveys.map((survey) => ({
    survey,
    against: bot.againstLimits(survey),
    likes: bot.likesOf(survey),
    score: bot.scoreOf(survey),
  }));
  if (isCount) report(bot, all, Number(more));
  else all.forEach(describe);
  if (names.includes(bot.FROZEN)) {
    console.log("  room for a place in src/content/story-places.ts, by region:");
    for (const { region, islands } of bot.freeIslands())
      console.log(`    ${region}: ${islands.join(", ")}`);
    console.log(
      "  points at sea with room for one, by region, and whether a skiff gets to it from home:",
    );
    for (const { region, points } of bot.freePoints())
      for (const { x, y, skiff } of points)
        console.log(
          `    ${region}: { x: ${x}, y: ${y} }, ${skiff ? "a skiff can" : "a skiff can't"}`,
        );
  }
  const lucks = isCount ? 0 : Number(process.argv[3] ?? 0);
  if (lucks > 0) await playAll(names, lucks);
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const bot = await load();
  parentPort.on("message", (job) => {
    if (job === null) return parentPort.close();
    parentPort.postMessage(bot[job.does](...job.with));
  });
}

/** Have each of these done, by whichever thread is free. The answers come in the same order. */
async function share(jobs) {
  const queue = jobs.entries();
  const answers = [];
  const crews = Math.min(jobs.length, Math.max(1, Math.min(4, cpus().length - 2)));
  const crew = () =>
    new Promise((resolve, reject) => {
      const worker = new Worker(fileURLToPath(import.meta.url));
      let at = 0;
      const more = () => {
        const { value, done } = queue.next();
        if (!done) at = value[0];
        worker.postMessage(done ? null : value[1]);
      };
      worker.on("message", (answer) => {
        answers[at] = answer;
        more();
      });
      worker.on("error", reject);
      worker.on("exit", resolve);
      more();
    });
  await Promise.all(Array.from({ length: crews }, crew));
  return answers;
}

function report({ LIMIT_IDS, LIKE_IDS }, all, show) {
  const good = all.filter((p) => p.against.length === 0);
  console.log(`${all.length} planets, ${good.length} of them within every limit.`);
  console.log("How many are within each limit, and how many break that one and no other:");
  for (const id of LIMIT_IDS) {
    const within = all.filter((p) => !p.against.includes(id)).length;
    const alone = all.filter((p) => p.against.length === 1 && p.against[0] === id).length;
    console.log(`  ${id.padEnd(10)}${String(within).padStart(5)}${String(alone).padStart(6)}`);
  }
  const best = all.sort((a, b) => a.against.length - b.against.length || b.score - a.score);
  const some = best.slice(0, show);
  console.log(`\nThe best ${some.length}, with each thing to like about one from 0 to 1:`);
  const row = (name, cells, end) =>
    console.log(name.padEnd(28) + cells.map((c) => c.padStart(10)).join("") + end);
  row("", ["score", "home gap", "least gap", ...LIKE_IDS], "  breaks");
  for (const { survey, likes, score, against } of some) {
    const numbers = [score, survey.gaps.home, survey.gaps.least].map((n) => n.toFixed(0));
    const liked = LIKE_IDS.map((id) => likes[id].toFixed(2));
    row(survey.name, [...numbers, ...liked], `  ${against.join(", ")}`);
  }
}

function describe({ survey, against, likes, score }) {
  const { name, words, ...numbers } = survey;
  const broken = against.length > 0 ? `, breaks ${against.join(", ")}` : "";
  console.log(`\n${name}: ${score.toFixed(0)}${broken}`);
  const said = (value) =>
    JSON.stringify(value, (_, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v));
  for (const [what, value] of Object.entries({ ...numbers, likes }))
    console.log(`  ${what.padEnd(11)} ${said(value)}`);
  console.log(`  regions: ${words.regions.join(", ")}`);
  console.log(`  home's islands: ${words.islands.join(", ")}`);
}

/** What a bot makes of each planet: one that only gathers, and one that goes on to build an empire. */
async function playAll(names, lucks) {
  const each = (does, drives) =>
    names.flatMap((name) =>
      drives.flatMap((drive) =>
        Array.from({ length: lucks }, (_, i) => ({
          does,
          with: [name, drive, i + 1, HOURS[does]],
        })),
      ),
    );
  const jobs = [...each("begin", STARTS), ...each("climb", STARTS)];
  const paces = await share(jobs);
  console.log(`\nHours to each, with ${lucks} lots of luck: least / middle / most.`);
  const spread = (values) => {
    const sorted = values.map((v) => v ?? Number.POSITIVE_INFINITY).sort((a, b) => a - b);
    const three = [sorted[0], sorted[(sorted.length - 1) >> 1], sorted.at(-1)];
    return three.map((n) => (Number.isFinite(n) ? n.toFixed(2) : "never")).join(" / ");
  };
  const row = (...cells) => console.log(cells.map((c, i) => c.padEnd(i === 0 ? 28 : 22)).join(""));
  row("", "start", "muskets", "cutter", "island", "sloop", "boats lost");
  for (const name of names)
    for (const does of ["begin", "climb"])
      for (const drive of STARTS) {
        const some = paces.filter(
          (p, i) => p.name === name && p.drive === drive && jobs[i].does === does,
        );
        if (some.length === 0) continue;
        const times = ["muskets", "cutter", "island", "sloop"].map((what) =>
          does === "begin" && (what === "island" || what === "sloop")
            ? "-"
            : spread(some.map((p) => p[what])),
        );
        const lost = some.reduce((n, p) => n + p.losses, 0);
        row(name, does === "climb" ? `${drive}, empire` : drive, ...times, `${lost}`);
        for (const { luck, stuck } of some)
          if (stuck) console.log(`  stuck, luck ${luck}: ${stuck}`);
      }
}
