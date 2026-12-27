import { describe, expect, it } from "vitest";
import { STRENGTH } from "../../src/content/battle";
import { GOOD_IDS } from "../../src/content/goods";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { PORTS } from "../../src/content/ports";
import { fight, takeSpoils } from "../../src/sim/battle";
import { newName, passBoats } from "../../src/sim/boats";
import { capacity, loadOf } from "../../src/sim/cargo";
import { findFault } from "../../src/sim/faults";
import { mostHands } from "../../src/sim/fittings";
import { type Game, newGame, obey, step } from "../../src/sim/game";
import { gunsServed } from "../../src/sim/guns";
import { type Port, passPorts } from "../../src/sim/market";
import { demandOdds } from "../../src/sim/meeting";
import { repairBill } from "../../src/sim/port";
import { seedRng } from "../../src/sim/rng";
import { type Person, ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { effectsOf } from "../../src/sim/trades";
import { islandById } from "../../src/sim/world";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { gameAtHome, layUp } from "../helpers/fleet";
import { calmWind, gameAt, openSea } from "../helpers/game";
import { gameInPort } from "../helpers/ports";

const person = (role: Person["role"], trait: Person["trait"]): Person => ({
  name: `Ada ${role}`,
  role,
  trait,
  owed: 0,
});

const ringOf = (game: Game, port: Port) =>
  game.world.regions[islandById(game.world, port.island).region]?.ring as keyof typeof PORTS.bulk;

describe("a hold", () => {
  it("can be full to the brim with tidy people about, and still be saved", () => {
    const game = gameAtHome();
    Object.assign(game.ship, { gear: ["hold"], hands: 4 });
    game.people = (["cook", "gunner", "pilot", "bosun"] as const).map((r) => person(r, "tidy"));
    game.trades = [{ id: "debt", until: null, to: null }];
    game.ship.hold.provisions = capacity(game);
    expect(findFault(game)).toBeNull();
  });

  it("feels as full as it is, counting the room that people make", () => {
    const game = gameAtHome();
    game.ship.hold.provisions = 20;
    const before = loadOf(game.ship, effectsOf(game), false);
    game.people = [person("cook", "tidy")];
    expect(loadOf(game.ship, effectsOf(game), false)).toBeLessThan(before);
  });
});

describe("a crew", () => {
  it("can be no fewer than its people with names", () => {
    const game = gameAtHome();
    game.people = [person("cook", "tidy"), person("pilot", "tidy")];
    game.ship.hands = 1;
    expect(findFault(game)).toBe("people");
  });

  it("can be signed on for as long as there are bunks", () => {
    const { game } = gameInPort();
    Object.assign(game.ship, { gear: ["bunks"], hands: HULLS.skiff.maxHands });
    game.coin = 500;
    expect(mostHands(game.ship)).toBeGreaterThan(HULLS.skiff.maxHands);
    expect(obey(game, { type: "hire" })).toEqual([]);
    expect(game.ship.hands).toBe(HULLS.skiff.maxHands + 1);
  });

  it("makes demands more alarming when it has a gunner", () => {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    Object.assign(game.ship, { gear: ["muskets"], hands: 5 });
    const boat = addBoat(game, "trader", { hands: 5, gear: [] });
    meet(game, boat);
    boat.ship.hands = 8;
    const before = demandOdds(game);
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(1);
    game.people = [person("gunner", "hums")];
    expect(demandOdds(game)).toBeGreaterThan(before);
  });
});

describe("a big hull", () => {
  it.each(HULL_IDS)("%s: takes as much more to mend as there is more of it", (kind) => {
    const { game } = gameInPort();
    const { tough } = HULLS[kind];
    Object.assign(game.ship, { kind, hull: 40, rig: 70 });
    const bill = { coin: Math.ceil((60 * tough) / PORTS.perCoin) + Math.ceil((30 * tough) / 2) };
    expect(repairBill(game)).toEqual(bill);
    game.coin = 5;
    obey(game, { type: "repair" });
    expect(game.ship.hull).toBeCloseTo(40 + (5 * PORTS.perCoin) / tough);
    game.coin = 5000;
    obey(game, { type: "repair" });
    expect(game.ship).toMatchObject({ hull: 100, rig: 100 });
  });

  it("minds a rock less", () => {
    const hurt = (kind: "skiff" | "frigate") => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 })));
      const home = islandById(game.world, game.home);
      const x = home.x - home.reach - 60;
      Object.assign(game.ship, { kind, x, y: home.y, heading: 0, speed: 90, sail: 2, hands: 40 });
      if (kind === "skiff") game.ship.hands = 3;
      for (let i = 0; i < 100 && game.ship.hull === 100; i++) step(game, []);
      return 100 - game.ship.hull;
    };
    expect(hurt("frigate")).toBeGreaterThan(0);
    expect(hurt("frigate")).toBeLessThan(hurt("skiff") / 2);
  });
});

describe("a port", () => {
  it("deals in bigger loads the farther out it is, and fills up again as fast", () => {
    const game = newGame("bulk");
    const { keeps, bulk, settles } = PORTS;
    for (const ring of ["inner", "middle", "rim"] as const) {
      const port = game.world.ports.find((p) => ringOf(game, p) === ring) as Port;
      const plain = GOOD_IDS.filter((g) => !port.makes.includes(g) && !port.lacks.includes(g));
      for (const good of plain) expect(port.usual[good]).toBe(keeps[good] * bulk[ring]);
      const good = plain[0] ?? "ore";
      port.stock[good] = 0;
      const from = game.tick;
      while (port.stock[good] < port.usual[good]) {
        game.tick += ticksIn(0.1);
        passPorts(game, 0.1);
      }
      expect((game.tick - from) / ticksIn(1)).toBeCloseTo(settles, 0);
    }
  });

  it("is never at the hub", () => {
    const game = newGame("bulk");
    const [port] = game.world.ports;
    const at = islandById(game.world, port?.island ?? -1);
    at.region = game.world.regions.findIndex((r) => r.ring === "hub");
    expect(findFault(game)).toBe("ports");
  });
});

describe("a fleet", () => {
  it("never runs out of names", () => {
    const game = gameAtHome();
    const rng = seedRng("names");
    const names = new Set([game.called]);
    for (let i = 0; i < 160; i++) {
      const called = newName(game, rng);
      expect(names.has(called)).toBe(false);
      names.add(called);
      layUp(game, "skiff", {}, { called });
    }
  });

  it("lies at rest where it is left", () => {
    const game = gameAtHome();
    layUp(game, "cutter");
    Object.assign(game.ship, { sail: 1, rudder: 1, hands: 3 });
    expect(obey(game, { type: "take-ship", which: 0 })).toEqual([]);
    expect(game.laidUp[0]?.ship).toMatchObject({ anchored: true, speed: 0, rudder: 0, sail: 0 });
  });
});

describe("other boats", () => {
  it("sail as well as their fittings let them", () => {
    const speed = (gear: "sails"[]) => {
      const game = calmWind(openSea(gameAt({ x: 3000, y: 0 })));
      const boat = addBoat(game, "trader", { gear, heading: 1.5, speed: 0 });
      boat.bound = { x: 3000, y: 5000, island: null };
      for (let i = 0; i < 200; i++) {
        game.tick++;
        passBoats(game);
      }
      return boat.ship.speed;
    };
    expect(speed(["sails"])).toBeGreaterThan(speed([]) * 1.05);
  });

  it("count a chaser as less than a gun of the broadside", () => {
    const ship = { kind: "brig", hands: 30, hull: 100, rig: 100 } as const;
    const none = strengthOf({ ...ship, gear: [] });
    const guns = { ...ship, gear: ["guns"] as const };
    const chaser = { ...ship, gear: ["chaser"] as const };
    const each =
      (strengthOf({ ...guns, gear: ["guns"] }) - none) /
      gunsServed({ ...guns, gear: ["guns"] }, "guns");
    expect(strengthOf({ ...chaser, gear: ["chaser"] }) - none).toBeCloseTo(each * STRENGTH.chaser);
  });
});

describe("a fight with several", () => {
  function twoBeaten(): Game {
    const game = openSea(gameAt({ x: 3000, y: 0 }));
    Object.assign(game.ship, { kind: "brig", hands: 26, gear: ["muskets"] });
    const boat = addBoat(game, "pirate", { kind: "cutter", hands: 3 });
    const other = addBoat(game, "pirate", { kind: "cutter", hands: 3, x: 3100 });
    joinBattle(game, boat, {}, { out: "struck" }, { stage: "spoils" });
    const [, them] = game.battle?.fighters ?? [];
    if (!them) throw new Error("nobody to fight");
    game.battle?.fighters.push({ ...them, boat: other.id, at: { q: 3, r: -3 } });
    return game;
  }

  it("can be saved between taking one ship and settling with the next", () => {
    const game = twoBeaten();
    expect(findFault(game)).toBeNull();
    takeSpoils(game, "commandeer", {});
    expect(game.ship.kind).toBe("cutter");
    expect(game.battle?.fighters.map((f) => f.boat)).toEqual([null, game.boats.at(-1)?.id]);
    expect(findFault(game)).toBeNull();
  });

  it("starts the log again for the next beaten ship", () => {
    const game = twoBeaten();
    takeSpoils(game, "loot", {});
    expect(game.battle?.log).toEqual([]);
  });

  it("leaves nothing sunk behind when it is lost", () => {
    const game = twoBeaten();
    const [mine, first, second] = game.battle?.fighters ?? [];
    if (!game.battle || !mine || !first || !second) throw new Error("nobody to fight");
    game.battle.stage = "fight";
    Object.assign(first, { out: "sunk" });
    Object.assign(second, { out: null, at: { q: -1, r: 1 }, facing: 3 });
    Object.assign(game.boats[0]?.ship ?? {}, { hull: 0 });
    Object.assign(game.boats[1]?.ship ?? {}, { hands: 10 });
    Object.assign(game.ship, { hands: 1, hull: 1, gear: [] });
    Object.assign(mine, { at: { q: -2, r: 1 } });
    for (let i = 0; i < 40 && game.battle; i++) fight(game, { do: "end" });
    expect(game.battle).toBeNull();
    expect(game.losses).toBe(1);
    expect(game.boats).toHaveLength(1);
    expect(findFault(game)).toBeNull();
  });
});
