import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { settled } from "../../src/bot/powers";
import { SURVEY } from "../../src/content/text";
import { DISC } from "../../src/content/tuning";
import { toScreen, viewFor } from "../../src/render/camera";
import { onDisc } from "../../src/render/cells";
import { drawChart, forgetPictures, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { Steady } from "../../src/render/layer";
import { sameWaters } from "../../src/sim/depths";
import { type Game, newGame } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { clearTheSky } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { bareGame, hold, islandsIn } from "../helpers/upkeep";
import { addWeather } from "../helpers/weather";

/** Everything drawn for one view of a game, in order. */
function drawing(game: Game, zoom: number, open: number, point?: number[]): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, zoom, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats: game.boats,
    game,
    ...(point && { point: { islands: point, left: 3 } }),
    dpr: 1,
  });
  return log;
}

describe("the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("takes only the broken lines off the chart", () => {
    const g = newGame("inward");
    const draw = () => drawing(g, 0.36, 1);
    const shut = draw();
    const sides = g.world.regions.filter((r) => r.ring === "inner").map((r) => r.id);
    const first = sides.shift();
    if (first === undefined) throw Error("no inner seas");
    g.inner.open.push(first);
    const one = draw();
    expect(one.length).toBeLessThan(shut.length);
    g.inner.open.push(...sides);
    expect(draw().length).toBeLessThan(one.length);
  });
  it("has mild survey notes near Arcadia", () => {
    const log = drawing(newGame("notes"), 0.36, 0);
    const seen = (word: string) => log.some((line) => line.startsWith(`fillText(${word},`));
    expect(SURVEY.easy.some(seen)).toBe(true);
    expect(SURVEY.hard.some(seen)).toBe(false);
  });

  // From close in to the whole disc: names, coasts, marks and soundings all change with zoom.
  const VIEWS = [
    [0.62, 0],
    [0.36, 0],
    [0.2, 0],
    [0.62, 1],
  ] as const;

  /** A ship with an unseen island and an unknown site well inside the closest view. */
  const unseen = () => {
    const game = newGame("secrets");
    const site = game.world.sites.find((s) => s.region === 9 && s.island !== null);
    if (!site) throw new Error("no site");
    Object.assign(game.ship, { x: site.x + 400, y: site.y });
    // Those are hinted at, which has tests of its own.
    game.world.landmarks = [];
    return game;
  };

  it.each(VIEWS)("gives nothing away about what hasn't been seen (zoom %d, open %d)", (...view) => {
    const game = unseen();
    const known = structuredClone(game);
    known.world.islands = known.world.islands.filter((i) => i.seen);
    // Where it is shallow is on the chart from the start, as the regions' names are.
    sameWaters(game.world, known.world);
    known.world.sites = known.world.sites.filter((s) => s.known);
    expect(game.world.islands.length - known.world.islands.length).toBeGreaterThan(
      game.world.islands.length * 0.9,
    );
    expect(drawing(game, ...view)).toEqual(drawing(known, ...view));
  });

  it.each(VIEWS)("does show it once seen (zoom %d, open %d)", (...view) => {
    const game = unseen();
    const before = drawing(game, ...view);
    for (const i of game.world.islands) i.seen = true;
    const islands = drawing(game, ...view);
    expect(islands).not.toEqual(before);
    for (const s of game.world.sites) s.known = true;
    expect(drawing(game, ...view)).not.toEqual(islands);
  });

  /** Home with an island of the player's beside it, both well inside every view. */
  const holder = () => {
    const game = bareGame("flags");
    const [first, ...others] = islandsIn(game, regionOf(game, game.home));
    if (first === undefined) throw new Error("no islands");
    const land = game.world.islands[first];
    Object.assign(land as object, { x: game.ship.x + 300, y: game.ship.y, seen: true });
    return { game, holding: hold(game, first), others };
  };
  const drawn = (log: string[], text: string) => log.some((l) => l.startsWith(`fillText(${text}`));

  it("draws world storm marks under the borders, coasts, flags and names", () => {
    const { game } = holder();
    clearTheSky(game);
    const clear = new Set(drawing(game, 0.62, 1));
    addWeather(game);
    const log = drawing(game, 0.62, 1);
    const mark = log.findIndex((line) => line.startsWith("stroke(") && !clear.has(line));
    expect(mark).toBeGreaterThan(0);
    const firstBorder = log.findIndex(
      (line) => line.startsWith("setLineDash(") && line !== "setLineDash()",
    );
    expect(firstBorder).toBeGreaterThan(mark);
    const coast = log.findIndex(
      (line) => line.startsWith("stroke(moveTo(") && line.includes("quadraticCurveTo("),
    );
    expect(coast).toBeGreaterThan(mark);
    expect(log.indexOf("fillRect(-1,-21,2,21)")).toBeGreaterThan(mark);
    expect(log.findIndex((line) => line.startsWith("fillText("))).toBeGreaterThan(mark);
  });

  it.each(VIEWS)("flies a flag on an island you hold (zoom %d, open %d)", (...view) => {
    const { game } = holder();
    const held = drawing(game, ...view);
    game.holdings = [];
    expect(held.length).toBeGreaterThan(drawing(game, ...view).length);
  });

  it.each(VIEWS)("marks trouble, and a raid with when it lands (zoom %d, open %d)", (...view) => {
    const { game, holding } = holder();
    const calm = drawing(game, ...view);
    holding.stage = "grumbling";
    const troubled = drawing(game, ...view);
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 3 };
    const raided = drawing(game, ...view);
    expect(new Set([calm, troubled, raided].map((l) => l.join())).size).toBe(3);
    expect(raided.some((l) => l.startsWith("fillText(") && l.includes("1.5 days"))).toBe(true);
    expect(troubled.some((l) => l.includes("1.5 days"))).toBe(false);
  });

  it("marks hunger before anybody grumbles, and a raid more strongly than either", () => {
    const { game, holding } = holder();
    const count = (what: string) => drawing(game, 0.62, 0).filter((l) => l.startsWith(what)).length;
    const [discs, fills] = [count("arc("), count("fill(")];
    Object.assign(holding.stores, { provisions: 0 });
    holding.meal = 1;
    expect(count("arc(")).toBe(discs);
    expect(count("fill(")).toBe(fills + 1);
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 3 };
    expect(count("arc(")).toBe(discs + 1);
  });

  it("names a raided island on the whole chart, where islands have no names", () => {
    const { game, holding } = holder();
    holding.raid = { lands: game.tick + ticksIn(1), strength: 3 };
    const name = game.world.islands[holding.island]?.name ?? "";
    expect(drawn(drawing(game, 0.62, 1), name)).toBe(true);
  });

  it("points out an island when asked", () => {
    const { game, holding } = holder();
    const name = game.world.islands[holding.island]?.name ?? "";
    expect(drawn(drawing(game, 0.62, 1), name)).toBe(false);
    expect(drawn(drawing(game, 0.62, 1, [holding.island]), name)).toBe(true);
  });

  it("draws rings round an island it points out, and round nothing else", () => {
    const { game, holding } = holder();
    const circles = (point?: number[]) =>
      drawing(game, 0.62, 0, point).filter((l) => l.startsWith("arc("));
    const { camera } = new Steady().aim(viewFor(game.ship, 0.62, 0, 1280, 800), 1);
    const at = toScreen(camera, islandById(game.world, holding.island));
    const rings = (point?: number[]) =>
      circles(point).filter((l) => l.startsWith(`arc(${at.x},${at.y},`)).length;
    expect(rings()).toBe(0);
    expect(rings([holding.island])).toBe(2);
    expect(rings([holding.island + 1])).toBe(0);
  });

  it("counts down to a raid from now", () => {
    const { game, holding } = holder();
    game.tick = ticksIn(9);
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 3 };
    for (const open of [0, 1])
      expect(drawing(game, 0.62, open).filter((l) => /^fillText\(.*days/.test(l))).toEqual([
        expect.stringContaining("1.5 days"),
      ]);
  });

  it("writes about a raid away from the middle of the region, on whichever side that is", () => {
    const { game, holding } = holder();
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 3 };
    const land = islandById(game.world, holding.island);
    const middle = game.world.regions[land.region]?.x ?? 0;
    const side = (x: number) => {
      land.x = x;
      const log = drawing(game, 0.62, 1);
      const words = log.findIndex((l) => l.startsWith(`fillText(${land.name}`));
      const { x: at } = toScreen(viewFor(game.ship, 0.62, 1, 1280, 800), land);
      const from = Number(log[words]?.match(/,([-\d.]+),[-\d.]+\)$/)?.[1]);
      return [log.slice(0, words).findLast((l) => l.startsWith("textAlign=")), from > at];
    };
    expect(side(middle + 200)).toEqual(["textAlign=left", true]);
    expect(side(middle - 200)).toEqual(["textAlign=right", false]);
  });

  it("leaves the anchor off a harbour that has your flag on it, on the whole chart", () => {
    const { game, port } = gameInPort("flags");
    islandById(game.world, port.island).seen = true;
    game.world.sites = [];
    // The stem of the anchor, and nothing else.
    const anchors = () => drawing(game, 0.62, 1).filter((l) => l === "lineTo(0,7)").length;
    expect(anchors()).toBeGreaterThan(0);
    const free = anchors();
    hold(game, port.island);
    expect(anchors()).toBe(free - 2);
  });

  it("draws a solid line round a region of yours, where others have dashes", () => {
    const { game, others } = holder();
    /** How strongly each region's own outline is inked, where nothing is dashed. */
    const outlines = () => {
      let [alpha, dashed] = [1, false];
      const found: number[] = [];
      for (const l of drawing(game, 0.62, 1)) {
        if (l.startsWith("globalAlpha=")) alpha = Number(l.slice(12));
        if (l.startsWith("setLineDash(")) dashed = l !== "setLineDash()";
        // A region is a closed path of straight lines. Coasts are all curves.
        if (/^stroke\((?!.*quadratic).*closePath/.test(l) && !dashed) found.push(alpha);
      }
      return found;
    };
    expect(outlines()).toEqual([]);
    hold(game, others[0] as number);
    expect(Math.max(...outlines())).toBeGreaterThan(0.5);
  });

  // Clipped to the disc, these were the slowest things there.
  it("draws the grid and every border before clipping anything, and land after", () => {
    const game = newGame("grid");
    // Powers draw lines of their own around what they control.
    game.domains = [];
    for (const i of game.world.islands) i.seen = true;
    const log = drawing(game, 0.62, 1);
    const clip = log.findIndex((l) => l.startsWith("clip("));
    const strokes = (some: string[]) => some.filter((l) => l.startsWith("stroke("));
    const { borders, bands } = prepareChart(game.world);
    expect(borders.length).toBeGreaterThan(20);
    const first = strokes(log.slice(0, clip));
    expect(log.slice(0, clip)).toContain("stroke()");
    expect(first.filter((l) => /^stroke\(moveTo[^;]*;lineTo[^;]*\)$/.test(l))).toHaveLength(
      borders.length,
    );
    // And every line where it gets deeper.
    expect(bands.edges.length).toBeGreaterThan(20);
    for (const { path } of bands.edges)
      expect(first).toContain(`stroke(${(path as unknown as FakePath).ops.join(";")})`);
    // So they have to stop at the rim by themselves.
    const drawn = log.findIndex((l) => l.startsWith("stroke("));
    const spokes = log.slice(0, drawn).filter((l) => l.startsWith("lineTo("));
    expect(spokes.length).toBeGreaterThan(10);
    for (const l of spokes) {
      const [x, y] = l.slice("lineTo(".length, -1).split(",").map(Number);
      expect(Math.hypot(x ?? 0, y ?? 0)).toBeLessThanOrEqual(DISC.radius * 1.001);
    }
    const open = log.indexOf("restore()", clip);
    const land = (l: string) => /^fill\(.*quadraticCurveTo/.test(l);
    expect(log.slice(0, open).some(land)).toBe(false);
    expect(log.slice(open).filter(land).length).toBeGreaterThan(150);
  });

  it("clips nothing where the rim is out of sight, and draws only the borders in sight", () => {
    const game = newGame("grid");
    game.powers.forEach((p) => {
      p.seat = null;
    });
    Object.assign(game.ship, { x: 3000, y: 0 });
    const near = drawing(game, 0.62, 0);
    expect(near.some((l) => l.startsWith("clip("))).toBe(false);
    const borders = near.filter((l) => /^stroke\(moveTo[^;]*;lineTo[^;]*\)$/.test(l));
    expect(borders.length).toBeLessThan(prepareChart(game.world).borders.length / 2);
    Object.assign(game.ship, { x: DISC.radius - 300, y: 0 });
    expect(drawing(game, 0.62, 0).some((l) => l.startsWith("clip("))).toBe(true);
  });

  it("tints a region once you control it, and not while an island there is in open unrest", () => {
    const { game, others } = holder();
    // Regions are filled with straight sides, and nothing else that size is.
    const washes = () =>
      drawing(game, 0.62, 1).filter((l) => /^fill\((?!.*quadratic)moveTo.*closePath/.test(l))
        .length;
    expect(washes()).toBe(0);
    const last = hold(game, others[0] as number);
    expect(washes()).toBe(1);
    last.stage = "unrest";
    expect(washes()).toBe(0);
  });
});

describe("the part of a line on the disc", () => {
  const R = DISC.radius;
  it("ends at the rim, wherever the line does", () => {
    const [a, b] =
      onDisc([
        { x: -2 * R, y: 0 },
        { x: 2 * R, y: 0 },
      ]) ?? [];
    expect([a?.x, a?.y, b?.x, b?.y].map((n) => Math.round(n ?? Number.NaN))).toEqual([-R, 0, R, 0]);
    const inside = [
      { x: 10, y: 20 },
      { x: 300, y: -40 },
    ] as const;
    const kept = onDisc(inside);
    expect(kept?.[0]).toEqual(inside[0]);
    expect(kept?.[1].x).toBeCloseTo(300);
    const half = onDisc([
      { x: 0, y: 0 },
      { x: 0, y: 3 * R },
    ]);
    expect(half?.[1].y).toBeCloseTo(R);
  });

  it("is nothing for one that misses it, or stops short of it", () => {
    for (const y of [1.1 * R, -3 * R])
      expect(
        onDisc([
          { x: -R, y },
          { x: R, y },
        ]),
      ).toBeNull();
    expect(
      onDisc([
        { x: 2 * R, y: 0 },
        { x: 1.5 * R, y: 0 },
      ]),
    ).toBeNull();
  });
});

describe("the chart under sail", () => {
  beforeAll(() => {
    vi.stubGlobal("Path2D", FakePath);
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        #ctx = fakeCanvas().ctx;
        getContext = () => this.#ctx;
      },
    );
  });
  afterAll(() => vi.unstubAllGlobals());

  const SAILING = 20;
  /** What is drawn in each frame while this ship sails slowly and then stops, and how far the canvas is to be moved. */
  function underSail(at: { x: number; y: number }) {
    const { game } = gameInPort("steady");
    // What is drawn of the weather is all over the place.
    clearTheSky(game);
    const art = prepareChart(game.world);
    return Array.from({ length: SAILING + 8 }, (_, frame) => {
      const i = Math.min(frame, SAILING);
      const ship = { ...game.ship, x: at.x + i * 0.13, y: at.y + i * 0.09 };
      const camera = viewFor(ship, 0.62, 0, 1280, 801);
      const { ctx, log } = fakeCanvas();
      const off = drawChart(ctx, art, { camera, ship, wake: [], boats: [], game, dpr: 2 });
      return { camera, log, off };
    });
  }

  it("has the world where the camera wants it, under way or stopped, to a small part of a pixel", () => {
    for (const { camera, log, off } of underSail({ x: 3000, y: 2000 })) {
      const worlds = log.filter((l) => l.startsWith("setTransform(1.24,"));
      expect(worlds.length).toBeGreaterThan(3);
      for (const line of worlds) {
        const [, , , , x = 0, y = 0] = line.match(/-?[\d.]+(e-?\d+)?/g)?.map(Number) ?? [];
        expect(x + off.x * 2).toBeCloseTo(1280 - camera.x * 1.24, 6);
        expect(y + off.y * 2).toBeCloseTo(801 - camera.y * 1.24, 6);
      }
    }
  });

  it("leaves the stars where they are while everything else is moved", () => {
    for (const { log, off } of underSail({ x: DISC.radius - 99.7, y: 0.3 }).slice(0, SAILING)) {
      const sky = log.slice(0, log.indexOf(`translate(${off.x},${off.y})`));
      expect(sky).toContain(`translate(${-off.x},${-off.y})`);
      expect(sky.filter((l) => l.startsWith("fillRect("))).toHaveLength(161);
    }
  });
});

describe("the pictures the chart keeps of what stands still", () => {
  beforeAll(() => {
    vi.stubGlobal("Path2D", FakePath);
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        #ctx = fakeCanvas().ctx;
        getContext = () => this.#ctx;
      },
    );
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    setLook(USUAL_LOOK);
  });

  /** How many of the four are used, on the whole chart, once nothing has changed for a while, and then after this. */
  function kept(change: (game: Game) => void): number[] {
    const game = settled("pictures", 40);
    const art = prepareChart(game.world);
    const pictures = () => {
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(game.ship, 0.62, 1, 1280, 800);
      drawChart(ctx, art, { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 });
      return log.filter((l) => l.startsWith("drawImage(")).length;
    };
    for (let i = 0; i < 5; i++) pictures();
    const before = pictures();
    change(game);
    return [before, pictures()];
  }

  it("are all used while nothing changes, however time goes by", () => {
    expect(kept((game) => Object.assign(game, { tick: game.tick + 30 }))).toEqual([4, 4]);
  });

  it("are all painted again once an island is seen, or the colours change", () => {
    const see = (game: Game) => {
      const island = game.world.islands.find((i) => !i.seen);
      if (island) island.seen = true;
    };
    expect(kept(see)).toEqual([4, 0]);
    expect(kept(() => setLook({ palette: "clear" }))).toEqual([4, 0]);
  });

  it.each<[string, (game: Game) => void]>([
    ["an island is taken", (game) => hold(game, emptyIslands(game)[0]?.id ?? 0)],
    ["the ship is in another region", (game) => Object.assign(game, { region: game.region + 1 })],
    [
      "somebody is waiting for goods",
      (game) => game.trades.push({ id: "passenger", until: null, to: 5 }),
    ],
  ])("have the names painted again when %s", (_, change) => {
    expect(kept(change)).toEqual([4, 3]);
  });

  it.each([0, 1])(
    "are all forgotten with the boats' and the weather's when the canvas loses them (open %d)",
    (open) => {
      const game = settled("pictures", 40);
      clearTheSky(game);
      addWeather(game, { strength: 1, reach: 400 });
      const art = prepareChart(game.world);
      const { ctx, log } = fakeCanvas();
      const pictures = () => {
        log.length = 0;
        const camera = viewFor(game.ship, 0.62, open, 1280, 800);
        drawChart(ctx, art, { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 });
        return log.filter((l) => l.startsWith("drawImage(")).length;
      };
      expect(pictures()).toBe(0);
      for (let i = 0; i < 6; i++) pictures();
      // One of the ship, at least one of the storm, and the chart's own.
      expect(pictures()).toBeGreaterThanOrEqual(open ? 6 : 4);
      forgetPictures(ctx, art);
      expect(pictures()).toBe(0);
    },
  );
});
