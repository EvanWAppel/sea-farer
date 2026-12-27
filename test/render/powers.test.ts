import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ATTACK, HEARD } from "../../src/content/power-words";
import { POWER_IDS, type PowerId } from "../../src/content/powers";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { POWER_INK, RED } from "../../src/render/ink";
import { fleetsKnown, realmsSeen } from "../../src/render/powers";
import { drawStandards, signPath } from "../../src/render/signs";
import type { Game } from "../../src/sim/game";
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
    for (const id of [a, b, c]) give(game, "unmoored", id);
    expect(realmsSeen(game).regions[region]).toEqual(["unmoored"]);
    // One flag for each island, and one sign by the region's name.
    expect(signs(drawing(game, 1), "unmoored")).toBe(4);
    islandById(game.world, c).seen = false;
    expect(realmsSeen(game).regions[region]).toEqual([]);
    expect(signs(drawing(game, 1), "unmoored")).toBe(2);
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
        (l, i) => l === "setLineDash(5,5)" && log[i - 2]?.includes(POWER_INK.bureau),
      ).length;
    };
    expect(course()).toBe(1);
    islandById(game.world, to).seen = false;
    expect(course()).toBe(0);
    expect(signs(drawing(game, 1), "bureau")).toBe(1);
  });

  it("say whose attack is coming, when, how strong and what the odds are", () => {
    const { game, islands } = start();
    const holding = hold(game, islands[0], { garrison: 1 });
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 6, by: "attendants" };
    const text = drawing(game, 1).filter((l) => l.startsWith("fillText("));
    const name = islandById(game.world, islands[0]).name;
    expect(text.some((l) => l.includes(ATTACK.onChart(name, "the Attendants", 1.5)))).toBe(true);
    expect(text.some((l) => /6 strong, \d+% it holds/.test(l))).toBe(true);
    holding.raid = { lands: game.tick + ticksIn(1.5), strength: 6 };
    const raiders = drawing(game, 1).filter((l) => l.startsWith("fillText("));
    expect(raiders.some((l) => l.includes("strong"))).toBe(false);
  });
});
