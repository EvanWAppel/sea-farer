// node scripts/mend-water.mjs [fit|wear|rim]
import "../test/helpers/resolve-ts.mjs";

const { passage, runOut } = await import("../test/helpers/passage.ts");
const { embark } = await import("../src/sim/game.ts");
const { HULL_IDS } = await import("../src/content/hulls.ts");
const { watersOf } = await import("../src/sim/depths.ts");
const { EDGE_RISKS } = await import("../src/sim/pilot.ts");
const { seedRng, int, pick } = await import("../src/sim/rng.ts");
const game = embark("mend");
const { world } = game;
const { crossings } = watersOf(world);
const kinds = ["skiff", "cutter", "sloop", "brig"];
const doRun = (name) => !process.argv[2] || process.argv[2] === name;
if (doRun("fit")) {
  const rng = seedRng("mend-fit");
  for (const [a, b, tick] of [
    [152, 53, 284299],
    [146, 56, 282688],
  ]) {
    const { seconds, loss } = passage(game, "cutter", tick, [a, b]);
    console.log(a, b, tick, seconds, loss);
    if (seconds || loss) process.exitCode = 1;
  }
  for (const kind of kinds.slice(1)) {
    let seconds = 0,
      loss = 0,
      runs = 0;
    for (const c of crossings.filter((c) => c.roughness === kinds.indexOf(kind))) {
      const islands = (s) => world.islands.filter((i) => i.region === s.region);
      for (const reverse of [true, false]) {
        for (let i = 0; i < 90; i++) {
          const leg = [pick(rng, islands(c.from)).id, pick(rng, islands(c.to)).id];
          if (reverse) leg.reverse();
          const tick = int(rng, 0, 400000);
          const result = passage(game, kind, tick, leg);
          runs++;
          seconds = Math.max(seconds, result.seconds);
          loss = Math.max(loss, result.loss);
          if (result.seconds || result.loss) console.log(kind, leg, tick, result);
        }
      }
    }
    console.log(kind, runs, "max seconds, loss", seconds, loss);
    if (seconds > 5 || loss > 5) process.exitCode = 1;
  }
}
if (doRun("wear")) {
  const rng = seedRng("mend-wear");
  for (const kind of kinds)
    for (const short of [1, 2])
      for (const home of [false, true]) {
        const losses = [];
        let most = 0;
        for (const c of crossings.filter((c) => c.roughness === kinds.indexOf(kind) + short)) {
          const outward =
            world.regions[c.from.region].difficulty < world.regions[c.to.region].difficulty;
          const reverse = outward === home;
          for (let i = 0; i < 20; i++) {
            const tick = int(rng, 0, 400000);
            const { loss, total } = passage(game, kind, tick, c, reverse);
            most = Math.max(most, total);
            if (short === 1 && total >= 100)
              console.log("sank", kind, c.from.region, reverse, tick, loss, total);
            losses.push(loss);
          }
        }
        losses.sort((a, b) => a - b);
        const median = (losses[losses.length / 2 - 1] + losses[losses.length / 2]) / 2;
        console.log(
          kind,
          short,
          home ? "back" : "out",
          losses.length,
          "median, max",
          median.toFixed(2),
          losses.at(-1).toFixed(2),
          "max with leaks",
          most.toFixed(2),
        );
        if (median < 45 * short || median > 70 * short || (short === 1 && most >= 100))
          process.exitCode = 1;
      }
}
if (doRun("rim")) {
  const rng = seedRng("mend-rim");
  for (const kind of HULL_IDS) {
    let count = 0,
      fail = 0,
      nearest = Infinity,
      warning = Infinity;
    for (const heading of [-Math.PI / 2, 0, Math.PI / 2, Math.PI])
      for (let i = 0; i < 12; i++) {
        const tick = int(rng, 0, 400000);
        const out = runOut(game, kind, heading, tick, false);
        const back = runOut(game, kind, heading, tick, true);
        count++;
        if (
          out.nearest >= 0 ||
          !back.returned ||
          out.risks.join() !== EDGE_RISKS.filter((r) => out.risks.includes(r)).join()
        ) {
          console.log(kind, heading, tick, out, back);
          fail++;
        }
        nearest = Math.min(nearest, back.nearest);
        warning = Math.min(warning, back.warned);
      }
    console.log(
      kind,
      count,
      "failed",
      fail,
      "least warning, clearance",
      warning.toFixed(1),
      nearest.toFixed(1),
    );
    if (fail) process.exitCode = 1;
  }
}
