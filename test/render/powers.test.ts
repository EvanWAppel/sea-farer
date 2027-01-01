import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ATTACK, HEARD } from "../../src/content/power-words";
import { POWER_IDS, type PowerId } from "../../src/content/powers";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { POWER_INK, RED } from "../../src/render/ink";
import { courseOf, drawFleets, fleetsKnown, realmsSeen } from "../../src/render/powers";
import { drawStandards, signPath } from "../../src/render/signs";
import { isStraight } from "../../src/sim/depths";
import { placeOf } from "../../src/sim/fleets";
import type { Game } from "../../src/sim/game";
import { raidOdds } from "../../src/sim/raids";
import { regionOf } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { FakePath, fakeCanvas, marksIn } from "../helpers/canvas";
import { agreed } from "../helpers/dealings";
import { afloat, emptyRealm, give } from "../helpers/powers";
import { hold, islandsIn } from "../helpers/upkeep";

function drawing(game: Game, open: number): string[] {
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(game.ship, 0.62, open, 1280, 800),
    ship: game.ship,
    wake: [],
    boats: [],
    game,
    dpr: 1,
  });
  return log;
}

/** Islands of home's region, all seen and nobody's, and nothing else going on. */
function start() {
  const game = emptyRealm();
  game.world.sites = [];
  const region = regionOf(game, game.home);
  const islands = islandsIn(game, region);
  for (const id of islands) islandById(game.world, id).seen = true;
  const all = <T>(some: T[]) => some as [T, T, T, T, T, T, T];
  return { game, region, islands: all(islands) };
}
const signs = (log: string[], id: PowerId) => marksIn(log, POWER_INK[id]);
const inks = (log: string[], colour: string) =>
  log.filter((l) => l === `strokeStyle=${colour}`).length;

describe("the powers on the chart", () => {
  beforeAll(() => vi.stubGlobal("Path2D", FakePath));
  afterAll(() => vi.unstubAllGlobals());

  it("draws the remaining course of a sloop wholly outside the ocean", () => {
    const game = emptyRealm();
    const far = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 6);
    if (!far) throw Error("missing far shore");
    const leg = { from: game.home, to: far.id, left: game.tick - 100, lands: game.tick + 900 };
    const points = courseOf(game, leg, "deep");
    expect(points[0]).toEqual(placeOf(game, leg, "deep"));
    expect(points.at(-1)).toEqual(placeOf({ ...game, tick: leg.lands }, leg, "deep"));
    for (const [i, point] of points.entries()) {
      const next = points[i + 1];
      if (next) expect(isStraight(game.world, point, next, "deep")).toBe(true);
    }
  });

  it("have a sign and a colour each, none of them the player's", () => {
    expect(new Set(POWER_IDS.map(signPath)).size).toBe(POWER_IDS.length);
    // Without the colours, their flags are still not the same.
    const flags = POWER_IDS.map((by) => {
      const { ctx, log } = fakeCanvas();
      drawStandards(ctx, [{ by, x: 0, y: 0 }], 1);
      return log.filter((l) => !l.startsWith("fillStyle=")).join();
    });
    expect(new Set(flags).size).toBe(POWER_IDS.length);
    expect(new Set([RED, ...Object.values(POWER_INK)]).size).toBe(POWER_IDS.length + 1);
  });

  it.each([0, 1])("fly their sign over islands of theirs that have been seen (open %d)", (open) => {
    const { game, islands } = start();
    const [a, b] = islands;
    Object.assign(islandById(game.world, a), { x: game.ship.x + 200, y: game.ship.y });
    expect(signs(drawing(game, open), "bureau")).toBe(0);
    give(game, "bureau", a);
    expect(signs(drawing(game, open), "bureau")).toBe(1);
    expect(signs(drawing(game, open), "salvage")).toBe(0);
    islandById(game.world, b).seen = false;
    const without = drawing(game, open);
    give(game, "bureau", b);
    expect(drawing(game, open)).toEqual(without);
  });

  it("control a region once three islands there are known to be theirs", () => {
    const { game, region, islands } = start();
    const [a, b, c] = islands;
    // The crossings have numbers as well.
    const count = (log: string[], n: number) =>
      log.filter((l) => l.startsWith(`strokeText(${n},`)).length;
    const before = drawing(game, 1);
    for (const id of [a, b, c]) give(game, "unmoored", id);
    expect(realmsSeen(game).regions[region]).toEqual(["unmoored"]);
    // The counted standard and the region's seal. Only the count changes
    // when a third holding isn't known, and the seal goes away.
    const flags = (n: number) => {
      const log = drawing(game, 1);
      expect(count(log, n)).toBe(count(before, n) + 1);
      return signs(log, "unmoored");
    };
    expect(flags(3)).toBe(2);
    islandById(game.world, c).seen = false;
    expect(realmsSeen(game).regions[region]).toEqual([]);
    expect(flags(2)).toBe(1);
  });

  it("get a line round it, beside the player's if they share it", () => {
    const { game, region, islands } = start();
    for (const id of islands.slice(0, 3)) give(game, "salvage", id);
    const theirs = drawing(game, 1);
    expect(theirs).toContain(`fillStyle=${POWER_INK.salvage}`);
    expect(inks(theirs, POWER_INK.salvage)).toBeGreaterThan(0);
    for (const id of islands.slice(3, 6)) hold(game, id, { garrison: 3 });
    const shared = drawing(game, 1);
    expect(realmsSeen(game).regions[region]).toEqual(["salvage"]);
    expect(inks(shared, POWER_INK.salvage)).toBeGreaterThan(0);
    expect(inks(shared, RED)).toBeGreaterThan(inks(theirs, RED));
  });

  it("have their fleets marked if they are coming, close by, or a friend's", () => {
    const { game, islands } = start();
    const far = game.world.islands.filter(
      (i) => Math.hypot(i.x - game.ship.x, i.y - game.ship.y) > HEARD.fleets * 2,
    );
    const [from, to] = far as [(typeof far)[0], (typeof far)[0]];
    give(game, "bureau", from.id);
    const days = { left: game.tick, lands: game.tick + ticksIn(2) };
    afloat(game, { by: "bureau", why: "settle", to: to.id, from: from.id, ...days });
    expect(fleetsKnown(game)).toHaveLength(0);
    agreed(game, "bureau", { kind: "pact" });
    expect(fleetsKnown(game)).toHaveLength(1);
    agreed(game, "bureau", {});
    game.fleets = [];
    hold(game, islands[0]);
    afloat(game, { by: "bureau", why: "attack", to: islands[0], from: from.id, ...days });
    expect(fleetsKnown(game)).toHaveLength(1);
    game.fleets = [];
    afloat(game, { by: "bureau", why: "settle", to: islands[1], from: islands[0], ...days });
    expect(fleetsKnown(game)).toHaveLength(1);
  });

  it("don't give away where a fleet is going if the player has never seen the place", () => {
    const { game, islands } = start();
    const [from, to] = islands;
    const days = { left: game.tick, lands: game.tick + ticksIn(2) };
    afloat(game, { by: "bureau", why: "settle", to, from, ...days });
    const course = () => {
      const log = drawing(game, 1);
      return log.filter(
        (l, i) => l === "setLineDash(7,4)" && log[i - 2]?.includes(POWER_INK.bureau),
      ).length;
    };
    expect(course()).toBe(1);
    islandById(game.world, to).seen = false;
    expect(course()).toBe(0);
    expect(signs(drawing(game, 1), "bureau")).toBe(1);
  });

  it("have their fleets marked only as far off as word gets about", () => {
    const { game, islands } = start();
    const [from, to] = islands;
    const days = { left: game.tick, lands: game.tick + ticksIn(2) };
    afloat(game, { by: "bureau", why: "settle", to, from, ...days });
    const off = (times: number) => {
      const { x, y } = game.ship;
      Object.assign(islandById(game.world, game.home), { x, y });
      Object.assign(islandById(game.world, from), { x: x + HEARD.fleets * times, y });
      return fleetsKnown(game).length;
    };
    expect([off(0.95), off(1.05)]).toEqual([1, 0]);
  });

  it("have only as much of a fleet's course drawn as is on the screen", () => {
    const { ctx, log } = fakeCanvas();
    const { game, islands } = start();
    const [from, to] = islands;
    Object.assign(islandById(game.world, from), { x: game.ship.x - 9000, y: game.ship.y });
    Object.assign(islandById(game.world, to), {
      x: game.ship.x + 9000,
      y: game.ship.y,
      seen: true,
    });
    const lands = game.tick + ticksIn(2);
    afloat(game, { by: "bureau", why: "patrol", from, to, left: game.tick - ticksIn(2), lands });
    drawFleets(ctx, game, viewFor(game.ship, 0.62, 0, 1280, 800), []);
    const lines = log.filter((l) => l.startsWith("moveTo("));
    expect(lines.length).toBeGreaterThan(0);
    // Of twelve.
    expect(lines.length).toBeLessThan(6);
  });

  it("have flags that change hands, even while the chart stands still", () => {
    const picture = fakeCanvas();
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => picture.ctx;
      },
    );
    const { game, islands } = start();
    const art = prepareChart(game.world);
    const frame = () => {
      const { ctx, log } = fakeCanvas();
      const camera = viewFor(game.ship, 0.62, 1, 1280, 800);
      drawChart(ctx, art, { camera, ship: game.ship, wake: [], boats: [], game, dpr: 1 });
      return log;
    };
    give(game, "bureau", islands[0]);
    for (let i = 0; i < 6; i++) frame();
    give(game, "salvage", islands[0]);
    expect(signs(frame(), "salvage")).toBe(1);
  });

  it("have a flag on a harbour of theirs instead of its mark", () => {
    const { game, islands } = start();
    const port = game.world.ports[0];
    if (!port) throw new Error("no port");
    port.island = islands[0];
    const marks = () => drawing(game, 1).filter((l) => l === "scale(0.8,0.8)").length;
    const before = marks();
    give(game, "bureau", islands[0]);
    expect(marks()).toBe(before - 1);
  });

  it("don't have two attacks written over each other", () => {
    const { game, islands } = start();
    const { x, y } = islandById(game.world, islands[0]);
    islands.slice(0, 3).forEach((id, i) => {
      Object.assign(islandById(game.world, id), { x: x + i * 20, y: y + i * 20 });
      const lands = game.tick + ticksIn(1.5);
      hold(game, id, { garrison: 1 }).raid = { lands, strength: 6, by: "attendants" };
    });
    const levels = drawing(game, 1)
      .filter((l) => l.startsWith("fillText(") && /Attendants|it holds/.test(l))
      .map((l) => Number(l.slice(0, -1).split(",").at(-1)))
      .sort((a, b) => a - b);
    expect(levels).toHaveLength(6);
    levels.slice(1).forEach((level, i) => {
      expect(level - (levels[i] as number)).toBeGreaterThanOrEqual(13.9);
    });
  });

  it("don't have an attack moved that is in nobody's way", () => {
    const { game, islands } = start();
    const at = () =>
      drawing(game, 1).filter((l) => l.startsWith("fillText(") && l.includes("it holds"));
    const lands = game.tick + ticksIn(1.5);
    const raid = { lands, strength: 6, by: "attendants" } as const;
    const { x, y } = islandById(game.world, islands[0]);
    Object.assign(islandById(game.world, islands[1]), { x, y: y + 4000 });
    hold(game, islands[0], { garrison: 1 }).raid = raid;
    const alone = at();
    // The one further down is there first.
    game.holdings = [];
    hold(game, islands[1], { garrison: 1 }).raid = raid;
    hold(game, islands[0], { garrison: 1 }).raid = raid;
    expect(at()).toContain(alone[0]);
  });

  it("say whose attack is coming, when, how strong and what the odds are", () => {
    const { game, islands } = start();
    const holding = hold(game, islands[0], { garrison: 1 });
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 6, by: "attendants" };
    const text = drawing(game, 1).filter((l) => l.startsWith("fillText("));
    const name = islandById(game.world, islands[0]).name;
    expect(text.some((l) => l.includes(ATTACK.onChart(name, "the Attendants", 1.5)))).toBe(true);
    // The chance that it holds, and not that they get it.
    const holds = Math.round(raidOdds(game, holding, holding.raid) * 100);
    expect(holds).not.toBe(50);
    expect(text.some((l) => l.includes(ATTACK.oddsOnChart(6, holds)))).toBe(true);
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 6 };
    const raiders = drawing(game, 1).filter((l) => l.startsWith("fillText("));
    expect(raiders.some((l) => l.includes("strong"))).toBe(false);
  });
});
