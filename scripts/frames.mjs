// Frame time (T-607): a tick of a full sea, and the drawing of it, in headless Chromium at 1280x720.
//   node scripts/frames.mjs [frames=400]
// Every island is on the chart, with 9 boats, 12 fleets, 8 holdings, 8 captains and all four powers.
// Reading a pixel back makes the browser finish each drawing before the clock stops. Each frame is drawn
// without the captains as well. On a busy computer, go by the quickest tenth.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const frames = Number(process.argv[2] ?? 400);
const server = await createServer({
  logLevel: "error",
  server: { port: 0, host: "localhost", hmr: false },
  // The page only loads our own modules, so there is nothing to look for.
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => {
  throw e;
});
// A page of our own, or the game itself would be running on it as well.
await page.route("**/frames", (route) =>
  route.fulfill({ contentType: "text/html", body: "<canvas width=1280 height=720></canvas>" }),
);
await page.goto(`${url}frames`);
const results = await page.evaluate(async (frames) => {
  const [{ settled }, { step }, { boatsInSight }, { prepareChart, drawChart }, { viewFor }] =
    await Promise.all([
      import("/src/bot/powers.ts"),
      import("/src/sim/game.ts"),
      import("/src/sim/boats.ts"),
      import("/src/render/chart.ts"),
      import("/src/render/camera.ts"),
    ]);
  const { hold, emptyIslands } = await import("/test/helpers/holdings.ts");
  const { afloat } = await import("/test/helpers/powers.ts");
  const { commission } = await import("/test/helpers/routes.ts");
  const { regionAt } = await import("/src/sim/world.ts");
  const { clearWaterNear } = await import("/src/sim/field.ts");

  const game = settled("frames", 60);
  const { world, ship, powers } = game;
  for (const i of world.islands) i.seen = true;
  const far = (i) => Math.hypot(i.x, i.y);
  // The rim, where there are the most boats and the sea goes over the edge.
  const rim = world.islands
    .filter((i) => far(i) > 10_500 && far(i) < 12_800)
    .sort((a, b) => a.id - b.id);
  Object.assign(ship, clearWaterNear(world, rim[0], 40, rim[0].reach + 700, 0));
  Object.assign(ship, { anchored: true, speed: 0, sail: 0 });
  game.region = regionAt(world, ship).id;
  const free = emptyIslands(game).filter((i) => !game.domains.some((d) => d.island === i.id));
  for (const { id } of free.slice(0, 8)) hold(game, id);
  const near = [...world.islands].sort(
    (a, b) => Math.hypot(a.x - ship.x, a.y - ship.y) - Math.hypot(b.x - ship.x, b.y - ship.y),
  );
  game.fleets = [];
  const lands = game.tick + 7200 * 3;
  const errands = ["patrol", "trade"];
  for (let i = 0; i < 12; i++) {
    const [from, to] = [near[i % 6].id, near[6 + i].id];
    afloat(game, { by: powers[i % 4].id, why: errands[i % 2], from, to, left: game.tick, lands });
  }
  // Each on a supply run of their own, and half of them on the way.
  for (const [i, { island }] of game.holdings.entries()) {
    const order = { kind: "supply", from: game.home, to: island };
    const leg = { from: game.home, left: game.tick, lands };
    commission(game, island, { name: `Captain ${i}`, order, leg: i % 2 ? leg : null });
  }
  const wake = Array.from({ length: 70 }, (_, i) => ({ x: ship.x - 640 + i * 9, y: ship.y }));

  const tick = () => {
    const from = performance.now();
    // Nobody stops the player to talk, which would stop the clock too.
    Object.assign(game, { quiet: game.tick + 600, meeting: null });
    ship.hold.provisions = 40;
    step(game, []);
    return performance.now() - from;
  };
  for (let i = 0; i < 90; i++) tick();

  const canvas = document.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const art = prepareChart(world);
  const at = (all, q) =>
    Number(
      [...all]
        .sort((a, b) => a - b)
        [Math.min(all.length - 1, Math.floor(all.length * q))].toFixed(2),
    );
  // The last number is how fast the view goes by, in units a second: a quick ship at four times the speed.
  const views = {
    usual: [0.62, 0, 0],
    sailing: [0.62, 0, 480],
    "zoomed out": [0.2, 0, 0],
    "whole chart": [0.62, 1, 0],
  };
  return Object.entries(views).map(([name, [zoom, open, speed]]) => {
    const [ticks, draws, both, bare] = [[], [], [], []];
    for (let i = 0; i < frames; i++) {
      const t = tick();
      const camera = viewFor(ship, zoom, open, 1280, 720);
      // Back and forth, or it would be over the edge.
      camera.x += Math.abs((((i * speed) / 60) % 3000) - 1500);
      const draw = (game) => {
        const from = performance.now();
        drawChart(ctx, art, { camera, ship, wake, boats: boatsInSight(game), game, dpr: 1 });
        ctx.getImageData(0, 0, 1, 1);
        return performance.now() - from;
      };
      // Turn about, as whichever is second has an easier time of it.
      const nobody = { ...game, captains: [] };
      const [a, b] = i % 2 ? [draw(game), draw(nobody)] : [draw(nobody), draw(game)];
      const [d, without] = i % 2 ? [a, b] : [b, a];
      bare.push(without);
      ticks.push(t);
      draws.push(d);
      both.push(t + d);
    }
    const spread = (all) => `${at(all, 0.5)} / ${at(all, 0.99)}`;
    const late = draws.filter((d) => d > 16.7).length;
    const about = `${game.boats.length} boats (${boatsInSight(game).length} in sight), ${game.fleets.length} fleets, ${game.holdings.length} holdings`;
    return `${name}: tick ${spread(ticks)}, drawing ${spread(draws)}, together ${spread(both)}, without captains ${spread(bare)}, quickest tenth ${at(draws, 0.1)} and ${at(bare, 0.1)}, ${late} over 16.7 (${about})`;
  });
}, frames);
console.log(`${frames} frames each, in milliseconds, median / 99th percentile`);
for (const line of results) console.log(line);
await browser.close();
await server.close();
