// What happens to somebody over a long game, and what it is worth to them: how often each event comes
// up, how long there is between them, and the coin they bring next to what trading does.
//   node scripts/events.mjs [planets=1] [days=100] [first=0]
// Each planet is played three times, by a bot that answers at random, one that expects the worst and
// one that hopes for the best. For the last quarter the hub is settled, one answer to a planet.
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/events";
const STYLES = ["random", "safe", "greedy"];
/** Minutes of play at normal speed in a day. */
const MINUTES = 4;

if (isMainThread) {
  const [planets, days, first] = [1, 100, 0].map((n, i) => Number(process.argv[2 + i] ?? n));
  await build({
    logLevel: "error",
    build: { ssr: "src/bot/happen.ts", outDir, emptyOutDir: true },
  });
  const started = performance.now();
  const { ALL } = await import(new URL(`../${outDir}/happen.js`, import.meta.url).href);
  const diaries = (
    await Promise.all(
      STYLES.map(
        (style) =>
          new Promise((resolve, reject) => {
            const data = { style, planets, days, first };
            const worker = new Worker(fileURLToPath(import.meta.url), { workerData: data });
            worker.on("message", resolve);
            worker.on("error", reject);
          }),
      ),
    )
  ).flat();
  report(ALL, diaries);
  console.log(`(${((performance.now() - started) / 1000).toFixed(0)} s)`);
} else {
  const { live } = await import(new URL(`../${outDir}/happen.js`, import.meta.url).href);
  const { style, planets, days, first } = workerData;
  const seeds = Array.from({ length: planets }, (_, i) => first + i);
  parentPort.postMessage(seeds.map((i) => live(`events-${i}`, style, days, i)));
}

function report(all, diaries) {
  const sum = (values) => values.reduce((a, b) => a + b, 0);
  const cards = diaries.flatMap((d) => d.entries);
  console.log("How often each came up, and what it was worth on average, by who was playing:");
  for (const { id, at } of all) {
    const by = STYLES.map((style) => {
      const mine = diaries
        .filter((d) => d.style === style)
        .flatMap((d) => d.entries.filter((e) => e.id === id));
      return mine.length === 0
        ? "      -"
        : `${mine.length} × ${(sum(mine.map((e) => e.worth)) / mine.length).toFixed(0).padStart(3)}`;
    });
    console.log(`  ${id.padEnd(13)}${by.map((b) => b.padStart(10)).join("")}   ${at}`);
  }
  const never = all.filter(({ id }) => !cards.some((e) => e.id === id)).map(({ id }) => id);
  console.log(`Never: ${never.join(", ") || "none"}`);

  const gaps = diaries.flatMap((d) =>
    d.entries.map((e, i) => (e.day - (d.entries[i - 1]?.day ?? 0)) * MINUTES),
  );
  gaps.sort((a, b) => a - b);
  const at = (share) => gaps[Math.floor((gaps.length - 1) * share)].toFixed(0);
  console.log(
    `Minutes between them: ${at(0)} at least, ${at(0.5)} in the middle, ${at(0.9)} for one in ten, ${at(1)} at most`,
  );
  const again = diaries.flatMap((d) =>
    d.entries.flatMap((e, i) => {
      const last = d.entries.findLastIndex((o, j) => j < i && o.id === e.id);
      return last < 0 ? [] : [i - last - 1];
    }),
  );
  console.log(
    `Told again: ${again.length} of ${cards.length}${again.length > 0 ? `, after at least ${Math.min(...again)} others` : ""}`,
  );

  for (const style of STYLES) {
    const mine = diaries.filter((d) => d.style === style);
    const days = sum(mine.map((d) => d.days));
    const worth = mine.flatMap((d) => d.entries.map((e) => e.worth));
    const given = sum(worth.filter((w) => w > 0)) / days;
    const lost = sum(worth.filter((w) => w < 0)) / days;
    const sales = sum(mine.map((d) => d.sales)) / days;
    const trade = sum(mine.map((d) => d.trade)) / days;
    console.log(
      `${style.padEnd(7)} ${worth.length} cards in ${days} days. A day: ${given.toFixed(1)} given, ${lost.toFixed(1)} lost, ` +
        `${(given + lost).toFixed(1)} in all; sales make ${sales.toFixed(1)}, or ${trade.toFixed(1)} after buying, so ${(((given + lost) / trade) * 100).toFixed(0)}% of it. ` +
        `${(sum(mine.map((d) => d.islands)) / mine.length).toFixed(0)} islands at the end`,
    );
  }
}
