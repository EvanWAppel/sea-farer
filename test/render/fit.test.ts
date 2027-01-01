import { afterEach, expect, it, vi } from "vitest";
import { chartClick } from "../../src/app/course";
import { HAZARDS } from "../../src/content/rim";
import { DISC } from "../../src/content/tuning";
import { LABEL, VIEW } from "../../src/content/view";
import { toScreen, viewFor } from "../../src/render/camera";
import { drawCourses } from "../../src/render/captains";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { type Box, islandLabel, islandNames, nameBoxes, twoLines } from "../../src/render/names";
import { watersOf } from "../../src/sim/depths";
import { embark, newGame } from "../../src/sim/game";
import { safeClaim } from "../../src/sim/raids";
import { blankSea } from "../../src/sim/sea-memory";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { addHazard } from "../helpers/edge";
import { clearTheSky, ordinaryWaters } from "../helpers/game";
import { hold, islandsIn } from "../helpers/upkeep";

const pen = { font: "", measureText: (s: string) => ({ width: 6.5 * s.length }) as TextMetrics };
const meets = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.wide + b.wide) / 2 && Math.abs(a.y - b.y) < (a.tall + b.tall) / 2;
afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
const game = embark("fit");
const { world, ship } = game;
for (const island of world.islands) island.seen = true;
for (const [width, height] of [
  [1280, 800],
  [1024, 700],
] as const)
  it.each([1, 2])(`keeps all the seas clear at ${width} by ${height}, text %i`, (text) => {
    setLook({ text });
    const camera = viewFor(ship, 0.62, 1, width, height);
    const at = toScreen(camera, ship);
    const marks: Box[] = [
      ...world.islands.map((i) => {
        const p = toScreen(camera, i);
        return { ...p, y: p.y - 5, wide: 30, tall: 32 };
      }),
      ...watersOf(world).legs.map(({ start, end }) => ({
        ...toScreen(camera, { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }),
        wide: 16,
        tall: 16,
      })),
      { ...at, wide: 28, tall: 28 },
    ];
    const boxes = nameBoxes(pen, world, camera);
    expect(boxes.length).toBe(36);
    for (const [i, b] of boxes.entries()) {
      const name = world.regions[i]?.name ?? "";
      expect(b.tall).toBeGreaterThanOrEqual(twoLines(name).length * 14);
      expect(
        Math.min(
          b.x - b.wide / 2,
          width - b.x - b.wide / 2,
          b.y - b.tall / 2,
          height - b.y - b.tall / 2,
        ),
        name,
      ).toBeGreaterThanOrEqual(0);
      expect(
        [...marks, ...boxes.slice(i + 1)].filter((m) => meets(b, m)),
        name,
      ).toEqual([]);
    }
  });
it.each([0.07, 0.1, 0.159])("names all the home islands at %f", (zoom) => {
  vi.stubGlobal("Path2D", FakePath);
  const { ctx, log } = fakeCanvas();
  const camera = viewFor(ship, zoom, 0, 1280, 800);
  drawChart(ctx, prepareChart(world), { game, ship, camera, dpr: 1, boats: [], wake: [] });
  const written = (s: string) => log.some((l) => l.startsWith(`fillText(${s},`));
  for (const island of world.islands.filter((i) => i.region === game.region))
    expect(written(island.name), island.name).toBe(true);
  for (const line of twoLines(world.regions[game.region]?.name ?? ""))
    expect(written(line)).toBe(false);
});

function sailingChart(g = clearTheSky(structuredClone(game)), allSeas = false) {
  vi.stubGlobal("Path2D", FakePath);
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      getContext = () => fakeCanvas().ctx;
    },
  );
  for (const island of g.world.islands) island.seen = allSeas || island.region === g.region;
  const home = g.world.islands.filter((i) => i.seen);
  const chart = prepareChart(g.world);
  const draw = (zoom: number, dx = 0) => {
    const at = { ...ship, x: ship.x + dx };
    const span = 2 * DISC.radius * zoom + 800;
    const camera = allSeas
      ? viewFor({ x: 0, y: 0 }, zoom, 0, span, span)
      : viewFor(at, zoom, 0, 1280, 800);
    const words = new Map<string, Box>();
    const ctx = new Proxy(fakeCanvas().ctx, {
      get: (to, key) => {
        if (key === "measureText") return pen.measureText;
        if (key === "fillText")
          return (word: string, x: number, y: number) =>
            words.set(word, { x, y, wide: pen.measureText(word).width, tall: LABEL.island });
        return Reflect.get(to, key);
      },
    });
    const off = drawChart(ctx, chart, { game: g, ship: at, camera, dpr: 1, boats: [], wake: [] });
    for (const b of words.values()) {
      b.x += off.x;
      b.y += off.y;
    }
    const labels = new Map<string, Box>();
    for (const island of home) {
      const b = words.get(island.name);
      if (b) labels.set(island.name, { ...b, y: b.y - b.tall / 3 });
    }
    return { labels, words, camera };
  };
  return { g, home, draw };
}

it("keeps every island name beside the same coast across the frozen planet", () => {
  const { g, draw } = sailingChart(undefined, true);
  // Seeing a Kopekiyan coast leaves its name censored until the first anchoring.
  const shores = g.world.islands.filter((i) => g.world.regions[i.region]?.name === "Kopekiya");
  const censored = draw(0.06).labels;
  expect(shores).toHaveLength(9);
  for (const i of shores) expect(censored.has(i.name)).toBe(false);
  const visits = blankSea();
  for (const i of shores) visits.facts[`visit${i.id}`] = true;
  g.seas.Kopekiya = visits;
  const harbours = new Set(world.ports.map((p) => p.island));
  const sides = new Map<number, string>();
  const failures: string[] = [];
  for (const zoom of [0.06, 0.08, 0.1, 0.13, 0.159]) {
    const { labels, camera } = draw(zoom);
    const taken = world.islands.map((i) => {
      const span = 2 * Math.max(LABEL.mark, i.reach * zoom);
      return { ...toScreen(camera, i), wide: span, tall: span };
    });
    for (const i of world.islands) {
      const text = labels.get(i.name);
      if (!text) throw Error(`Missing ${i.name} at ${zoom}`);
      const anchor = harbours.has(i.id) ? LABEL.anchor : 0;
      const box = {
        ...text,
        x: text.x - anchor / 2,
        wide: text.wide + anchor,
        tall: text.tall + LABEL.gap,
      };
      const at = toScreen(camera, i);
      const dx = box.x - at.x;
      const dy = box.y - at.y;
      const x = Math.max(0, Math.abs(dx) - box.wide / 2);
      const y = Math.max(0, Math.abs(dy) - box.tall / 2);
      const gap = Math.hypot(x, y) - Math.max(LABEL.mark, i.reach * zoom);
      const side = x > y ? (dx > 0 ? "right" : "left") : dy > 0 ? "below" : "above";
      const where = `${i.name} at ${zoom}`;
      const limit = zoom === 0.06 && i.name === "The Grateful Well" ? 34 : 12;
      if (gap > limit) failures.push(`${where} gap ${gap.toFixed(1)}`);
      if (taken.some((b) => meets(b, box))) failures.push(`${where} overlap`);
      if (sides.has(i.id) && sides.get(i.id) !== side) failures.push(`${where} changed side`);
      sides.set(i.id, side);
      taken.push(box);
    }
  }
  expect(failures).toEqual([]);
});

it.each([1, 2])("clears the space between zooms at text %i", (text) => {
  setLook({ text });
  const ruler = {
    font: "",
    measureText: (s: string) => ({ width: pen.measureText(s).width * text }) as TextMetrics,
  };
  const harbours = new Set(world.ports.map((p) => p.island));
  const layout = islandNames(ruler, world.islands, harbours);
  const issues = new Set<string>();
  for (let step = 55; step < 160; step++) {
    const zoom = step / 1000;
    const camera = viewFor(ship, zoom, 0, 1280, 800);
    const taken = world.islands.map((i) => {
      const span = 2 * Math.max(LABEL.mark, i.reach * zoom);
      return { ...toScreen(camera, i), wide: span, tall: span };
    });
    for (const name of layout) {
      const box = islandLabel(name, camera);
      const { island } = box;
      if (taken.some((b) => meets(b, box))) issues.add(`${island.name} overlap at ${zoom}`);
      if (box.distant && (island.region === game.region || (text === 1 && zoom >= 0.08)))
        issues.add(`${island.name} leader at ${zoom}`);
      taken.push(box);
    }
  }
  expect([...issues]).toEqual([]);
});

it.each([0.06, 0.1, 0.15])("holds island names still and clear under sail at %f", (zoom) => {
  const { g, home, draw } = sailingChart();
  let worst = 0;
  let previous = new Map<string, Box>();
  const collisions = new Set<string>();
  for (let step = 0; step <= 300; step++) {
    const { labels, camera, words } = draw(zoom, step * 20 - 3000);
    if (step === 150) expect(labels.size).toBe(home.length);
    const flagship = words.get(g.called);
    if (!flagship) throw Error("missing flagship");
    const taken = home.map((i) => {
      const span = 2 * Math.max(LABEL.mark, i.reach * zoom);
      return { ...toScreen(camera, i), wide: span, tall: span };
    });
    for (const [name, box] of labels) {
      if (taken.some((b) => meets(b, box))) collisions.add(name);
      if (meets({ ...flagship, y: flagship.y + flagship.tall / 2 }, box)) collisions.add(name);
      taken.push(box);
      const last = previous.get(name);
      if (last) worst = Math.max(worst, Math.hypot(box.x - last.x + 20 * zoom, box.y - last.y));
    }
    previous = labels;
  }
  expect(worst).toBeLessThanOrEqual(1);
  expect([...collisions]).toEqual([]);
});

it("reserves no space for an island until it has been seen", () => {
  const { g, draw, home } = sailingChart();
  const zoom = 0.1;
  const { labels, camera } = draw(zoom);
  const name = home[0]?.name ?? "";
  const box = labels.get(name);
  const hidden = g.world.islands.find((i) => !i.seen);
  if (!box || !hidden) throw Error("missing island");
  hidden.x = camera.x + (box.x - camera.width / 2) / zoom;
  hidden.y = camera.y + (box.y - camera.height / 2) / zoom;
  const fresh = sailingChart(g);
  expect(fresh.draw(zoom).labels).toEqual(labels);
  hidden.seen = true;
  expect(fresh.draw(zoom).labels.get(name)).not.toEqual(box);
});

it("keeps island names on the same bearing as the chart opens up", () => {
  const { home, draw } = sailingChart();
  const start = draw(VIEW.zoom.islands);
  for (const zoom of [0.06, 0.1, 0.15]) {
    const { labels, camera } = draw(zoom);
    for (const i of home) {
      const before = start.labels.get(i.name);
      const after = labels.get(i.name);
      if (!before || !after) throw Error(i.name);
      const old = toScreen(start.camera, i);
      const now = toScreen(camera, i);
      expect(
        (before.x - old.x) * (after.x - now.x) + (before.y - old.y) * (after.y - now.y),
        i.name,
      ).toBeGreaterThan(0);
    }
  }
});

it("leaves the island name in place and keeps hazard lettering off it", () => {
  const { home, draw, g } = sailingChart();
  const zoom = 0.1;
  const name = home[0]?.name ?? "";
  const box = draw(zoom).labels.get(name);
  if (!box) throw Error("missing island");
  addHazard(g, "light", (box.x - 640) / zoom, (box.y - 400 - 39) / zoom);
  const { labels, words } = draw(zoom);
  expect(labels.get(name)).toEqual(box);
  const hazard = words.get(HAZARDS.light.name);
  if (hazard) expect(meets(box, { ...hazard, y: hazard.y - 4 })).toBe(false);
});

it("keeps names fixed even if the ship sails across their lettering", () => {
  vi.stubGlobal("Path2D", FakePath);
  const camera = viewFor(ship, 0.62, 1, 1024, 700);
  const chart = prepareChart(world);
  const home = nameBoxes(pen, world, camera)[game.region];
  if (!home) throw Error("no home");
  const where = {
    ...ship,
    x: (home.x - camera.width / 2) / camera.zoom,
    y: (home.y - camera.height / 2) / camera.zoom,
  };
  const draw = (at: typeof ship) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, chart, { game, ship: at, camera, dpr: 1, boats: [], wake: [] });
    return log;
  };
  const before = draw(ship);
  const after = draw(where);
  const words = (log: string[]) =>
    log.filter((l) => home.lines.some((line) => l.startsWith(`fillText(${line},${home.x},`)));
  expect(words(after)).toHaveLength(home.lines.length);
  expect(words(after)).toEqual(words(before));
  expect(after).not.toContain(`translate(${where.x},${where.y})`);
  const pin = toScreen(camera, where);
  expect(after).toContain(`arc(${pin.x},${pin.y},${LABEL.pin},0,${2 * Math.PI})`);
});

it("counts one player's overlapping pennants without moving the warning off its island", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = newGame("fit");
  ordinaryWaters(g.world);
  for (const island of g.world.islands) island.seen = true;
  expect(safeClaim(g, g.region)).toBe(false);
  g.domains = [];
  const local = islandsIn(g, g.region);
  for (const id of local) hold(g, id);
  const last = g.holdings.at(-1);
  if (!last) throw Error("no island");
  last.raid = { lands: 10000, strength: 3 };
  const camera = viewFor(g.ship, 0.62, 1, 1280, 800);
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(g.world), {
    game: g,
    ship: g.ship,
    camera,
    dpr: 1,
    boats: [],
    wake: [],
  });
  const at = toScreen(camera, islandById(g.world, last.island));
  expect(log.filter((l) => l.startsWith(`fillText(${local.length},`))).toHaveLength(1);
  // One pennant for the sea and one for the counted holdings.
  expect(log.filter((l) => l === "fillRect(-1,-21,2,21)")).toHaveLength(2);
  expect(log).toContain(`translate(${at.x},${at.y})`);
  expect(log.some((l) => l.startsWith(`fillText(${islandById(g.world, last.island).name}`))).toBe(
    true,
  );
});

it.each([1, 2])("leaves the flagship and captain clear of every sea name at text %i", (text) => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text });
  const camera = viewFor(ship, 0.62, 1, 1024, 700);
  const { ctx, log } = fakeCanvas();
  const g = { ...game, player: "Nell" };
  drawChart(ctx, prepareChart(world), { game: g, ship, camera, dpr: 1, boats: [], wake: [] });
  const lines = log.filter((l) => l.startsWith("fillText(")).slice(-2);
  expect(lines[0]).toContain(g.called);
  expect(lines[1]).toContain(g.player);
  for (const l of lines) {
    const [word, x, y] = l.slice(9, -1).split(",");
    const box = {
      x: Number(x),
      y: Number(y) + 8 * text,
      wide: (word ?? "").length * 6.5 * text,
      tall: 16 * text,
    };
    expect(nameBoxes(pen, world, camera).filter((b) => meets(b, box))).toEqual([]);
  }
});

it.each([false, true])(
  "keeps handwritten landmarks away from the printed names (seen %s)",
  (seen) => {
    vi.stubGlobal("Path2D", FakePath);
    const g = structuredClone(game);
    for (const island of g.world.islands) island.seen = seen;
    const camera = viewFor(ship, 0.62, 1, 1024, 700);
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, prepareChart(g.world), { game: g, ship, camera, dpr: 1, boats: [], wake: [] });
    const printed = nameBoxes(pen, g.world, camera);
    const continents = g.world.landmarks.map((l) => islandById(g.world, l.island).name);
    const collisions = log
      .filter((l) => l.startsWith("fillText("))
      .filter((l) => {
        const parts = l.slice(9, -1).split(",");
        const y = Number(parts.pop()),
          x = Number(parts.pop());
        const word = parts.join(",");
        if (!word.startsWith("“") && !continents.includes(word)) return false;
        return printed.some((b) => meets(b, { x, y: y - 5, wide: word.length * 6.5, tall: 14 }));
      });
    expect(collisions).toEqual([]);
  },
);

it("picks the flagship at the drawing and pin, rings the drawing and plots from the pin", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = structuredClone(game);
  const camera = viewFor(ship, 0.09, 0, 1280, 800);
  const home = islandById(g.world, g.home);
  const label = islandNames(pen, [home], new Set([home.id]))[0];
  if (!label) throw Error("missing home");
  for (const i of g.world.islands) i.seen = i === home;
  const box = islandLabel(label, camera);
  Object.assign(g.ship, {
    x: camera.x + (box.x - 640) / camera.zoom,
    y: camera.y + (box.y - 400) / camera.zoom,
  });
  g.course = { x: home.x, y: home.y, speed: 1 };
  const { ctx, log } = fakeCanvas();
  const frame = drawChart(ctx, prepareChart(g.world), {
    game: g,
    ship: g.ship,
    camera,
    dpr: 1,
    boats: [],
    wake: [],
  });
  const pin = toScreen(frame.camera, g.ship);
  const drawn = toScreen(frame.camera, frame.shown);
  expect(Math.hypot(pin.x - drawn.x, pin.y - drawn.y)).toBeGreaterThan(VIEW.pick.boat);
  expect(log).toContain(`translate(${frame.shown.x},${frame.shown.y})`);
  for (const at of [drawn, pin])
    expect(chartClick(g, frame.camera, g.ship, [], at, undefined, 1, true, frame.shown)).toEqual({
      type: "select",
      id: null,
    });
  log.length = 0;
  drawCourses(ctx, g, frame.camera, g.ship, [], null, frame.shown);
  expect(log).toContain(`arc(${drawn.x},${drawn.y},20,0,${2 * Math.PI})`);
  expect(log).toContain(`moveTo(${pin.x},${pin.y})`);
});

it("keeps existing names in place when a new island leaves them clear", () => {
  const camera = viewFor(ship, 0.09, 0, 1280, 800);
  const ports = new Set(world.ports.map((p) => p.island));
  const moved: string[] = [];
  for (const region of world.regions) {
    const seen = world.islands.filter((i) => i.region === region.id);
    for (const found of seen) {
      const before = islandNames(
        pen,
        seen.filter((i) => i !== found),
        ports,
      );
      const after = islandNames(pen, seen, ports, before);
      const markAt = (zoom: number) => {
        const span = 2 * Math.max(LABEL.mark, found.reach * zoom);
        return { x: found.x * zoom, y: found.y * zoom, wide: span, tall: span };
      };
      for (const old of before) {
        const box = islandLabel(old, camera);
        const next = after.find((n) => n.island === old.island);
        if (!next) throw Error("lost island");
        const now = islandLabel(next, camera);
        // A single layout also has to clear the new coast farther out.
        const blocked = old.boxes.some((b, i) => meets(b, markAt(LABEL.islandZooms[i] as number)));
        if (!blocked && Math.hypot(box.x - now.x, box.y - now.y) > 1) moved.push(old.island.name);
        if (meets(now, { ...markAt(camera.zoom), ...toScreen(camera, found) }))
          throw Error(old.island.name);
      }
    }
  }
  expect(moved).toEqual([]);
});

it("places home first when two sea names compete for the same opening", () => {
  const w = structuredClone(world);
  const home = w.regions[game.region];
  if (!home) throw Error("no home");
  const camera = viewFor(ship, 0.62, 1, 1280, 800);
  // Give an earlier entry the very same mark and lettering.
  const rival = { ...home, id: 1, difficulty: 1 };
  w.regions[rival.id] = rival;
  const first = nameBoxes(pen, w, camera)[home.id];
  home.difficulty = 1;
  rival.difficulty = 0;
  const swapped = nameBoxes(pen, w, camera)[rival.id];
  expect(first).toEqual({ ...swapped, id: home.id });
});

it("draws a line from an island to its distant name", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = structuredClone(game);
  const far = g.world.islands.find((i) => i.name === "Stumpage");
  if (!far) throw Error("missing island");
  // Keep the longer label from before Greenwood to force the distant layout.
  far.name = "The Grateful Well";
  const camera = viewFor(far, 0.06, 0, 1280, 800);
  const { ctx, log } = fakeCanvas();
  const chart = prepareChart(g.world);
  const frame = drawChart(ctx, chart, {
    game: g,
    ship: g.ship,
    camera,
    dpr: 1,
    boats: [],
    wake: [],
  });
  const at = toScreen(frame.camera, far);
  const index = log.findIndex((l) => l.startsWith(`strokeText(${far.name},`));
  expect(index).toBeGreaterThan(0);
  expect(log.slice(0, index).findLast((l) => l.startsWith("moveTo("))).toBe(
    `moveTo(${at.x},${at.y})`,
  );
});
