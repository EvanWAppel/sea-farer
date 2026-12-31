import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { CONTOUR, HACHURE, SPOT } from "../../src/content/hills";
import { drawChart, prepareChart } from "../../src/render/chart";
import { type Ground, groundOf, heightAt, shoreAt } from "../../src/render/height";
import {
  drawContours,
  drawHachures,
  drawSpot,
  hillsOf,
  keepClear,
  surveyOf,
} from "../../src/render/hills";
import { newGame } from "../../src/sim/game";
import { generateWorld } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { emptyIslands, hold } from "../helpers/holdings";
import { strongest } from "../helpers/pictures";

const world = generateWorld("hills");
const themeAt = (region: number) => world.regions[region]?.theme ?? null;
// Every size there is, the hub and the continents with them.
const some = [...world.islands]
  .sort((a, b) => b.reach - a.reach)
  .filter((_, i) => i < 4 || i % 9 === 0);
const surveys = some.map((island) => {
  const ground = groundOf(island, themeAt(island.region));
  return { ground, survey: surveyOf(ground) };
});
const rocky = surveyOf(groundOf(some[8] as (typeof some)[0], "rock"));

/** Four numbers at a time. */
const strokesOf = (points: readonly number[]) =>
  Array.from({ length: points.length / 4 }, (_, i) => points.slice(i * 4, i * 4 + 4)) as [
    number,
    number,
    number,
    number,
  ][];
const pointsOf = (points: readonly number[]) =>
  Array.from({ length: points.length / 2 }, (_, i) => ({
    x: points[i * 2] as number,
    y: points[i * 2 + 1] as number,
  }));
const slope = (ground: Ground, x: number, y: number) => {
  const d = 2;
  const high = (dx: number, dy: number) => heightAt(ground, { x: x + dx, y: y + dy });
  return Math.hypot(high(d, 0) - high(-d, 0), high(0, d) - high(0, -d)) / (2 * d);
};

beforeAll(() => vi.stubGlobal("Path2D", FakePath));
afterAll(() => vi.unstubAllGlobals());

describe("contour lines", () => {
  it("are all closed, on the land, and made of numbers", () => {
    for (const { ground, survey } of surveys) {
      expect(survey.contours.length).toBeGreaterThan(0);
      for (const { points } of survey.contours) {
        const all = pointsOf(points);
        all.forEach(({ x, y }, i) => {
          expect(Number.isFinite(x + y)).toBe(true);
          expect(Math.hypot(x, y)).toBeLessThan(shoreAt(ground, Math.atan2(y, x)));
          // No farther to the next than a square is across, back to the first from the last.
          const next = all[(i + 1) % all.length] as (typeof all)[0];
          const square = survey.size * CONTOUR.square.wide;
          expect(Math.hypot(next.x - x, next.y - y)).toBeLessThan(square * 1.5);
        });
      }
    }
  });

  it("keep to one height, as nearly as a hand does", () => {
    for (const { ground, survey } of surveys) {
      const off = survey.contours.flatMap(({ high, points }) =>
        pointsOf(points).map((p) => Math.abs(heightAt(ground, p) - high)),
      );
      expect(off.reduce((a, b) => a + b) / off.length).toBeLessThan(CONTOUR.every * 0.3);
    }
  });

  it("are closer together where it is steeper", () => {
    for (const { ground, survey } of surveys.slice(0, 8)) {
      const gaps: { steep: number; gap: number }[] = [];
      for (const { high, points } of survey.contours) {
        const below = survey.contours
          .filter((c) => c.high === high - CONTOUR.every)
          .flatMap((c) => pointsOf(c.points));
        if (below.length === 0) continue;
        for (const { x, y } of pointsOf(points).filter((_, i) => i % 5 === 0)) {
          const gap = Math.min(...below.map((b) => Math.hypot(b.x - x, b.y - y)));
          gaps.push({ steep: slope(ground, x, y), gap });
        }
      }
      gaps.sort((a, b) => a.steep - b.steep);
      const mean = (all: typeof gaps) => all.reduce((n, g) => n + g.gap, 0) / all.length;
      const third = Math.floor(gaps.length / 3);
      expect(mean(gaps.slice(-third))).toBeLessThan(mean(gaps.slice(0, third)) * 0.7);
    }
  });

  it("are the same every time", () => {
    const { ground, survey } = surveys[3] as (typeof surveys)[0];
    expect(surveyOf(ground)).toEqual(survey);
    expect(hillsOf(ground)).toEqual(hillsOf(ground));
  });

  it("are lifted here and there, and heavy every fifth", () => {
    const hills = hillsOf(surveys[0]?.ground as Ground);
    const starts = (path: Path2D) =>
      (path as unknown as FakePath).ops.filter((o) => o.startsWith("moveTo")).length;
    const heavy = hills.survey.contours.filter(
      (c) => c.high % (CONTOUR.every * CONTOUR.heavy) === 0,
    );
    expect(heavy.length).toBeGreaterThan(0);
    expect(starts(hills.strong)).toBeGreaterThan(heavy.length);
    expect(starts(hills.fine)).toBeGreaterThan(hills.survey.contours.length - heavy.length);
  });

  it("come in with the zoom, the heavy ones first", () => {
    const hills = hillsOf(groundOf(some[10] as (typeof some)[0], "rock"));
    const drawn = (zoom: number) => {
      const { ctx, log } = fakeCanvas();
      drawContours(ctx, hills, 1 / zoom);
      return { lines: log.filter((l) => l.startsWith("stroke(")).length, ink: strongest(log) };
    };
    const zooms = [0.01, 0.15, 1].map((z) => (z * 12) / hills.survey.apart);
    expect(drawn(zooms[0] as number).lines).toBe(0);
    expect(drawn(zooms[1] as number).lines).toBe(1);
    expect(drawn(zooms[2] as number)).toEqual({ lines: 2, ink: CONTOUR.strong.ink });
  });
});

describe("hachures", () => {
  it("run downhill on the land, and only where it is steep", () => {
    const steep: number[] = [];
    const usual: number[] = [];
    for (const { ground, survey } of surveys) {
      const strokes = strokesOf(survey.hachures);
      const down = strokes.filter(
        ([x, y, ex, ey]) => heightAt(ground, { x, y }) > heightAt(ground, { x: ex, y: ey }),
      );
      expect(down.length).toBeGreaterThanOrEqual(strokes.length * 0.97);
      for (const [, , ex, ey] of strokes)
        expect(Math.hypot(ex, ey)).toBeLessThan(shoreAt(ground, Math.atan2(ey, ex)));
      if (strokes.length === 0) continue;
      const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;
      steep.push(mean(strokes.map(([x, y]) => slope(ground, x, y))));
      usual.push(
        mean(
          survey.contours.flatMap((c) => pointsOf(c.points).map((p) => slope(ground, p.x, p.y))),
        ),
      );
    }
    steep.forEach((s, i) => {
      expect(s).toBeGreaterThan(usual[i] as number);
    });
  });

  it("are thick on bare rock and all but missing in a marsh", () => {
    const marsh = surveyOf(groundOf(some[8] as (typeof some)[0], "marsh"));
    expect(rocky.hachures.length).toBeGreaterThan(400);
    expect(marsh.hachures.length).toBeLessThan(rocky.hachures.length / 20);
  });

  it("give way to whatever else is drawn there, and so does the height of the summit", () => {
    const hills = hillsOf(groundOf(some[8] as (typeof some)[0], "rock"));
    const { summit, hachures } = hills.survey;
    const count = () => (hills.strokes as unknown as FakePath).ops.length;
    const spots = () => {
      const { ctx, log } = fakeCanvas();
      drawSpot(ctx, hills, "#fff", 1);
      return log.filter((l) => l.startsWith("fillText(")).map((l) => l.split(",")[0]);
    };
    keepClear(hills, []);
    const all = count();
    const kept = hills.strokes;
    keepClear(hills, []);
    expect(hills.strokes).toBe(kept);
    expect(spots()).toEqual([`fillText(${Math.round(summit.high)}`]);

    const [x, y] = hachures as [number, number];
    keepClear(hills, [{ x, y, r: 30 }]);
    expect(count()).toBeLessThan(all);
    expect(count()).toBeGreaterThan(0);
    keepClear(hills, [{ ...summit, r: 5 }]);
    expect(spots()).toEqual([]);
  });

  it("wait until they can be made out, as the height does", () => {
    const hills = hillsOf(groundOf(some[8] as (typeof some)[0], "rock"));
    keepClear(hills, []);
    const marks = (zoom: number) => {
      const { ctx, log } = fakeCanvas();
      drawHachures(ctx, hills, 1 / zoom);
      drawSpot(ctx, hills, "#fff", 1 / zoom);
      return log.length;
    };
    expect(marks(Math.min(HACHURE.zoom[0], SPOT.zoom[0]))).toBe(0);
    expect(marks(1)).toBeGreaterThan(0);
  });
});

describe("the summit", () => {
  it("is where the land is highest", () => {
    for (const { ground, survey } of surveys) {
      const { summit, contours } = survey;
      expect(summit.high).toBeCloseTo(heightAt(ground, summit));
      const most = Math.max(
        ...contours.flatMap((c) => pointsOf(c.points).map((p) => heightAt(ground, p))),
      );
      expect(summit.high).toBeGreaterThanOrEqual(most * 0.99);
    }
  });
});

describe("hills on the chart", () => {
  beforeAll(() =>
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => fakeCanvas().ctx;
      },
    ),
  );

  /** A chart that is looked at from close by, and what it writes down each time it is drawn. */
  const close = () => {
    const game = newGame("hills");
    const home = game.world.islands[game.home] as { x: number; y: number };
    const art = prepareChart(game.world);
    const draw = (zoom = 0.8) => {
      const { ctx, log } = fakeCanvas();
      const camera = { x: home.x, y: home.y, zoom, width: 1280, height: 800 };
      drawChart(ctx, art, { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 });
      return log;
    };
    return { game, art, draw };
  };

  it("are worked out only for land that is seen and near enough", () => {
    const { game, art, draw } = close();
    const done = () => art.islands.filter((i) => i.hills).map((i) => i.island);
    draw(0.05);
    expect(done()).toEqual([]);
    draw();
    expect(done().length).toBeGreaterThan(0);
    expect(done().every((i) => i.seen)).toBe(true);
    expect(done().length).toBeLessThan(game.world.islands.length / 4);
  });

  it("make room as soon as a place to work is found or an island is taken", () => {
    const { game, art, draw } = close();
    const [island] = emptyIslands(game).filter((i) => i.id !== game.home);
    const site = game.world.sites.find((s) => s.island === island?.id);
    if (!island || !site) throw new Error("nowhere to look");
    // Beside home, where it is in view.
    Object.assign(island, { x: game.ship.x + 350, y: game.ship.y, seen: true });
    for (const s of game.world.sites) s.known = false;
    const cleared = () => {
      for (let i = 0; i < 6; i++) draw();
      return art.islands.find((i) => i.island === island)?.hills?.key;
    };
    const wild = cleared();
    expect(cleared()).toBe(wild);
    site.known = true;
    const found = cleared();
    expect(found).not.toBe(wild);
    hold(game, island.id);
    expect(cleared()).not.toBe(found);
  });
});
