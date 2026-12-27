import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { type Game, newGame } from "../../src/sim/game";

/** A path that remembers how it was drawn, so two charts can be compared without a browser. */
class FakePath {
  ops: string[] = [];
}
for (const name of ["moveTo", "lineTo", "quadraticCurveTo", "closePath"])
  Object.assign(FakePath.prototype, {
    [name](this: FakePath, ...args: number[]) {
      this.ops.push(`${name}(${args})`);
    },
  });

const show = (v: unknown) => (v instanceof FakePath ? v.ops.join(";") : String(v));

/** Everything drawn for one view of a game, in order. */
function drawing(game: Game, zoom: number, open: number): string[] {
  const log: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (_, name) =>
      name === "createRadialGradient"
        ? (...at: number[]) => ({ addColorStop: (...c: unknown[]) => log.push(`stop ${at} ${c}`) })
        : (...args: unknown[]) => log.push(`${String(name)}(${args.map(show)})`),
    set: (_, name, value) => {
      if (typeof value !== "object") log.push(`${String(name)}=${value}`);
      return true;
    },
  });
  drawChart(ctx as unknown as CanvasRenderingContext2D, prepareChart(game.world), {
    camera: viewFor(game.ship, zoom, open, 1280, 800),
    ship: game.ship,
    wake: [],
    game,
    dpr: 1,
  });
  return log;
}

describe("the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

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
    return game;
  };

  it.each(VIEWS)("gives nothing away about what hasn't been seen (zoom %d, open %d)", (...view) => {
    const game = unseen();
    const known = structuredClone(game);
    known.world.islands = known.world.islands.filter((i) => i.seen);
    known.world.sites = known.world.sites.filter((s) => s.known);
    expect(game.world.islands.length - known.world.islands.length).toBeGreaterThan(150);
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
});
