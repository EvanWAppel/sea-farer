// node scripts/views.mjs [weather | speed]
import "../test/helpers/resolve-ts.mjs";

const { embark, step } = await import("../src/sim/game.ts");
const { watersOf } = await import("../src/sim/depths.ts");
const { passSky, weatherAt } = await import("../src/sim/sky.ts");
const { ticksIn } = await import("../src/sim/state.ts");
const { TICKS_PER_SECOND } = await import("../src/content/tuning.ts");
const halfway = ({ start, end }) => ({ x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 });

function survey() {
  const days = 90;
  const totals = new Map();
  for (const seed of ["trade", "rain", "squall", "glass", "mist", "wake"]) {
    const game = embark(seed);
    const posts = game.world.regions.map((r) => [r.difficulty === 0 ? "home" : r.ring, r]);
    for (const c of watersOf(game.world).crossings) posts.push(["crossing", halfway(c)]);
    for (game.tick = 1; game.tick <= ticksIn(days); game.tick++) {
      passSky(game);
      if (game.tick % (TICKS_PER_SECOND * 2)) continue;
      for (const [key, at] of posts) {
        const { force, cloud } = weatherAt(game, at);
        const sum = totals.get(key) ?? { samples: 0, storm: 0, cloud: 0 };
        sum.samples++;
        if (force > 0.2) sum.storm++;
        if (cloud > 0.2) sum.cloud++;
        totals.set(key, sum);
      }
    }
  }
  for (const [key, { samples, storm, cloud }] of totals)
    console.log(
      key,
      samples,
      "storm %",
      ((100 * storm) / samples).toFixed(2),
      "cloud %",
      ((100 * cloud) / samples).toFixed(2),
    );
}

const noop = () => {};
function canvas() {
  return new Proxy(
    {
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      getTransform: () => ({ a: 1, b: 0 }),
      measureText: (text) => ({ width: text.length * 7 }),
    },
    { get: (target, name) => target[name] ?? noop },
  );
}
async function speed() {
  // Node strips types but can't lower parameter properties.
  const { transformWithOxc } = await import("vite");
  const { readFileSync } = await import("node:fs");
  const { registerHooks } = await import("node:module");
  const themes = new URL("../src/render/themes.ts", import.meta.url);
  const { code } = await transformWithOxc(readFileSync(themes, "utf8"), themes.pathname);
  registerHooks({
    load(url, context, next) {
      return url === themes.href
        ? { shortCircuit: true, format: "module", source: code }
        : next(url, context);
    },
  });
  globalThis.Path2D = canvas;
  globalThis.OffscreenCanvas = class {
    constructor(width, height) {
      Object.assign(this, { width, height });
    }
    getContext() {
      return canvas();
    }
  };
  const { prepareChart, drawChart } = await import("../src/render/chart.ts");
  const { viewFor } = await import("../src/render/camera.ts");
  const { addWeather } = await import("../test/helpers/weather.ts");
  const game = embark("views");
  const crossing = watersOf(game.world).crossings.find((c) => c.roughness === 6);
  const far = game.world.regions.find((r) => r.difficulty === 6 && r.ring === "rim");
  const runs = [];
  for (const [place, at] of [
    ["home", game.ship],
    ["crossing", halfway(crossing)],
    ["far rim", { x: far.x, y: far.y + 3000 }],
  ]) {
    const initial = structuredClone(game);
    Object.assign(initial.ship, { x: at.x, y: at.y, anchored: true });
    const count = 900;
    runs.push([
      `step ${place}`,
      () => {
        const g = structuredClone(initial);
        const start = performance.now();
        for (let i = 0; i < count; i++) step(g, []);
        const elapsed = performance.now() - start;
        if (g.tick !== initial.tick + count) throw Error(`paused at ${place} ${g.tick}`);
        return (elapsed * 1000) / count;
      },
    ]);
  }
  for (const open of [1, 0]) {
    const g = structuredClone(game);
    for (const i of g.world.islands) i.seen = true;
    if (!open) {
      Object.assign(g.ship, { x: far.x, y: far.y + 3000 });
      g.sky.systems = g.sky.systems.filter(
        (s) => Math.hypot(s.x - g.ship.x, s.y - g.ship.y) > 4000,
      );
      addWeather(g, { strength: 3, reach: 1450 });
    }
    const ctx = canvas(),
      art = prepareChart(g.world);
    const scene = {
      camera: viewFor(g.ship, 0.62, open, 1280, 800),
      game: g,
      ship: g.ship,
      boats: g.boats,
      wake: [],
      dpr: 1,
    };
    runs.push([
      open ? "draw world" : "draw local storm",
      () => {
        const count = 180;
        let elapsed = 0;
        for (let i = 0; i < count; i++) {
          g.tick++;
          passSky(g);
          const start = performance.now();
          drawChart(ctx, art, scene);
          elapsed += performance.now() - start;
        }
        return (elapsed * 1000) / count;
      },
    ]);
  }
  const times = runs.map(() => []);
  for (let round = 0; round < 25; round++)
    runs.forEach(([, run], i) => {
      const us = run();
      if (round >= 6) times[i].push(us);
    });
  runs.forEach(([key], i) => {
    console.log(key, "median µs", times[i].sort((a, b) => a - b)[9].toFixed(2));
  });
}
if (process.argv[2] !== "speed") survey();
if (process.argv[2] !== "weather") await speed();
