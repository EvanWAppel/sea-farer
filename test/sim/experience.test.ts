import { describe, expect, it } from "vitest";
import { EVENT_IDS, EVENTS, type EventId } from "../../src/content/events";
import { LEVELS } from "../../src/content/levels";
import { LANDMARK_IDS, type LandmarkId } from "../../src/content/tales";
import { gain, levelAt, levelOf, progressOf, TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { type Game, newGame, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { takeIsland } from "../../src/sim/holdings";
import { controlled } from "../../src/sim/regions";
import { parseSave, writeSave } from "../../src/sim/save";
import { wayOut } from "../../src/sim/tales";
import { islandById } from "../../src/sim/world";
import { bringAbout } from "../helpers/events";
import {
  anchorAt,
  anchorBy,
  calmWind,
  gameAt,
  ofType,
  openSea,
  run,
  siteOf,
} from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const { earns, from } = LEVELS;

/** A game in which everything in sight has been seen, so that only what a test does earns anything. */
function settled<T extends Game>(game: T): T {
  run(game, 30);
  game.xp = 0;
  return game;
}

describe("the player's level", () => {
  it("goes from 1 to 12, each further off than the last, and roughly as much again each time", () => {
    expect(from).toHaveLength(12);
    expect(TOP_LEVEL).toBe(12);
    expect(from[0]).toBe(0);
    const gaps = from.slice(1).map((at, i) => at - (from[i] as number));
    for (const [i, gap] of gaps.entries()) {
      expect(gap).toBeGreaterThan(0);
      if (i === 0) continue;
      const grows = gap / (gaps[i - 1] as number);
      expect(grows, `level ${i + 2}`).toBeGreaterThan(1.2);
      expect(grows, `level ${i + 2}`).toBeLessThan(2);
    }
  });

  it("is read from the experience, and from nothing else", () => {
    for (let level = 1; level <= TOP_LEVEL; level++) {
      expect(levelAt(xpFor(level))).toBe(level);
      expect(levelOf({ xp: xpFor(level) + 0.5 })).toBe(level);
      if (level > 1) expect(levelAt(xpFor(level) - 0.001)).toBe(level - 1);
    }
    expect(levelAt(1e9)).toBe(TOP_LEVEL);
    expect(() => xpFor(0)).toThrow();
    expect(() => xpFor(TOP_LEVEL + 1)).toThrow();
  });

  it("starts at 1 with nothing, in a new game, for all there is to see from home", () => {
    const game = newGame("green");
    expect([game.xp, levelOf(game)]).toEqual([0, 1]);
    expect(findFault(game)).toBeNull();
  });

  it("says how far through a level somebody is, and stops at the top", () => {
    expect(progressOf({ xp: 0 })).toBe(0);
    expect(progressOf({ xp: (xpFor(2) + xpFor(3)) / 2 })).toBeCloseTo(0.5);
    expect(progressOf({ xp: xpFor(5) })).toBe(0);
    expect(progressOf({ xp: xpFor(TOP_LEVEL) })).toBe(1);
    expect(progressOf({ xp: 1e9 })).toBe(1);
  });

  it("is said when it is reached, once for every level on the way", () => {
    const game = { xp: 0 };
    expect(gain(game, xpFor(2) - 1)).toEqual([]);
    expect(gain(game, 1)).toEqual([{ type: "level", level: 2 }]);
    expect(gain(game, 1)).toEqual([]);
    expect(gain(game, xpFor(5))).toEqual([3, 4, 5].map((level) => ({ type: "level", level })));
    expect(gain(game, 1e9)).toHaveLength(TOP_LEVEL - 5);
    expect(gain(game, 1e9)).toEqual([]);
    expect(gain(game, 0)).toEqual([]);
  });

  it("is saved with the game, to the fraction", () => {
    const game = newGame("saved");
    game.xp = 1234.5678;
    expect(parseSave(writeSave(game)).xp).toBe(1234.5678);
  });
});

describe("experience is earned by", () => {
  it("sailing, by the distance, and by nothing at anchor", () => {
    const game = settled(calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4))));
    game.world.slack = 0; // No cross current bending the track while the ship gets under way.
    const begun = { x: game.ship.x, y: game.ship.y };
    run(game, 600, [{ type: "sail", set: 2 }]);
    const sailed = dist(begun, game.ship);
    expect(sailed).toBeGreaterThan(500);
    // It held its course, so the way it went is as far as it got.
    expect(LEVELS.mile).toBe(1000);
    expect(game.xp).toBeCloseTo((sailed / LEVELS.mile) * earns.sailed, 3);
    const had = game.xp;
    run(game, 1, [{ type: "anchor", down: true }]);
    run(game, 300);
    expect(game.xp).toBeCloseTo(had, 2);
  });

  it("an island seen for the first time, and a place found, once each", () => {
    const game = newGame("sights");
    const site = siteOf(game, "timber");
    anchorAt(game, site);
    settled(game);
    // The nearest land, which is in sight from anywhere there is something to gather.
    const far = (i: { x: number; y: number; reach: number }) => dist(i, game.ship) - i.reach;
    const [land] = game.world.islands.toSorted((a, b) => far(a) - far(b));
    if (!land?.seen) throw new Error("nothing in sight");
    land.seen = false;
    run(game, 30);
    expect(game.xp).toBe(earns.sighted);
    site.known = false;
    run(game, 30);
    expect(game.xp).toBe(earns.sighted + earns.found);
    run(game, 60);
    expect(game.xp).toBe(earns.sighted + earns.found);
  });

  it("a landmark, when its card has been read", () => {
    const game = settled(newGame("landmark"));
    const island = emptyIslands(game).at(-3);
    const id = LANDMARK_IDS[0] as LandmarkId;
    if (!island) throw new Error("no empty islands");
    anchorBy(game, island);
    settled(game);
    Object.assign(game, { region: island.region, work: null });
    game.world.landmarks = [{ id, island: island.id, told: false }];
    game.tale = { id };
    const events = obey(game, { type: "choose", choice: 0 });
    expect(ofType(events, "told")).toHaveLength(1);
    expect(game.xp).toBe(earns.found);
  });

  it("no card but a landmark's: what only happens is found by nobody", () => {
    const tried: EventId[] = [];
    for (const id of EVENT_IDS) {
      const choice = wayOut(EVENTS[id]);
      if (choice === null) continue;
      const game = bringAbout(id);
      game.xp = 0;
      game.tale = { id };
      const events = obey(game, { type: "choose", choice });
      expect(ofType(events, "told"), id).toHaveLength(1);
      expect(game.xp, id).toBe(0);
      tried.push(id);
    }
    expect(tried.length).toBeGreaterThan(10);
    // Whatever a card gives, it isn't experience.
    const bottle = bringAbout("bottle");
    bottle.xp = 0;
    bottle.tale = { id: "bottle" };
    expect(ofType(obey(bottle, { type: "choose", choice: 0 }), "told")).toHaveLength(1);
    expect(bottle.xp).toBe(0);
  });

  it("goods gathered, by the load", () => {
    const game = newGame("gathering");
    anchorAt(game, siteOf(game, "timber"));
    // By day it sees farther, and there is always something to find near home.
    for (const thing of game.world.islands) thing.seen = true;
    for (const site of game.world.sites) site.known = true;
    settled(game);
    const had = game.ship.hold.timber;
    run(game, 1500, [{ type: "work", on: true }]);
    const loads = game.ship.hold.timber - had;
    expect(loads).toBeGreaterThan(2);
    expect(game.xp).toBeCloseTo(loads * earns.gathered, 6);
  });

  it("goods sold, by the coin they fetched", () => {
    const { game } = gameInPort();
    settled(game);
    game.ship.hold.timber = 20;
    const [sold] = ofType(obey(game, { type: "sell", good: "timber", amount: 20 }), "sold");
    expect(sold?.coin).toBeGreaterThan(0);
    expect(game.xp).toBeCloseTo((sold?.coin ?? 0) * earns.sold, 6);
    // Buying earns nothing.
    const had = game.xp;
    obey(game, { type: "buy", good: "timber", amount: 3 });
    expect(game.xp).toBe(had);
  });

  it("an island claimed, and a region taken with it", () => {
    const game = settled(newGame("borders"));
    const { region } = islandById(game.world, game.home);
    const [a, b] = emptyIslands(game).filter((i) => i.region === region);
    if (!a || !b) throw new Error("not enough islands by home");
    expect(ofType(takeIsland(game, a.id, "force"), "region-won")).toEqual([]);
    expect(game.xp).toBe(earns.claimed);
    expect(controlled(game)[region]).toBe(false);
    expect(ofType(takeIsland(game, b.id, "force"), "region-won")).toHaveLength(1);
    expect(game.xp).toBe(2 * earns.claimed + earns.region);
  });

  it("and says so in the same breath as what earned it", () => {
    const game = settled(newGame("borders"));
    const [island] = emptyIslands(game);
    if (!island) throw new Error("no empty islands");
    game.xp = xpFor(2) - 1;
    expect(takeIsland(game, island.id, "force")).toEqual([
      { type: "claimed", island: island.id, how: "force" },
      { type: "level", level: 2 },
    ]);
    // And from the game's own clock, when it is sailing that does it.
    const afloat = settled(calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4))));
    run(afloat, 300, [{ type: "sail", set: 2 }]);
    afloat.xp = xpFor(3) - 1e-9;
    expect(ofType(step(afloat, []), "level")).toEqual([{ type: "level", level: 3 }]);
  });

  it("everything the plan says, each worth something", () => {
    expect(Object.keys(earns).sort()).toEqual(
      [
        "claimed",
        "found",
        "gathered",
        "made",
        "region",
        "sailed",
        "sighted",
        "sold",
        "weathered",
        "won",
        "wonBy",
      ].sort(),
    );
    for (const worth of Object.values(earns)) expect(worth).toBeGreaterThan(0);
  });
});
