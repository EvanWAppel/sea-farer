import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PALETTE_IDS } from "../../src/app/settings";
import { POWER_IDS } from "../../src/content/powers";
import { type Holder, hatchOf, LINES } from "../../src/render/borders";
import { toScreen, viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { drawRealm } from "../../src/render/holdings";
import {
  CLOTH,
  GLOW,
  INK,
  look,
  PALETTES,
  PAPER,
  POWER_INK,
  RED,
  SEA,
  setLook,
  USUAL_LOOK,
} from "../../src/render/ink";
import { nameBoxes, nameSizes, topOf, twoLines } from "../../src/render/names";
import { type Game, newGame } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { apart, contrast, EYES, type Eyes, over } from "../helpers/sight";

/** The page's own paper, which its cards are 93% of, and the lightest there is words on. */
const PAGE = "#f3e9d0";
const ALL_EYES = Object.keys(EYES) as Eyes[];
const HOLDERS: readonly Holder[] = ["you", ...POWER_IDS];

afterEach(() => setLook(USUAL_LOOK));

describe.each(PALETTE_IDS)("the %s colours", (id) => {
  const { red, glow, words, powers } = PALETTES[id];
  const holders = [red, ...Object.values(powers)];
  const pairs = holders.flatMap((a, i) => holders.slice(i + 1).map((b) => [a, b] as const));

  it("can be read as words on everything words are on", () => {
    // Cards are nearly paper, over whatever is darkest under them.
    const cards = [PAGE, CLOTH, over(PAGE, "#10181d", 0.93)];
    for (const paper of cards) {
      for (const ink of [red, words, INK]) expect(contrast(ink, paper)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("stand out as marks from the paper that is under each line", () => {
    // A border is drawn over paper at 0.7, over the sea as dark as it gets.
    for (const [, sea] of SEA) {
      const under = over(PAPER, sea, 0.7);
      for (const ink of [glow, ...holders]) expect(contrast(ink, under)).toBeGreaterThanOrEqual(3);
    }
    // Their signs are in paper on their colour.
    for (const ink of Object.values(powers)) expect(contrast(PAPER, ink)).toBeGreaterThanOrEqual(3);
  });

  it.each(ALL_EYES)("are different colours to eyes with %s", (eyes) => {
    // The clear ones are for telling apart at a glance; the usual ones have their patterns for that.
    const least = id === "clear" ? 12 : 4.5;
    for (const [a, b] of pairs) expect(apart(eyes, a, b)).toBeGreaterThanOrEqual(least);
  });

  it("are the ones drawn with, once chosen", () => {
    setLook({ palette: id });
    expect([RED, GLOW, POWER_INK]).toEqual([red, glow, powers]);
  });
});

it("the page's own colours are the usual palette until another is chosen", () => {
  const css = readFileSync(join(import.meta.dirname, "../../src/styles.css"), "utf8");
  expect(css).toContain(`--red: ${PALETTES.usual.red};`);
  expect(css).toContain(`--glow: ${PALETTES.usual.words};`);
});

describe("a region somebody controls", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  const CELL = [
    { x: 0, y: 0 },
    { x: 300, y: 0 },
    { x: 300, y: 300 },
    { x: 0, y: 300 },
  ];
  /** Everything drawn for one, but for the colours. */
  const drawn = (holder: Holder): string => {
    const { ctx, log } = fakeCanvas();
    drawRealm(ctx, [CELL], [holder === "you"], [holder === "you" ? [] : [holder]], 1);
    return log.filter((l) => !/^(stroke|fill)Style=/.test(l)).join("\n");
  };

  it("has a line of its holder's own kind, whatever the colours are", () => {
    expect(new Set(HOLDERS.map(drawn)).size).toBe(HOLDERS.length);
  });

  it("has strokes across it as well with stronger patterns, each at an angle of its own", () => {
    const usual = HOLDERS.map(drawn);
    setLook({ strong: true });
    const strong = HOLDERS.map(drawn);
    strong.forEach((s, i) => {
      expect(s.length).toBeGreaterThan((usual[i] as string).length);
    });
    expect(new Set(HOLDERS.map((h) => LINES[h].hatch)).size).toBe(HOLDERS.length);
  });

  it("has them from edge to edge of it, and no further", () => {
    for (const degrees of [0, 20, 45, 90, 135]) {
      const strokes = hatchOf(CELL, degrees, 20);
      expect(strokes.length).toBeGreaterThan(10);
      for (const p of strokes.flat()) {
        const out = [p.x, p.y].map((v) => Math.max(0 - v, v - 300));
        // On the edge, give or take the arithmetic.
        expect(Math.max(...out)).toBeCloseTo(0, 6);
      }
    }
  });
});

describe("the chart, as the player wants it", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  const calm = () => {
    const game = newGame("Trivet Major");
    // A moving front can enter or leave the frame between the two samples.
    game.sky.systems = [];
    for (const i of game.world.islands) i.seen = true;
    for (const s of game.world.sites) s.known = true;
    game.world.hazards = [];
    game.world.relics = [];
    game.beasts = [];
    game.boats = [];
    return game;
  };
  const drawing = (game: Game, open = 0, art = prepareChart(game.world)) => {
    const { ctx, log } = fakeCanvas();
    const camera = viewFor(game.ship, 0.62, open, 1280, 720);
    const scene = { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 };
    drawChart(ctx, art, scene);
    return log;
  };

  it.each([0, 1])("stands still with less motion, if nothing in it moves (open %d)", (open) => {
    const game = calm();
    const numbers = (tick: number) =>
      drawing({ ...game, tick }, open).flatMap((l) =>
        (l.match(/-?\d+(\.\d+)?/g) ?? []).map(Number),
      );
    // Far enough apart for whatever pulses or drifts. The wind has really turned a little by then.
    const moved = () => {
      const [now, later] = [numbers(game.tick), numbers(game.tick + 40)];
      if (later.length !== now.length) return Number.POSITIVE_INFINITY;
      return now.reduce((sum, n, i) => sum + Math.abs(n - (later[i] as number)), 0);
    };
    const usual = moved();
    setLook({ still: true });
    const still = moved();
    expect(still).toBeLessThan(usual / 10);
  });

  it("points its winds and currents with less motion, as they no longer show which way they go", () => {
    const game = calm();
    const strokes = () => drawing(game).filter((l) => l.startsWith("lineTo(")).length;
    const moving = strokes();
    setLook({ still: true });
    expect(strokes()).toBeGreaterThan(moving);
  });

  it("still moves the ship and its boats with less motion", () => {
    setLook({ still: true });
    const game = calm();
    const before = drawing(game);
    game.ship.x += 50;
    game.ship.heading += 0.4;
    expect(drawing(game)).not.toEqual(before);
  });

  const pixels = (log: readonly string[]) =>
    log.flatMap((l) => (l.startsWith("font=") ? [Number(/([\d.]+)px/.exec(l)?.[1])] : []));
  it("has its words as large as the page's", () => {
    const usual = pixels(drawing(calm()));
    setLook({ text: 2 });
    const large = pixels(drawing(calm()));
    expect(usual.length).toBeGreaterThan(0);
    expect(large).toEqual(usual.map((n) => n * 2));
  });

  it("isn't kept as a picture when how it is to look has changed", () => {
    const game = calm();
    const picture = fakeCanvas();
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => picture.ctx;
      },
    );
    const art = prepareChart(game.world);
    for (let i = 0; i < 4; i++) drawing(game, 1, art);
    const drawnAfresh = () => {
      picture.log.length = 0;
      return drawing(game, 1, art).length;
    };
    const kept = drawnAfresh();
    for (const some of [{ palette: "clear" }, { strong: true }, { text: 1.5 }] as const) {
      setLook(some);
      expect(drawnAfresh()).toBeGreaterThan(kept);
      for (let i = 0; i < 4; i++) drawing(game, 1, art);
    }
  });
});

describe("the names of regions on the whole chart", () => {
  const { world, region: here, ship } = newGame("Trivet Major");
  const camera = viewFor(ship, 0.62, 1, 1280, 720);
  /** About as wide as the letters are in the chart's font. */
  const pen = { font: "", measureText: (s: string) => ({ width: s.length * 5.6 }) as TextMetrics };
  const sizes = () => nameSizes(pen, world.regions, camera, here);

  it("are as ever at the usual size", () => {
    expect([...sizes().values()].every((s) => s === 1)).toBe(true);
  });

  it("grow with the text as far as there is room, and are all still there", () => {
    setLook({ text: 2 });
    const all = sizes();
    expect(all.size).toBe(world.regions.length);
    expect(Math.min(...all.values())).toBeGreaterThanOrEqual(1);
    expect(Math.max(...all.values())).toBe(2);
    expect(all.get(here)).toBeGreaterThan(1);
  });

  it.each([1, 2])("take the room that is kept clear of marks for sites (text %d)", (text) => {
    setLook({ text });
    const all = sizes();
    const boxes = nameBoxes(pen, world.regions, camera, here);
    for (const [i, region] of world.regions.entries()) {
      const size = all.get(region.id) ?? 1;
      const lines = twoLines(region.name);
      const box = boxes[i];
      if (!box) throw new Error("a region without a name");
      expect(box.tall).toBe(lines.length * 14 * size);
      expect(box.wide).toBeCloseTo(Math.max(...lines.map((l) => l.length)) * 5.6 * size);
      // The feet of the last line are in it, and the top of the first.
      const first = toScreen(camera, region).y + topOf(region, lines, size);
      expect(box.y + box.tall / 2).toBeCloseTo(first + (lines.length - 1) * 14 * size);
    }
  });

  it("don't run into each other when they grow", () => {
    setLook({ text: 2 });
    const all = sizes();
    const boxes = world.regions
      .filter((r) => r.ring !== "hub")
      .map((r) => {
        const size = all.get(r.id) ?? 1;
        const lines = twoLines(r.name);
        const wide = Math.max(...lines.map((l) => l.length)) * 5.6 * size;
        return { ...toScreen(camera, r), size, wide, tall: lines.length * 14 * size };
      });
    for (const [i, a] of boxes.entries()) {
      for (const b of boxes.slice(i + 1)) {
        if (a.size === 1 && b.size === 1) continue;
        const isClear =
          Math.abs(a.x - b.x) >= (a.wide + b.wide) / 2 ||
          Math.abs(a.y - b.y) >= (a.tall + b.tall) / 2;
        expect(isClear).toBe(true);
      }
    }
    expect(look.text).toBe(2);
  });
});
