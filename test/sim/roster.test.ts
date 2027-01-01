import { describe, expect, it } from "vitest";
import { hasFought, hasSailed, hasWeathered, thinOut } from "../../src/sim/crews";
import { mostHands } from "../../src/sim/fittings";
import { takeShip } from "../../src/sim/fleet";
import { embark } from "../../src/sim/game";
import { rank, recordHarvest, syncRoster, validRoster } from "../../src/sim/roster";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "../helpers/game";
import { commission } from "../helpers/routes";
import { shipping } from "../helpers/shipping";

describe("flotilla books", () => {
  it("does not enlist duplicate hands from a hull copied from the flagship", () => {
    const { game, a, ship } = shipping();
    syncRoster(game);
    if (!game.ship.logbook) throw Error("Missing flagship log");
    ship.logbook = structuredClone(game.ship.logbook);
    const c = commission(game, a.island, { origin: a.island });
    syncRoster(game);
    expect(c.ship.logbook?.crew.every((p) => p.origin === a.island)).toBe(true);
    expect(ship.logbook?.crew).toEqual([]);
  });

  it("remembers an intermediate call even when landing and departing on the same tick", () => {
    const { game, a, b } = shipping();
    const c = commission(game, game.home);
    syncRoster(game);
    c.island = b.island;
    c.leg = { from: a.island, left: game.tick, lands: game.tick + 10 };
    syncRoster(game);
    expect(c.ship.logbook?.port).toBe(a.island);
  });

  it("rejects more crew records than there can be bunks", () => {
    const game = embark("Sounding");
    syncRoster(game);
    const log = game.ship.logbook;
    if (!log?.crew[0]) throw Error("Missing first hand");
    log.crew = Array(mostHands(game.ship) + 1).fill(log.crew[0]);
    expect(validRoster(game)).toBe(false);
  });

  it("doesn't give an ordinary ship an extra berth for a matching head count", () => {
    const g = embark("Sounding");
    g.ship.hands = mostHands(g.ship) + 1;
    syncRoster(g);
    expect(validRoster(g)).toBe(false);
  });

  it("gives every hand a repeatable name without rolling the game generator", () => {
    const { game, a } = shipping();
    const c = commission(game, a.island, { origin: a.island });
    const copy = structuredClone(game);
    const rng = game.rng.s;
    syncRoster(game);
    syncRoster(copy);
    expect(game).toEqual(copy);
    expect(game.rng.s).toBe(rng);
    expect(game.flotilla?.region).toBe(islandById(game.world, game.home).region);
    expect(game.ship.logbook?.port).toBe(game.home);
    expect(c.ship.logbook?.port).toBe(a.island);
    expect(c.ship.logbook?.crew.every((hand) => hand.origin === a.island)).toBe(true);
    const names = [
      game.flotilla?.captain.name,
      c.name,
      ...[game.ship, c.ship].flatMap((ship) => ship.logbook?.crew.map((h) => h.name) ?? []),
    ];
    expect(names.every(Boolean)).toBe(true);
    expect(new Set(names).size).toBe(2 + game.ship.hands + c.ship.hands);
    expect(validRoster(game)).toBe(true);
    syncRoster(game);
    expect(game).toEqual(copy);
  });

  it("credits only the active ship and its people while keeping the player and aggregate untouched", () => {
    const { game, a } = shipping();
    const c = commission(game, a.island);
    syncRoster(game);
    const player = game.xp;
    const standing = c.ship.xp;
    recordHarvest(game, c.ship);
    expect(c.ship.xp).toBe(standing);
    expect(c.xp).toBeGreaterThan(0);
    expect(c.ship.logbook?.crew.every((p) => p.xp > 0)).toBe(true);
    expect(c.ship.logbook?.xp).toBeGreaterThan(0);
    expect(game.flotilla?.xp).toBeGreaterThan(0);
    expect(game.flotilla?.captain.xp).toBe(0);
    expect(game.ship.logbook?.xp).toBe(0);
    expect(game.xp).toBe(player);
    const history = structuredClone(game);
    hasSailed(game.ship, 1000);
    hasFought(game.ship, true);
    hasWeathered(game.ship, 2);
    syncRoster(game);
    expect(game.ship.logbook?.xp).toBeGreaterThan(0);
    expect(game.flotilla?.captain.xp).toBeGreaterThan(0);
    expect(game.ship.logbook?.crew.every((p) => p.xp > 0)).toBe(true);
    expect(c).toEqual(history.captains[0]);
    expect(game.flotilla?.xp).toBeGreaterThan(history.flotilla?.xp ?? 0);
    const again = structuredClone(game);
    syncRoster(again);
    expect(again).toEqual(game);
    expect(rank(0)).toEqual({ level: 1, share: 0 });
    expect(rank(100).level).toBeGreaterThan(1);
    expect(rank(1e6).share).toBe(1);
  });

  it("retains ship experience at a crew loss and gives replacements a new start", () => {
    const game = embark("Muster");
    syncRoster(game);
    hasFought(game.ship, true);
    syncRoster(game);
    const previous = structuredClone(game.ship.logbook);
    thinOut(game.ship, game.ship.hands, game.ship.hands - 1);
    game.ship.hands--;
    syncRoster(game);
    expect(game.ship.logbook?.xp).toBe(previous?.xp);
    game.ship.hands++;
    syncRoster(game);
    expect(game.ship.logbook?.crew.at(-1)?.xp).toBe(0);
    expect(game.ship.logbook?.crew.at(-1)?.name).not.toBe(previous?.crew.at(-1)?.name);
    expect(game.ship.logbook?.crew[0]).toEqual(previous?.crew[0]);
  });

  it("sends the same hands and named specialists to a replacement ship without moving hull XP", () => {
    const { game } = shipping();
    game.people.push({ name: "Ada Storm", role: "pilot", trait: "brave", owed: 0 });
    game.ship.hands++;
    syncRoster(game);
    hasSailed(game.ship, 5000);
    syncRoster(game);
    const old = structuredClone(game.ship.logbook);
    expect(old?.crew.map((p) => p.name)).toContain("Ada Storm");
    expect(takeShip(game, 0)).toEqual([]);
    syncRoster(game);
    expect(game.ship.logbook?.xp).toBe(0);
    expect(game.ship.logbook?.crew).toEqual(old?.crew);
    expect(game.laidUp[0]?.ship.logbook?.crew).toEqual([]);
    expect(game.laidUp[0]?.ship.logbook?.xp).toEqual(old?.xp);
    expect(game.flotilla?.captain.xp).toBeGreaterThan(0);
  });

  it("changes the port on a call, not at departure", () => {
    const { game, a } = shipping();
    const c = commission(game, game.home);
    syncRoster(game);
    c.island = a.island;
    c.leg = { from: game.home, left: game.tick, lands: game.tick + 10 };
    syncRoster(game);
    expect(c.ship.logbook?.port).toBe(game.home);
    anchorBy(game, islandById(game.world, a.island));
    c.leg = null;
    syncRoster(game);
    expect(c.ship.logbook?.port).toBe(a.island);
    expect(game.ship.logbook?.port).toBe(a.island);
  });

  it("can initialise missing records and rejects corrupt experience, names and ports", () => {
    const { game: legacy, a, ship } = shipping();
    const old = commission(legacy, a.island);
    delete legacy.flotilla;
    delete legacy.ship.logbook;
    delete old.ship.logbook;
    delete ship.logbook;
    legacy.ship.xp = 77;
    expect(validRoster(legacy)).toBe(true);
    const game = structuredClone(legacy);
    const c = game.captains[0];
    if (!c) throw Error("Missing captain");
    syncRoster(game);
    expect(validRoster(game)).toBe(true);
    expect(game.flotilla?.xp).toBe(0);
    if (!game.flotilla || !game.ship.logbook?.crew[0]) throw Error("Missing roster");
    c.xp = -1;
    expect(validRoster(game)).toBe(false);
    c.xp = 0;
    game.ship.logbook.port = -1;
    expect(validRoster(game)).toBe(false);
    game.ship.logbook.port = game.home;
    game.ship.logbook.crew[0].name = "";
    expect(validRoster(game)).toBe(false);
    game.ship.logbook.crew[0].name = "Marshall";
    game.flotilla.region = -1;
    expect(validRoster(game)).toBe(false);
  });
});
