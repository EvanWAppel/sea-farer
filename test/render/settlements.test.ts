import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DRAWING, SETTLEMENT } from "../../src/content/drawing";
import { BUILDING_IDS } from "../../src/content/holdings";
import type { Camera } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import {
  drawSettlement,
  drawSettlements,
  PART_KINDS,
  type Part,
  partsOf,
  settlementPicture,
  settlementSpot,
} from "../../src/render/settlements";
import type { Game } from "../../src/sim/game";
import { dist, polar, TAU, wrap } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { coastRadius } from "../../src/sim/world";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { emptyIslands, hold } from "../helpers/holdings";
import { opsOf, painted, pointsOf, strongest } from "../helpers/pictures";
import { addSite, bareGame } from "../helpers/upkeep";

const CLOSE = DRAWING.zoom.full * 2;
const built = (...kinds: Part["kind"][]): Part[] => kinds.map((kind) => ({ kind, done: true }));

/** An island of the player's, seen, with these buildings up and perhaps one going up. */
function scene(
  buildings = [...BUILDING_IDS],
  building: (typeof BUILDING_IDS)[number] | null = null,
) {
  const game = bareGame("settled");
  const [island] = emptyIslands(game);
  if (!island) throw new Error("no islands");
  island.seen = true;
  const holding = hold(game, island.id, {
    buildings,
    building: building && { id: building, ready: game.tick + ticksIn(1) },
  });
  return { game, island, holding };
}

const view = (at: { x: number; y: number }, zoom = CLOSE): Camera => ({
  x: at.x,
  y: at.y,
  zoom,
  width: 1280,
  height: 800,
});

function drawn(game: Game, camera: Camera): string[] {
  const { ctx, log } = fakeCanvas();
  drawSettlements(ctx, game, camera, 1 / camera.zoom);
  return log;
}

describe("buildings drawn on the islands you hold", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("has a drawing for every building there is", () => {
    expect([...PART_KINDS].sort()).toEqual([...BUILDING_IDS].sort());
    expect(Object.keys(SETTLEMENT.slots).sort()).toEqual([...BUILDING_IDS].sort());
  });

  it("gives every building a place of its own, clear of the others", () => {
    const slots = Object.entries(SETTLEMENT.slots);
    for (const [a, [ax, ay]] of slots)
      for (const [b, [bx, by]] of slots)
        if (a < b) expect(Math.hypot(ax - bx, ay - by), `${a} and ${b}`).toBeGreaterThan(1);
  });

  it("draws each building its own way, and half built another way again", () => {
    const { island } = scene();
    const pictures = PART_KINDS.flatMap((kind) =>
      [true, false].map((done) => opsOf(settlementPicture(island, [{ kind, done }])).join("|")),
    );
    expect(new Set(pictures).size).toBe(PART_KINDS.length * 2);
    for (const ops of pictures) expect(ops.length).toBeGreaterThan(200);
  });

  it("gives each building its own place, so that a new one moves none of the others", () => {
    const { island } = scene();
    const alone = opsOf(settlementPicture(island, built("storehouse")));
    const more = opsOf(settlementPicture(island, built("fort", "storehouse", "hall")));
    expect(more.length).toBeGreaterThan(alone.length);
    for (const ops of alone) expect(more).toContain(ops);
  });

  it("draws the same thing whatever order the parts come in, every time", () => {
    const { island } = scene();
    const parts = built("yard", "harbour", "fort", "workshop");
    const first = opsOf(settlementPicture(island, parts));
    expect(opsOf(settlementPicture(island, parts))).toEqual(first);
    expect(opsOf(settlementPicture({ ...island }, [...parts].reverse()))).toEqual(first);
  });

  it("stands at a spot on the coast that is the island's own", () => {
    const { game } = scene();
    const islands = emptyIslands(game).slice(0, 30);
    const spots = islands.map((island) => settlementSpot(island));
    expect(spots).toEqual(islands.map((island) => settlementSpot({ ...island })));
    expect(new Set(spots.map((a) => a.toFixed(3))).size).toBeGreaterThan(20);
    for (const angle of spots)
      expect(Math.abs(wrap(angle - Math.PI / 2))).toBeGreaterThanOrEqual(SETTLEMENT.name * TAU);
  });

  it("keeps to the coast, about the spot", () => {
    const { island } = scene();
    const angle = settlementSpot(island);
    const spot = polar(angle, coastRadius(island, angle));
    const size = SETTLEMENT.size.max;
    for (const [x, y] of pointsOf(settlementPicture(island, built(...PART_KINDS))))
      expect(dist({ x, y }, spot)).toBeLessThan(size * 6);
  });

  it("keeps away from places to work, where there is room", () => {
    const { game, island } = scene();
    const alone = settlementSpot(island);
    addSite(game, island.id, "timber");
    const site = game.world.sites.at(-1);
    if (!site) throw new Error("no site");
    const shore = polar(alone, coastRadius(island, alone));
    Object.assign(site, { x: island.x + shore.x, y: island.y + shore.y });
    const moved = settlementSpot(island, game.world.sites);
    expect(moved).not.toBe(alone);
    const there = polar(moved, coastRadius(island, moved));
    expect(dist(there, shore)).toBeGreaterThan(SETTLEMENT.size.min * 2);
    // Whether anybody knows the site is there or not: a settlement mustn't move when one is found.
    site.known = false;
    expect(settlementSpot(island, game.world.sites)).toBe(moved);
  });

  it("reads what is built and what is going up from the holding", () => {
    const { holding } = scene(["fort", "yard"], "hall");
    expect(partsOf(holding)).toEqual([
      { kind: "fort", done: true },
      { kind: "yard", done: true },
      { kind: "hall", done: false },
    ]);
  });

  it("draws them on the chart's islands, and one more when one is going up", () => {
    const { game, island, holding } = scene(["storehouse"]);
    const one = drawn(game, view(island));
    expect(painted(one)).toBeGreaterThan(0);
    holding.building = { id: "fort", ready: game.tick + ticksIn(1) };
    const going = drawn(game, view(island));
    expect(painted(going)).toBeGreaterThan(painted(one));
    holding.buildings.push("fort");
    holding.building = null;
    expect(drawn(game, view(island))).not.toEqual(going);
  });

  it("draws nothing where nothing is built", () => {
    const { game, island } = scene([]);
    expect(drawn(game, view(island))).toEqual([]);
  });

  it("draws nothing on an island nobody has seen, or one that isn't yours", () => {
    const { game, island } = scene();
    island.seen = false;
    expect(drawn(game, view(island))).toEqual([]);
    island.seen = true;
    game.holdings = [];
    expect(drawn(game, view(island))).toEqual([]);
  });

  it("draws nothing below the zoom drawings start at, and comes in above it", () => {
    const { game, island } = scene();
    const { from, full } = DRAWING.zoom;
    expect(drawn(game, view(island, from * 0.99))).toEqual([]);
    const faint = strongest(drawn(game, view(island, (from + full) / 2)));
    expect(faint).toBeGreaterThan(0);
    expect(faint).toBeLessThan(strongest(drawn(game, view(island, full))));
  });

  it("draws nothing for an island that is off the screen", () => {
    const { game, island } = scene();
    const away = island.reach + (640 + 200) / CLOSE;
    expect(drawn(game, view({ x: island.x + away, y: island.y }))).toEqual([]);
  });

  it("draws the same thing every time, and after a save", () => {
    const { game, island } = scene(["harbour", "workshop"], "yard");
    const first = drawn(game, view(island));
    expect(drawn(game, view(island))).toEqual(first);
    expect(drawn(parseSave(writeSave(game)), view(island))).toEqual(first);
  });

  it("makes a settlement's shapes once, and again only when it changes", () => {
    let made = 0;
    class Counted extends FakePath {
      constructor() {
        super();
        made++;
      }
    }
    vi.stubGlobal("Path2D", Counted);
    const { game, island, holding } = scene(["harbour"]);
    drawn(game, view(island));
    const once = made;
    expect(once).toBeGreaterThan(0);
    drawn(game, view(island, CLOSE * 1.3));
    expect(made).toBe(once);
    holding.buildings.push("fort");
    drawn(game, view(island));
    expect(made).toBeGreaterThan(once);
    vi.stubGlobal("Path2D", FakePath);
  });

  it("draws one settlement where it is told to, as strongly as it is told to", () => {
    const { island } = scene();
    const { ctx, log } = fakeCanvas();
    drawSettlement(ctx, island, built("hall"), 1);
    expect(log).toContain(`translate(${island.x},${island.y})`);
    expect(painted(log)).toBeGreaterThan(0);
    const faint = fakeCanvas();
    drawSettlement(faint.ctx, island, built("hall"), 1, { alpha: 0.5 });
    expect(strongest(faint.log)).toBeCloseTo(strongest(log) / 2);
  });

  it("changes nothing in the game", () => {
    const { game, island } = scene(["harbour"], "fort");
    const before = structuredClone(game);
    drawn(game, view(island));
    expect(game).toEqual(before);
  });

  it("is on the chart, over the land", () => {
    const { game, island } = scene(["storehouse"]);
    Object.assign(game.ship, { x: island.x + island.reach + 100, y: island.y });
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, prepareChart(game.world), {
      camera: view(game.ship, 0.62),
      ship: game.ship,
      wake: [],
      boats: [],
      game,
      dpr: 1,
    });
    const ink = opsOf(settlementPicture(island, built("storehouse")))[2];
    const at = log.indexOf(`stroke(${ink})`);
    expect(at).toBeGreaterThan(-1);
    const land = log.findIndex((l) => l.startsWith("fill(") && l.includes("quadraticCurveTo"));
    expect(land).toBeGreaterThan(-1);
    expect(land).toBeLessThan(at);
  });
});
