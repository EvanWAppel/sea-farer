import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { SHELF } from "../../src/content/tuning";
import { viewFor } from "../../src/render/camera";
import { drawCaptains, drawRoutes } from "../../src/render/captains";
import { drawChart, prepareChart } from "../../src/render/chart";
import { RED } from "../../src/render/ink";
import type { Game } from "../../src/sim/game";
import { type Boat, type Captain, ticksIn } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { alongside } from "../helpers/captains";
import { anchorHome } from "../helpers/game";
import { archipelago, commission } from "../helpers/routes";

/** What is drawn, with the player's ship at home. `open` is 1 for the whole chart. */
function drawing(game: Game, open: number, boats: Boat[] = []): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, 0.62, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats,
    game,
    dpr: 1,
  });
  return log;
}

function start() {
  const { game, islands } = archipelago(2);
  anchorHome(game);
  return { game, islands: islands as [number, number] };
}
const sail = (game: Game, captain: Captain, to: number) => {
  const leg = { from: captain.island, left: game.tick, lands: game.tick + ticksIn(2) };
  Object.assign(captain, { island: to, leg });
};
const names = (log: string[], name: string) =>
  log.filter((l) => l.startsWith(`fillText(${name},`)).length;
/** The line of a course has long and short strokes, unlike a fleet's. */
const courses = (log: string[]) => log.filter((l) => l === "setLineDash(10,4,2,4)").length;
/** What a selling route adds: a cross stroke for each step of the way. */
const lines = (log: string[]) => log.filter((l) => l.startsWith("moveTo(")).length;

describe("captains on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("are marked where they are, in the player's colour, by name if there is room", () => {
    const { game } = start();
    const without = drawing(game, 1);
    commission(game, game.home, { name: "Ada Quill" });
    const log = drawing(game, 1);
    expect(names(log, "Ada Quill")).toBe(0);
    expect(names(drawing(game, 0), "Ada Quill")).toBe(1);
    const reds = (l: string[]) => l.filter((x) => x === `fillStyle=${RED}`).length;
    expect(reds(log)).toBeGreaterThan(reds(without));
    expect(courses(log)).toBe(0);
  });

  it("stand side by side when they are in the same place", () => {
    const { game } = start();
    for (const name of ["Ada", "Bo", "Cass"]) commission(game, game.home, { name });
    const spots = drawing(game, 0).filter((l) => /^fillText\((Ada|Bo|Cass),/.test(l));
    expect(new Set(spots.map((l) => l.replace(/^fillText\(\w+,/, ""))).size).toBe(3);
  });

  it("share one mark with a number on the whole chart, smaller than near by", () => {
    const { game, islands } = start();
    const scales = (open: number, size: number) =>
      drawing(game, open).filter((l) => l === `scale(${size},${size})`).length;
    // The player's flags are drawn at the same two sizes.
    const [near, whole] = [scales(0, 1), scales(1, 0.72)];
    const marks = (open: number, size: number) => scales(open, size) - (size === 1 ? near : whole);
    const before = drawing(game, 1);
    const digits = (log: string[]) => log.filter((l) => /^fillText\(\d,/.test(l)).length;
    // Twelve crossings and one counted pennant for the two holdings.
    expect(digits(before)).toBe(13);
    expect(names(before, "2")).toBe(3);
    expect(names(before, "3")).toBe(2);
    for (let i = 0; i < 3; i++) commission(game, game.home);
    expect(marks(0, 1)).toBe(3);
    expect(marks(1, 0.72)).toBe(1);
    expect(names(drawing(game, 1), "3") - names(before, "3")).toBe(1);
    // Alone somewhere, or at sea, there is nothing to count.
    commission(game, islands[0]);
    sail(game, commission(game, game.home), islands[0]);
    expect(marks(1, 0.72)).toBe(3);
    expect(digits(drawing(game, 1)) - digits(before)).toBe(1);
  });

  it("have no line when they are the escort in sight", () => {
    const { game, islands } = start();
    const escort = commission(game, game.home, { order: { kind: "escort" } });
    const boat = alongside(game, escort);
    sail(game, escort, islands[0]);
    expect(courses(drawing(game, 0, []))).toBe(1);
    expect(courses(drawing(game, 0, [boat]))).toBe(0);
    // Anybody else in sight is going somewhere.
    escort.order = null;
    expect(courses(drawing(game, 0, [boat]))).toBe(1);
  });

  it("have a line to where they are going, near by and on the whole chart", () => {
    const { game, islands } = start();
    const captain = commission(game, game.home, { name: "Ada" });
    sail(game, captain, islands[0]);
    expect(courses(drawing(game, 0))).toBe(1);
    expect(courses(drawing(game, 1))).toBe(1);
    // Along a selling run there is a line already, and only the point at the end is added.
    captain.order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: game.home,
      to: islands[0],
    };
    expect(courses(drawing(game, 0))).toBe(1);
    expect(courses(drawing(game, 1))).toBe(0);
    captain.order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: islands[0],
      to: islands[1],
    };
    expect(courses(drawing(game, 1))).toBe(1);
  });

  it("have each selling route drawn on the whole chart, once, and only there", () => {
    const { game, islands } = start();
    const captain = commission(game, game.home);
    const without = drawing(game, 1);
    const near = drawing(game, 0);
    captain.order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: game.home,
      to: islands[0],
    };
    const log = drawing(game, 1);
    const one = lines(log) - lines(without);
    expect(one).toBeGreaterThan(5);
    expect(drawing(game, 0)).toEqual(near);
    // Two on the same run share a line, and another run has one of its own.
    const mate = commission(game, game.home);
    const idle = lines(drawing(game, 1));
    mate.order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: islands[0],
      to: game.home,
    };
    expect(lines(drawing(game, 1))).toBe(idle);
    mate.order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: game.home,
      to: islands[1],
    };
    expect(lines(drawing(game, 1))).toBe(idle + one);
  });

  it("takes courses and selling runs round the ocean and separates different ratings", () => {
    const { game } = start();
    const far = game.world.islands.find(
      (i) =>
        game.world.regions[i.region]?.ring === "rim" &&
        game.world.regions[i.region]?.difficulty === 3,
    );
    if (!far) throw Error("no third sea");
    const order = {
      kind: "supply",
      market: { sell: "timber", budget: 0 },
      from: game.home,
      to: far.id,
    } as const;
    const captain = commission(game, game.home, { order }, { kind: "brig" });
    sail(game, captain, far.id);
    const camera = viewFor(game.ship, 1, 1, 1280, 800);
    const path = (run: boolean) => {
      const { ctx, log } = fakeCanvas();
      if (run) drawRoutes(ctx, game, camera);
      else drawCaptains(ctx, game, camera, [], false);
      return log.slice(0, log.indexOf("stroke()")).filter((l) => l.startsWith("lineTo("));
    };
    const run = path(true);
    for (const points of [run, path(false)]) {
      expect(points.length).toBeGreaterThan(1);
      for (const line of points) {
        const [x, y] = line.slice(7, -1).split(",").map(Number) as [number, number];
        expect(Math.hypot(x - 640, y - 400)).toBeGreaterThan(SHELF.ocean.outer * camera.zoom);
      }
    }
    commission(game, game.home, { order }, { kind: "brig", drive: "steam" });
    expect(path(true)).toHaveLength(2 * run.length);
  });

  it("are a boat when they are in sight, with their own name beside it and no mark as well", () => {
    const { game } = start();
    const captain = commission(game, game.home, { name: "Ada Quill", order: { kind: "escort" } });
    const boat = alongside(game, captain);
    const log = drawing(game, 0, [boat]);
    expect(names(log, "Ada Quill")).toBe(1);
    expect(names(log, boat.name)).toBe(0);
    // Whose they are is flown over the boat, however far off it is.
    const reds = (l: string[]) => l.filter((x) => x === `fillStyle=${RED}`).length;
    const { captain: _, ...stranger } = boat;
    game.captains = [];
    expect(reds(log)).toBeGreaterThan(reds(drawing(game, 0, [stranger])));
  });
});
