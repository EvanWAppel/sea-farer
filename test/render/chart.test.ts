import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { type Game, newGame } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { bareGame, hold, islandsIn } from "../helpers/upkeep";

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

  it("tints a region once you control it, and not while an island there is in open unrest", () => {
    const { game, others } = holder();
    const clips = () => drawing(game, 0.62, 1).filter((l) => l.startsWith("clip(")).length;
    const before = clips();
    const last = hold(game, others[0] as number);
    expect(clips()).toBe(before + 1);
    last.stage = "unrest";
    expect(clips()).toBe(before);
  });
});
