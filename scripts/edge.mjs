// Balance report for the edge: what a trip to a rich site at the rim pays, against one near home,
// in a plain skiff, a plain cutter, and a cutter with a deeper keel.
//   node scripts/edge.mjs [planets=3]
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { build } from "vite";

const outDir = "node_modules/.cache/edge";
const OUTFITS = {
  skiff: { kind: "skiff", hands: 5, gear: [] },
  cutter: { kind: "cutter", hands: 10, gear: [] },
  "cutter, keel": { kind: "cutter", hands: 10, gear: ["keel"] },
};

if (isMainThread) {
  const [planets = "3"] = process.argv.slice(2);
  await build({ logLevel: "error", build: { ssr: "src/bot/edge.ts", outDir, emptyOutDir: true } });
  const seeds = Array.from({ length: Number(planets) }, (_, i) => `edge-${i}`);
  const all = (
    await Promise.all(
      [0, 1, 2].map(
        (w) =>
          new Promise((resolve, reject) => {
            const share = seeds.filter((_, i) => i % 3 === w);
            const worker = new Worker(fileURLToPath(import.meta.url), { workerData: share });
            worker.on("message", resolve);
            worker.on("error", reject);
          }),
      ),
    )
  ).flat();
  const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
  for (const name of Object.keys(OUTFITS))
    for (const where of ["easy", "hard"]) {
      const trips = all.filter((t) => t.name === name && t.where === where);
      const minutes = mean(trips.map((t) => t.minutes));
      const coin = mean(trips.map((t) => t.coin));
      const lost = trips.filter((t) => t.lost).length;
      console.log(
        `${name}, ${where}: ${trips.length} trips, ${coin.toFixed(0)} coin in ${minutes.toFixed(1)} minutes, ` +
          `${(coin / minutes).toFixed(1)} a minute; hull -${mean(trips.map((t) => t.hull)).toFixed(0)}, ` +
          `sails -${mean(trips.map((t) => t.rig)).toFixed(0)}, ${lost} never came back`,
      );
    }
} else {
  const { trip, sitesToTry } = await import(new URL(`../${outDir}/edge.js`, import.meta.url).href);
  const trips = [];
  for (const seed of workerData) {
    const sites = sitesToTry(seed);
    for (const where of ["easy", "hard"]) {
      const some = sites[where].filter((_, i) => i % Math.ceil(sites[where].length / 4) === 0);
      for (const [name, outfit] of Object.entries(OUTFITS))
        for (const site of some) trips.push({ name, where, ...trip(seed, outfit, site.id) });
    }
  }
  parentPort.postMessage(trips);
}
