import { readFileSync } from "node:fs";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { EDGE_ART, NO_BOTTOM, SOUNDINGS } from "../../src/content/depth-art";
import { HULLS, type HullId } from "../../src/content/hulls";
import { EDGE_WORDS, SURVEY } from "../../src/content/text";
import { DEPTHS, type Depth, DISC } from "../../src/content/tuning";
import {
  type Bands,
  bandsOf,
  drawBands,
  drawEdges,
  type Edge,
  type Hull,
  isByEdge,
  stops,
} from "../../src/render/bands";
import { type Camera, inView, viewFor } from "../../src/render/camera";
import { drawChart, prepareChart, soundingAt } from "../../src/render/chart";
import { INK, SEA, SEA_INK, setLook, USUAL_LOOK, WATER } from "../../src/render/ink";
import { depthAt, isWithin, type Outline, reachedFrom, watersOf } from "../../src/sim/depths";
import { newGame } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { parseSave } from "../../src/sim/save";
import { coastRadius, generateWorld, islandById, type World } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { pastEdge } from "../helpers/deeps";
import { apart, contrast, EYES, type Eyes, over } from "../helpers/sight";

// Here, as there is one drawn before any test begins.
vi.stubGlobal("Path2D", FakePath);
afterAll(() => vi.unstubAllGlobals());
afterEach(() => setLook(USUAL_LOOK));

const saved = (name: string) =>
  parseSave(readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8")).world;
// The land of the last two is from before islands stood in clusters, and would have shelves that run together.
const WORLDS: [string, World][] = [
  ["bands", generateWorld("bands")],
  ["more", generateWorld("more")],
  ["save-v1", { ...saved("save-v1"), depths: true }],
  ["save-v9", { ...saved("save-v9"), depths: true }],
];

describe("where the depths meet", () => {
  it.each(WORLDS)("is a line wherever it gets deeper, and nowhere else: %s", (name, world) => {
    const bands = bandsOf(world);
    const near = (at: Vec, from: Depth, to: Depth) =>
      bands.edges.some(
        (e) =>
          [e.from, e.to].includes(from) &&
          [e.from, e.to].includes(to) &&
          e.points.some((p) => dist(p, at) < 90),
      );
    let crossed = 0;
    const missing: string[] = [];
    // Straight across the disc, sixty ways.
    for (let way = 0; way < 60; way++) {
      const [along, aside] = [polar(way * 0.37, 1), ((way % 9) - 4) * 3400];
      let last: Depth | null = null;
      for (let s = -DISC.radius; s <= DISC.radius; s += 20) {
        const at = { x: along.x * s - along.y * aside, y: along.y * s + along.x * aside };
        if (Math.hypot(at.x, at.y) > DISC.radius - 60) continue;
        const depth = depthAt(world, at);
        if (last && depth !== last) {
          crossed++;
          if (!near(at, last, depth)) missing.push(`${last} to ${depth} at ${at.x},${at.y}`);
        }
        last = depth;
      }
    }
    // The oldest is nearly all of it one shelf.
    expect(crossed).toBeGreaterThan(name === "save-v1" ? 3 : 200);
    expect(missing).toEqual([]);
    // And the other way about: each side of a line is what it says.
    let [wrong, all] = [0, 0];
    for (const { points, from, to } of bands.edges)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1] as Vec, points[i] as Vec];
        const long = dist(a, b);
        if (long < 1) continue;
        const out = { x: ((b.y - a.y) / long) * 45, y: ((a.x - b.x) / long) * 45 };
        all++;
        const past = depthAt(world, { x: a.x + out.x, y: a.y + out.y });
        const short = depthAt(world, { x: a.x - out.x, y: a.y - out.y });
        if (past !== to || short !== from) wrong++;
      }
    // Where two meet in a point, that is off the end of it.
    expect(wrong / all).toBeLessThan(0.06);
  });

  it.each(WORLDS)("is drawn close to where the rules have it: %s", (name, world) => {
    const { shelves, ocean } = bandsOf(world);
    const placeOn = (line: Outline, i: number, count: number) => {
      const step = polar((i / count) * TAU, coastRadius(line, (i / count) * TAU));
      return { x: line.x + step.x, y: line.y + step.y };
    };
    let most = 0;
    for (const { rule, drawn } of [...shelves, ocean]) {
      const round = drawn.coast.length;
      // The rule's line, finely enough that the nearest of its places is the nearest of all, or almost.
      const ruled = Array.from({ length: round * 8 }, (_, i) => placeOn(rule, i, round * 8));
      for (let i = 0; i < round; i++) {
        const at = placeOn(drawn, i, round);
        // Start on the same bearing. A point farther away in x alone cannot be nearer.
        let nearest = dist(at, ruled[i * 8] as Vec);
        for (const r of ruled) {
          if (Math.abs(at.x - r.x) >= nearest) continue;
          nearest = Math.min(nearest, dist(at, r));
        }
        most = Math.max(most, nearest);
      }
    }
    // An old planet's shelves are far bigger, so there is more between one point of the rule and the next.
    expect(most).toBeLessThan(name.startsWith("save") ? 50 : 40);
  });

  it("is not drawn over the edge of the disc", () => {
    for (const [, world] of WORLDS)
      for (const { points } of bandsOf(world).edges)
        for (const { x, y } of points) expect(Math.hypot(x, y)).toBeLessThan(DISC.radius + 1);
  });

  it("stops a hull that can sail one side and not the other", () => {
    const EDGES = [
      { from: "shallow", to: "deep" },
      { from: "shallow", to: "ocean" },
      { from: "deep", to: "ocean" },
    ] as const;
    const stopped = (draft: Depth) => EDGES.map((e) => stops(e, draft));
    expect(stopped("shallow")).toEqual([true, true, false]);
    expect(stopped("deep")).toEqual([false, true, true]);
    expect(stopped("ocean")).toEqual([false, false, false]);
  });
});

const world = WORLDS[0]?.[1] as World;
const bands: Bands = bandsOf(world);
const home = islandById(world, world.home);
const whole = viewFor(home, 1, 1, 1280, 800);
const hullOf = (kind: HullId, view: "local" | "world"): Hull => {
  const { draft, name } = HULLS[kind];
  return { draft, name, reached: view === "world" ? reachedFrom(world, home, draft) : null };
};
/** Close in on some place on the first edge of this kind. */
function at(to: Depth, from: Depth, zoom = 0.62): Camera {
  const edge = bands.edges.find((e) => e.to === to && e.from === from && e.points.length > 40);
  if (!edge) throw new Error("no such edge");
  const { x, y } = edge.points[20] as Vec;
  return { x, y, zoom, width: 1280, height: 800 };
}
/** What it says on the canvas when this one's line is drawn. */
function strokeOf(edge: Edge | undefined): string {
  if (!edge) throw new Error("no such edge");
  return `stroke(${(edge.path as unknown as FakePath).ops.join(";")})`;
}
const drawn = (camera: Camera, hull: Hull) => {
  const { ctx, log } = fakeCanvas();
  drawEdges(ctx, bands, camera, hull);
  return log;
};
/** How wide each edge that is drawn is, in pixels. Those are the only strokes of a line with this many points. */
function linesIn(
  log: readonly string[],
  zoom: number,
): { wide: number; broken: boolean; path: string }[] {
  const paths = new Set(bands.edges.map((e) => strokeOf(e)));
  let [wide, broken] = [0, false];
  const found = [];
  for (const line of log) {
    if (line.startsWith("lineWidth=")) wide = Number(line.slice(10)) * zoom;
    if (line.startsWith("setLineDash(")) broken = line !== "setLineDash()";
    if (paths.has(line)) found.push({ wide, broken, path: line });
  }
  return found;
}
const lettersIn = (log: readonly string[]) =>
  log.flatMap((l) => /^fillText\((.),0,0\)$/.exec(l)?.[1] ?? []).join("");

describe("close in", () => {
  const isHeavy = ({ wide }: { wide: number }) => wide > 2;

  it.each<[HullId, Depth, Depth, boolean]>([
    ["skiff", "shallow", "deep", true],
    ["cutter", "shallow", "deep", true],
    ["skiff", "deep", "ocean", false],
    ["sloop", "shallow", "deep", false],
    ["sloop", "shallow", "ocean", true],
    ["brig", "deep", "ocean", true],
    ["frigate", "shallow", "deep", false],
    ["frigate", "deep", "ocean", false],
    ["leviathan", "shallow", "ocean", false],
  ])("for a %s the edge from %s to %s is heavy: %s", (kind, from, to, heavy) => {
    const camera = at(to, from, 2);
    const log = drawn(camera, hullOf(kind, "local"));
    const here = bands.edges.filter((e) => e.points.some((p) => inView(camera, p, 0)));
    expect(here.map((e) => [e.from, e.to])).toEqual([[from, to]]);
    const path = strokeOf(here[0]);
    const lines = linesIn(log, camera.zoom).filter((l) => l.path === path);
    expect(lines.map(isHeavy)).toEqual([heavy]);
    expect(lines.some((l) => l.broken)).toBe(false);
  });

  it("says what is past an edge the ship can't cross, and nothing along one that it can", () => {
    const camera = at("deep", "shallow", 0.3);
    for (const words of EDGE_WORDS("deep", "Skiff"))
      expect(lettersIn(drawn(camera, hullOf("skiff", "local")))).toContain(words);
    expect(EDGE_WORDS("deep", "Skiff").join()).toContain("skiff");
    expect(lettersIn(drawn(camera, hullOf("frigate", "local")))).toBe("");
  });

  it("has its words the right way up, with no strokes through them", () => {
    const written = bands.edges.filter((e) => e.to === "deep" && e.points.length > 60).slice(0, 12);
    let [count, upright] = [0, 0];
    for (const edge of written) {
      const { x, y } = edge.points[30] as Vec;
      const camera = { x, y, zoom: 0.3, width: 1280, height: 800 };
      const { ctx, log } = fakeCanvas();
      // Letters here are half as wide as they are tall.
      const wide = (EDGE_ART.words.size / camera.zoom) * 0.5;
      const measured = new Proxy(ctx, {
        get: (to, name) =>
          name === "measureText" ? () => ({ width: wide }) : Reflect.get(to, name),
      });
      drawEdges(measured, bands, camera, hullOf("skiff", "local"));
      const letters = log.flatMap((l, i) => {
        if (!/^fillText\(.,0,0\)$/.test(l)) return [];
        const [at, turn] = [log[i - 2], log[i - 1]].map((l) =>
          l?.match(/-?[\d.]+(e-\d+)?/g)?.map(Number),
        );
        return [{ x: at?.[0] ?? 0, y: at?.[1] ?? 0, turn: turn?.[0] ?? 0 }];
      });
      upright += letters.filter(({ turn }) => Math.cos(turn) > 0).length;
      count += letters.length;
      const strokes = log
        .filter((l) => /^stroke\(moveTo/.test(l))
        .flatMap((l) => [...l.matchAll(/moveTo\((.+?),(.+?)\);lineTo\((.+?),(.+?)\)/g)])
        .map((m) => m.slice(1).map(Number) as [number, number, number, number])
        // The rest are grains of sand.
        .filter(([x, y, u, v]) => x !== u || y !== v);
      expect(strokes.length).toBeGreaterThan(20);
      const isOn = (letter: Vec) =>
        strokes.some(([x, y, u, v]) =>
          [0, 0.25, 0.5, 0.75, 1].some(
            (t) => dist(letter, { x: x + (u - x) * t, y: y + (v - y) * t }) < wide,
          ),
        );
      expect(letters.filter(isOn)).toEqual([]);
    }
    expect(count).toBeGreaterThan(200);
    // Up is up for each of them as a whole, and an edge can turn a long way in the length of one.
    expect(upright / count).toBeGreaterThan(0.9);
  });

  it("has strokes down the deep side of every edge, and sand on the shallow side", () => {
    const camera = at("deep", "shallow", 2);
    const log = drawn(camera, hullOf("sloop", "local"));
    const here = bands.edges.filter((e) => e.points.some((p) => inView(camera, p, 0)));
    const depths = { shallow: 0, deep: 0, ocean: 0 };
    const sand = { shallow: 0, deep: 0, ocean: 0 };
    const line = strokeOf(here[0]);
    for (const stroke of log.slice(0, log.indexOf(line)).filter((l) => /^stroke\(moveTo/.test(l)))
      for (const [, a, b, c, d] of stroke.matchAll(
        /moveTo\((.+?),(.+?)\);lineTo\((.+?),(.+?)\)/g,
      )) {
        const [x, y, u, v] = [a, b, c, d].map(Number) as [number, number, number, number];
        if (x === u && y === v) sand[depthAt(world, { x, y })]++;
        else depths[depthAt(world, { x: u + (u - x) * 3, y: v + (v - y) * 3 })]++;
      }
    expect(depths.deep).toBeGreaterThan(60);
    expect(sand.shallow).toBeGreaterThan(120);
    // All but a few that are right at the line, which isn't quite where the rules have it.
    expect(depths.shallow / depths.deep).toBeLessThan(0.15);
    expect(sand.deep / sand.shallow).toBeLessThan(0.15);
  });
});

describe("on the whole chart", () => {
  const partOf = (path: string) => bands.edges.find((e) => strokeOf(e) === path);

  it.each<HullId>(["skiff", "sloop", "frigate"])(
    "has a heavy line only round what a %s can get to, and a broken one round shelves that it can't",
    (kind) => {
      const hull = hullOf(kind, "world");
      const lines = linesIn(drawn(whole, hull), whole.zoom);
      expect(lines).toHaveLength(bands.edges.length);
      for (const { wide, broken, path } of lines) {
        const edge = partOf(path);
        if (!edge) throw new Error("no such edge");
        const isNear = hull.reached?.has(edge.of) ?? false;
        expect(broken).toBe(!isNear && edge.from === "shallow");
        expect(wide > 1.2).toBe(isNear && stops(edge, hull.draft));
      }
      const broken = lines.filter((l) => l.broken).length;
      if (kind === "skiff") expect(broken).toBeGreaterThan(20);
      if (kind === "sloop") expect(broken).toBe(10);
      if (kind === "frigate") expect(broken).toBe(0);
    },
  );
});

describe("the colour of the sea", () => {
  type Shape = { colour: string; loops: Vec[][]; disc: number };
  /** What is filled, in order, with the first colour of whatever it is filled with. */
  function fillsOf(some: Bands, camera: Camera, hull: Hull): Shape[] {
    const { ctx, log } = fakeCanvas();
    drawBands(ctx, some, camera, hull);
    let colour = "";
    return log.flatMap((line, i) => {
      const isFirst = line.startsWith("stop ") && !log[i - 1]?.startsWith("stop ");
      if (isFirst) colour = line.split(",").at(-1) ?? "";
      if (!line.startsWith("fill(")) return [];
      const ops = line.slice(5, -1).split(";");
      const loops: Vec[][] = [];
      let disc = 0;
      for (const op of ops) {
        const [x = 0, y = 0, r = 0] = op
          .slice(op.indexOf("(") + 1, -1)
          .split(",")
          .map(Number);
        if (op.startsWith("arc(")) disc = r;
        if (op.startsWith("moveTo(")) loops.push([]);
        if (!op.startsWith("arc(")) loops.at(-1)?.push({ x, y });
      }
      return [{ colour, loops, disc }];
    });
  }
  /** Whether a shape covers a place, by how many times it goes round it, as a canvas has it. */
  function covers({ loops, disc }: Shape, at: Vec): boolean {
    let round = Math.hypot(at.x, at.y) < disc ? 1 : 0;
    for (const loop of loops)
      for (const [i, b] of loop.entries()) {
        const a = loop.at(i - 1) as Vec;
        if (a.y <= at.y === b.y <= at.y) continue;
        if (a.x + ((b.x - a.x) * (at.y - a.y)) / (b.y - a.y) > at.x) round += b.y > a.y ? 1 : -1;
      }
    return round !== 0;
  }
  const FIRST = Object.fromEntries(Object.entries(WATER).map(([id, [first]]) => [first[1], id]));

  it.each(
    WORLDS.flatMap(([name, w]) =>
      (["skiff", "sloop", "frigate"] as const).map((kind) => [name, kind, w] as const),
    ),
  )("goes with the depth, everywhere on the disc: %s, %s", (planet, kind, w) => {
    const [some, start] = [bandsOf(w), islandById(w, w.home)];
    const { draft, name } = HULLS[kind];
    const reached = reachedFrom(w, start, draft);
    let painted = 0;
    let asked = 0;
    const look = (camera: Camera, hull: Hull) => {
      const fills = fillsOf(some, camera, hull);
      for (let i = 0; i < 300; i++) {
        const [u, v] = [((i * 0.618) % 1) - 0.5, ((i * 0.7549) % 1) - 0.5];
        const at = {
          x: camera.x + (u * camera.width) / camera.zoom,
          y: camera.y + (v * camera.height) / camera.zoom,
        };
        if (Math.hypot(at.x, at.y) > DISC.radius - 1 || isByEdge(some, at, 50)) continue;
        const on = fills.filter((f) => covers(f, at));
        const depth = depthAt(w, at);
        const { shelves } = watersOf(w);
        const isNear =
          !hull.reached || shelves.some((s) => reached.has(s) && isWithin(s, at.x, at.y));
        const wanted = depth === "shallow" && !isNear ? "beyond" : depth;
        expect(FIRST[on.at(-1)?.colour ?? ""], `${at.x},${at.y}`).toBe(wanted);
        painted += on.length;
        asked++;
      }
    };
    look(viewFor(start, 1, 1, 1280, 800), { draft, name, reached });
    for (const { x, y } of [
      start,
      ...some.edges.slice(0, 12).map((e) => e.points[e.points.length >> 1] as Vec),
    ])
      for (const zoom of [0.17, 0.62])
        look({ x, y, zoom, width: 1280, height: 800 }, { draft, name, reached: null });
    expect(asked).toBeGreaterThan(1000);
    // Going over the same place again is what takes the time. Where shelves run together it can't be helped.
    if (!planet.startsWith("save")) expect(painted / asked).toBeLessThan(1.25);
  });

  describe("a sea with no depths, in a game from before there were any", () => {
    const world = saved("save-v9");
    const bands = bandsOf(world);
    const start = islandById(world, world.home);
    const reached = reachedFrom(world, start, "shallow");

    it("has no edges, and is all the one colour, painted once", () => {
      expect(world.depths).toBe(false);
      expect(bands.edges).toEqual([]);
      for (const [zoom, hull] of [
        [null, { draft: "shallow", name: "Skiff", reached }],
        [0.17, { draft: "shallow", name: "Skiff", reached: null }],
        [0.62, { draft: "deep", name: "Sloop", reached: null }],
      ] as const) {
        const screen = { width: 1280, height: 800 };
        const camera = zoom ? { ...start, ...screen, zoom } : viewFor(start, 1, 1, 1280, 800);
        const fills = fillsOf(bands, camera, hull);
        expect(fills.map((f) => FIRST[f.colour])).toEqual(["shallow"]);
        for (let turn = 0; turn < 24; turn++)
          expect(fills.every((f) => covers(f, polar((turn / 24) * TAU, DISC.radius - 5)))).toBe(
            true,
          );
      }
    });

    it("has nowhere that the numbers have to keep clear of", () => {
      for (let i = 0; i < 400; i++)
        expect(isByEdge(bands, polar(i * 2.4, DISC.radius * Math.sqrt(i / 400)), 300)).toBe(false);
    });
  });
});

describe("stronger patterns", () => {
  it.each(["local", "world"] as const)("leave nothing out, and thin nothing: %s", (view) => {
    for (const kind of ["skiff", "sloop", "frigate"] as const) {
      const camera = view === "world" ? whole : at("deep", "shallow");
      const usual = drawn(camera, hullOf(kind, view));
      setLook({ strong: true });
      const strong = drawn(camera, hullOf(kind, view));
      setLook(USUAL_LOOK);
      const shapes = (log: string[]) => log.filter((l) => !/^(lineWidth|globalAlpha)=/.test(l));
      expect(shapes(strong)).toEqual(shapes(usual));
      const widths = (log: string[]) =>
        log.flatMap((l) => (l.startsWith("lineWidth=") ? Number(l.slice(10)) : []));
      expect(widths(usual).length).toBeGreaterThan(0);
      widths(strong).forEach((w, i) => {
        expect(w).toBeGreaterThan((widths(usual)[i] as number) * 1.3);
      });
    }
  });
});

describe("the colours of the depths", () => {
  /** One of them so far out, as the browser mixes it. */
  const colourAt = (stops: readonly (readonly [number, string])[], out: number): string => {
    const next = stops.findIndex(([at]) => at >= out);
    const [a, b] = [stops[Math.max(0, next - 1)], stops[next < 0 ? stops.length - 1 : next]];
    if (!a || !b) throw new Error("no colour");
    const share = b[0] === a[0] ? 0 : (out - a[0]) / (b[0] - a[0]);
    const byte = (hex: string, i: number) => Number.parseInt(hex.slice(i, i + 2), 16);
    const mixed = [1, 3, 5].map((i) => {
      const v = Math.round(byte(a[1], i) + (byte(b[1], i) - byte(a[1], i)) * Math.min(1, share));
      return v.toString(16).padStart(2, "0");
    });
    return `#${mixed.join("")}`;
  };

  it("leave ink and the lines on them as easy to read as the rim ever was", () => {
    const darkest = Math.min(...SEA.map(([, c]) => contrast(INK, c)));
    for (const water of Object.values(WATER))
      for (const [, colour] of water) {
        expect(contrast(INK, colour)).toBeGreaterThanOrEqual(darkest);
        expect(contrast(SEA_INK, colour)).toBeGreaterThanOrEqual(3);
      }
  });

  it("leave the soundings as easy to read as they were when it was all one sea", () => {
    const read = (water: string, ink: number) => contrast(over(INK, water, ink), water);
    for (const [depth, outs] of [
      ["shallow", [0.1, 0.5, 0.9]],
      ["deep", [0.1, 0.3, 0.6]],
      ["ocean", [0.55, 0.7, 0.8, 0.9]],
    ] as const)
      for (const out of outs)
        expect(
          read(colourAt(WATER[depth], out), SOUNDINGS[depth].ink),
          `${depth} at ${out}`,
        ).toBeGreaterThanOrEqual(read(colourAt(SEA, out), SOUNDINGS.shallow.ink) - 0.02);
  });

  it.each(Object.keys(EYES) as Eyes[])("differ side by side to eyes with %s", (eyes) => {
    // Where each pair of them meets: shares of the way from the hub to the rim.
    for (const out of [0.12, 0.3, 0.5, 0.62])
      expect(apart(eyes, colourAt(WATER.shallow, out), colourAt(WATER.deep, out))).toBeGreaterThan(
        3,
      );
    for (const out of [0.55, 0.62, 0.68])
      expect(apart(eyes, colourAt(WATER.deep, out), colourAt(WATER.ocean, out))).toBeGreaterThan(3);
    for (const out of [0.6, 0.7, 0.8, 0.88])
      expect(apart(eyes, colourAt(WATER.shallow, out), colourAt(WATER.ocean, out))).toBeGreaterThan(
        3,
      );
  });
});

describe("soundings", () => {
  it("go with the depth, and never from one to the other", () => {
    for (const depth of DEPTHS) {
      const { from: least, to: most } = SOUNDINGS[depth];
      for (let luck = 0; luck < 1; luck += 0.01) {
        const text = soundingAt(depth, luck);
        if (text === NO_BOTTOM.text) expect(depth).toBe("ocean");
        else expect(Number(text) >= least && Number(text) <= most, `${depth} ${text}`).toBe(true);
      }
    }
    const [shallow, deep, ocean] = DEPTHS.map((d) => SOUNDINGS[d]);
    expect(shallow?.to).toBeLessThan(deep?.from ?? 0);
    expect(deep?.to).toBeLessThan(ocean?.from ?? 0);
    // Only the ocean has none, so nobody has a note that says so of anywhere else.
    expect(Object.values(SURVEY).flat()).not.toContain(NO_BOTTOM.text);
  });

  it("are written where it is that deep, and clear of every edge", () => {
    const game = newGame("bands");
    const found = new Set<Depth>();
    const zoom = 0.4;
    const mine = bandsOf(game.world);
    for (const edge of mine.edges.filter((e) => e.points.length > 60).slice(0, 12)) {
      const { x, y } = edge.points[30] as Vec;
      const { ctx, log } = fakeCanvas();
      const camera = { x, y, zoom, width: 1280, height: 800 };
      const ship = { ...game.ship, x, y };
      drawChart(ctx, prepareChart(game.world), { camera, ship, wake: [], boats: [], game, dpr: 1 });
      for (const line of log) {
        const [, text, a, b] =
          /^fillText\((\d+|no bottom),(-?[\d.]+),(-?[\d.]+)\)$/.exec(line) ?? [];
        if (!text) continue;
        const where = { x: Number(a), y: Number(b) };
        const depth = depthAt(game.world, where);
        const { from: least, to: most } = SOUNDINGS[depth];
        if (text === NO_BOTTOM.text) expect(depth).toBe("ocean");
        else expect(Number(text) >= least && Number(text) <= most, `${depth} ${text}`).toBe(true);
        expect(isByEdge(mine, where, EDGE_ART.clear / zoom)).toBe(false);
        found.add(depth);
      }
    }
    expect([...found].sort()).toEqual([...DEPTHS].sort());
  });
});

describe("the sea that is kept", () => {
  beforeAll(() => {
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        #ctx = fakeCanvas().ctx;
        getContext = () => this.#ctx;
      },
    );
  });
  afterAll(() => vi.stubGlobal("OffscreenCanvas", undefined));

  /** Whether the sea is painted again when this is done to a game that has been still for a while. */
  function repainted(open: number, change: (game: ReturnType<typeof pastEdge>) => void): boolean {
    const game = pastEdge(-300);
    const art = prepareChart(game.world);
    const camera = viewFor(game.ship, 0.62, open, 1280, 800);
    const frame = () => {
      const { ctx, log } = fakeCanvas();
      drawChart(ctx, art, { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 });
      return log.some((l) => l.startsWith(`stop 0,0,0,0,0,${DISC.radius} `));
    };
    for (let i = 0; i < 4; i++) frame();
    expect(frame()).toBe(false);
    change(game);
    return frame();
  }

  it.each([0, 1])("is painted again when the hull changes (open %d)", (open) => {
    expect(repainted(open, (g) => Object.assign(g.ship, { kind: "sloop" }))).toBe(true);
    expect(repainted(open, (g) => Object.assign(g.ship, { kind: "cutter" }))).toBe(true);
  });

  it("is painted again on the whole chart when the ship gets to other water", () => {
    const other = (game: ReturnType<typeof pastEdge>) => {
      const { region } = islandById(game.world, game.home);
      const shelf = watersOf(game.world).shelves.find((s) => s.region !== region) as Vec;
      Object.assign(game.ship, { x: shelf.x, y: shelf.y });
    };
    expect(repainted(1, other)).toBe(true);
    expect(repainted(0, other)).toBe(false);
  });

  it("isn't for a ship that sails about in the same water", () => {
    const along = (game: ReturnType<typeof pastEdge>) =>
      Object.assign(game.ship, { x: game.ship.x + 40 });
    expect(repainted(0, along)).toBe(false);
    expect(repainted(1, along)).toBe(false);
  });
});
