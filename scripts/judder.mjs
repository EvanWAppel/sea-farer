// How evenly the chart goes by (T-S03), measured from pictures of the page in headless Chromium.
//   node scripts/judder.mjs [frames=30]
// The ship sails at a steady speed at 60 frames a second. In each frame an island, its name and the ship
// are found again by matching a picture of the page with the one before. The first two should move by the
// same part of a pixel every frame, and the ship not at all. Then the same once she has stopped.
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const frames = Number(process.argv[2] ?? 30);
const [WIDTH, HEIGHT, ZOOM] = [900, 600, 0.62];
const server = await createServer({
  logLevel: "error",
  server: { port: 0, host: "localhost", hmr: false },
  optimizeDeps: { noDiscovery: true, entries: [] },
});
await server.listen();
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

async function measure(dpr) {
  const page = await browser.newPage({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: dpr,
  });
  page.on("pageerror", (e) => {
    throw e;
  });
  const body = `<body style="margin:0"><canvas style="display:block;will-change:transform;width:100vw;height:100vh"></canvas>`;
  await page.route("**/judder", (route) => route.fulfill({ contentType: "text/html", body }));
  await page.goto(`${url}judder`);
  await page.evaluate(
    async ([WIDTH, HEIGHT, ZOOM, dpr]) => {
      const { newGame } = await import("/src/sim/game.ts");
      const { prepareChart, drawChart } = await import("/src/render/chart.ts");
      const { toScreen } = await import("/src/render/camera.ts");
      const { clearWaterNear } = await import("/src/sim/field.ts");
      const { coastRadius } = await import("/src/sim/world.ts");
      const game = newGame("judder");
      const { world, ship } = game;
      for (const i of world.islands) i.seen = true;
      const named = (i) => i.id !== game.home && !world.landmarks.some((l) => l.island === i.id);
      const island = world.islands.find((i) => named(i) && i.reach < 200);
      Object.assign(ship, clearWaterNear(world, island, 40, island.reach + 60, 0));
      Object.assign(ship, { anchored: true, speed: 0, sail: 0, heading: 0.4 });
      const canvas = document.querySelector("canvas");
      Object.assign(canvas, { width: WIDTH * dpr, height: HEIGHT * dpr });
      const ctx = canvas.getContext("2d");
      const art = prepareChart(world);
      const from = { x: ship.x, y: ship.y };
      const spots = () => {
        const s = toScreen({ ...from, zoom: ZOOM, width: WIDTH, height: HEIGHT }, island);
        const under = s.y + coastRadius(island, Math.PI / 2) * ZOOM + 18;
        const wide = 2 * Math.round(island.reach * ZOOM);
        return {
          island: [s.x, s.y - wide / 4, wide, wide / 2],
          name: [s.x, under, 120, 34],
          ship: [WIDTH / 2, HEIGHT / 2, 50, 50],
        };
      };
      window.sail = (dx, dy) => {
        const here = { ...ship, x: from.x + dx, y: from.y + dy };
        const camera = { x: here.x, y: here.y, zoom: ZOOM, width: WIDTH, height: HEIGHT };
        const off = drawChart(ctx, art, { camera, ship: here, wake: [], boats: [], game, dpr });
        // Nothing to move it by, before this was mended.
        if (off) canvas.style.transform = `translate(${off.x}px, ${off.y}px)`;
      };
      /** How light each pixel is around here, smoothed so that a shift of a pixel or two can be read off it. */
      const patch = (pen, [cx, cy, w, h]) => {
        const [wide, tall] = [w * dpr, h * dpr];
        const at = [Math.round(cx * dpr - wide / 2), Math.round(cy * dpr - tall / 2)];
        const { data } = pen.getImageData(...at, wide, tall);
        let v = Float64Array.from({ length: wide * tall }, (_, i) => data[i * 4 + 1]);
        for (let pass = 0; pass < 4; pass++)
          for (const d of [1, wide])
            v = v.map((c, i) => (2 * c + (v[i + d] ?? c) + (v[i - d] ?? c)) / 4);
        return { v, w: wide, h: tall };
      };
      window.look = async (png) => {
        const image = await createImageBitmap(await (await fetch(png)).blob());
        const pen = new OffscreenCanvas(image.width, image.height).getContext("2d");
        pen.drawImage(image, 0, 0);
        return Object.fromEntries(Object.entries(spots()).map(([k, at]) => [k, patch(pen, at)]));
      };
      /** How far the one has to be moved to match the other: least squares, from the slope of both. */
      window.shift = (a, b) => {
        let [xx, xy, yy, xt, yt] = [0, 0, 0, 0, 0];
        for (let j = 6; j < a.h - 6; j++)
          for (let i = 6; i < a.w - 6; i++) {
            const at = j * a.w + i;
            const slope = (d) => (a.v[at + d] - a.v[at - d] + b.v[at + d] - b.v[at - d]) / 4;
            const [gx, gy, t] = [slope(1), slope(a.w), a.v[at] - b.v[at]];
            xx += gx * gx;
            xy += gx * gy;
            yy += gy * gy;
            xt += gx * t;
            yt += gy * t;
          }
        const det = xx * yy - xy * xy;
        return { x: (xt * yy - yt * xy) / det, y: (yt * xx - xt * xy) / det };
      };
    },
    [WIDTH, HEIGHT, ZOOM, dpr],
  );
  const see = async (dx, dy) => {
    await page.evaluate(([dx, dy]) => window.sail(dx, dy), [dx, dy]);
    const png = `data:image/png;base64,${(await page.screenshot()).toString("base64")}`;
    return page.evaluate(async (png) => {
      const now = await window.look(png);
      const was = window.was ?? now;
      window.was = now;
      return Object.fromEntries(Object.keys(now).map((k) => [k, window.shift(was[k], now[k])]));
    }, png);
  };
  const spread = (all) => {
    const mean = all.reduce((s, v) => s + v, 0) / all.length;
    return Math.sqrt(all.reduce((s, v) => s + (v - mean) ** 2, 0) / all.length).toFixed(3);
  };
  for (const speed of [8, 20, 45]) {
    const at = (i) => [((i * speed) / 60) * 0.8, ((i * speed) / 60) * 0.6];
    const steps = [];
    for (let i = 0; i < frames; i++) steps.push(await see(...at(i)));
    const stop = await see(...at(frames - 1));
    const a = ((speed / 60) * 0.8 * ZOOM * dpr).toFixed(2);
    console.log(`${dpr}x, ${speed} units a second, which is ${a} pixels a frame across`);
    for (const what of ["island", "name", "ship"]) {
      const some = steps.slice(3).map((s) => s[what]);
      const [xs, ys] = [some.map((s) => s.x), some.map((s) => s.y)];
      const first = xs.slice(0, 10).map((v) => v.toFixed(2));
      console.log(
        `  ${what}: uneven by ${spread(xs)} across and ${spread(ys)} down, ` +
          `${stop[what].x.toFixed(2)} and ${stop[what].y.toFixed(2)} on stopping; across ${first.join(" ")}`,
      );
    }
  }
  await page.close();
}
await Promise.all([measure(1), measure(2)]);

// The clock and the drawing between ticks, by themselves: the real game under sail, and no pixels.
const page = await browser.newPage();
await page.route("**/clock", (route) => route.fulfill({ contentType: "text/html", body: "" }));
await page.goto(`${url}clock`);
const clocks = await page.evaluate(async () => {
  const { newGame } = await import("/src/sim/game.ts");
  const { clearWaterNear } = await import("/src/sim/field.ts");
  const { Session } = await import("/src/app/session.ts");
  return [0, 3].map((late) => {
    const game = newGame("judder");
    const [island] = game.world.islands;
    Object.assign(game.ship, clearWaterNear(game.world, island, 40, island.reach + 500, 0));
    Object.assign(game.ship, { anchored: false, speed: 20, sail: 2 });
    const session = new Session(game);
    const rates = [];
    let last = session.shipNow();
    for (let i = 0; i < 240; i++) {
      const ms = 1000 / 60 + (i % 2 ? late : -late);
      session.frame(ms);
      const now = session.shipNow();
      rates.push(Math.hypot(now.x - last.x, now.y - last.y) / (ms / 1000));
      last = now;
    }
    // Leave out the first ones, before there are two ticks to be between.
    const jumps = rates.slice(5).map((r, i) => Math.abs(r - rates[i + 4]));
    const [least, most] = [Math.min(...rates.slice(5)), Math.max(...rates.slice(5))];
    return `the clock alone, frames ${late} ms early and late: ${least.toFixed(1)} to ${most.toFixed(1)} units a second, changing by at most ${Math.max(...jumps).toFixed(3)} from one frame to the next`;
  });
});
for (const line of clocks) console.log(line);
await browser.close();
await server.close();
