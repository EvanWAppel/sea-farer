// Pictures of planets, for choosing one (T-1005): everything on the chart, by day, under a clear sky.
//   node scripts/planet-shots.mjs "Brim Major,Tilt Proper" [first=1]
// Writes shots/planet-<n>-world.png, shots/planet-<n>-home.png with home's cluster as the local view has it
// from farthest out, and shots/planet-<n>-depths.png with the edge of each shelf and of the ocean ruled on.
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const names = (process.argv[2] ?? "").split(",").filter((n) => n !== "");
if (names.length === 0) throw new Error("say which planets, by name, with commas between");
const first = Number(process.argv[3] ?? 1);
mkdirSync("shots", { recursive: true });
const server = await createServer({
  logLevel: "error",
  server: { port: 0, host: "localhost", hmr: false },
  // The page only loads our own modules, so there is nothing to look for.
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1000, height: 1000 },
  deviceScaleFactor: 2,
});
page.on("pageerror", (e) => {
  throw e;
});
// A page of our own, or the game itself would be running on it as well.
await page.route("**/planets", (route) =>
  route.fulfill({
    contentType: "text/html",
    body: "<body style='margin:0'><canvas width=2000 height=2000 style='width:1000px'></canvas>",
  }),
);
await page.goto(`${server.resolvedUrls.local[0]}planets`);

/** Draw one, at one of the three. */
const draw = (name, what) =>
  page.evaluate(
    async ([name, what]) => {
      const [{ newGame }, { prepareChart, drawChart }, { watersOf }, { DISC }, { VIEW }] =
        await Promise.all([
          import("/src/sim/game.ts"),
          import("/src/render/chart.ts"),
          import("/src/sim/depths.ts"),
          import("/src/content/tuning.ts"),
          import("/src/content/view.ts"),
        ]);
      const game = newGame(name);
      const { world, ship, home } = game;
      for (const i of world.islands) i.seen = true;
      for (const s of world.sites) s.known = true;
      for (const h of world.hazards) h.known = true;
      game.sky.systems = [];
      const size = 1000;
      const land = world.islands.find((i) => i.id === home);
      const whole = { x: 0, y: 0, zoom: size / (2 * DISC.radius * VIEW.margin) };
      const { x, y } = world.regions[land.region];
      const at = what === "home" ? { x, y, zoom: VIEW.zoom.regions * 1.01 } : whole;
      const ctx = document.querySelector("canvas").getContext("2d");
      const camera = { ...at, width: size, height: size };
      const scene = { camera, ship, wake: [], boats: [], game, dpr: 2 };
      drawChart(ctx, prepareChart(world), scene);
      if (what !== "depths") return;
      const { shelves, ocean } = watersOf(world);
      const k = 2 * at.zoom;
      ctx.setTransform(k, 0, 0, k, size, size);
      ctx.lineWidth = 2 / at.zoom;
      for (const line of [...shelves, ocean]) {
        ctx.strokeStyle = line === ocean ? "navy" : line.region === land.region ? "red" : "black";
        ctx.beginPath();
        line.coast.forEach((r, i) => {
          const angle = (i / line.coast.length) * Math.PI * 2;
          ctx.lineTo(line.x + Math.cos(angle) * r, line.y + Math.sin(angle) * r);
        });
        ctx.closePath();
        ctx.stroke();
      }
    },
    [name, what],
  );

for (const [i, name] of names.entries())
  for (const what of ["world", "home", "depths"]) {
    await draw(name, what);
    const path = `shots/planet-${first + i}-${what}.png`;
    await page.screenshot({ path });
    console.log(`${path}  ${name}`);
  }
await browser.close();
await server.close();
