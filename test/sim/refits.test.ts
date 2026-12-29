import { describe, expect, it } from "vitest";
import { DRIVE_IDS, DRIVES, type DriveId, REFITS, STARTERS } from "../../src/content/drives";
import { GADGET_IDS } from "../../src/content/fittings";
import { GOOD_IDS } from "../../src/content/goods";
import { MACHINERY } from "../../src/content/rim";
import { RIG, START } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { type Command, type Game, newGame, obey } from "../../src/sim/game";
import { loseShip } from "../../src/sim/loss";
import { repairBill } from "../../src/sim/port";
import { offerHere } from "../../src/sim/queue";
import { findPart } from "../../src/sim/refits";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Refusal } from "../../src/sim/state";
import { addRelic, outThere } from "../helpers/edge";
import { gameAtHome, gameAtYard } from "../helpers/fleet";
import { ofType, run } from "../helpers/game";
import { hubGame } from "../helpers/hub";
import { finishWork } from "../helpers/queue";

const order = (drive: DriveId): Command => ({ type: "refit", drive });
const refusal = (why: Refusal) => [{ type: "refused", why }];

/** Plenty of everything ashore and nothing aboard, as experienced as anybody gets. */
function rich(game: Game, level: number = TOP_LEVEL): Game {
  game.xp = xpFor(level);
  for (const good of GOOD_IDS) {
    game.stores[good] = 60;
    game.ship.hold[good] = 0;
  }
  return game;
}

describe("the start", () => {
  it("is under sail unless something else is asked for, and the same planet whatever it is", () => {
    expect(newGame("start")).toEqual(newGame("start", "sail"));
    const games = STARTERS.map((drive) => newGame("start", drive));
    for (const [i, game] of games.entries()) {
      expect([game.started, game.ship.drive]).toEqual([STARTERS[i], STARTERS[i]]);
      expect(game.world).toEqual(games[0]?.world);
      expect(findFault(game)).toBeNull();
      expect(parseSave(writeSave(game))).toEqual(game);
    }
    // Coal for the one that burns it, a full battery for the one that has one.
    expect(games.map((g) => g.ship.hold.coal)).toEqual([0, START.coal, 0]);
    expect(games.map((g) => g.ship.charge)).toEqual([0, 0, 1]);
  });

  it.each(STARTERS)("is what you wash up in again: %s", (drive) => {
    const game = newGame("start", drive);
    game.ship = { ...game.ship, kind: "cutter", drive: "diesel" };
    loseShip(game);
    expect(game.ship).toMatchObject({ kind: "skiff", drive, rig: RIG.max });
    expect(game.ship.hold.coal).toBe(drive === "steam" ? START.coalWashedUp : 0);
    expect(game.ship.charge).toBe(drive === "solar" ? 1 : 0);
  });
});

describe("a refit", () => {
  it("is made on the queue at home, and put in the ship there once it is", () => {
    const game = rich(gameAtHome());
    Object.assign(game.ship, { rig: 40, fire: 0.5 });
    const { metal, planks } = game.stores;
    expect(obey(game, order("steam"))).toEqual([]);
    expect(game.stores.metal).toBe(metal - REFITS.steam.needs.metal);
    expect(game.stores.planks).toBe(planks - REFITS.steam.needs.planks);
    expect(game.ship.drive).toBe("sail");
    const events = finishWork(game);
    expect(ofType(events, "refitted")).toEqual([
      { type: "refitted", called: game.called, drive: "steam" },
    ]);
    // It is as good as new, with nothing in it yet.
    expect(game.ship).toMatchObject({ drive: "steam", rig: RIG.max, fire: 0, charge: 0 });
    expect(game.jobs).toEqual([]);
    expect(findFault(game)).toBeNull();
    obey(game, order("solar"));
    finishWork(game);
    expect(game.ship).toMatchObject({ drive: "solar", charge: 1 });
  });

  it("waits for a ship if there is none in, and isn't put in one that has the same", () => {
    const game = rich(gameAtHome());
    obey(game, order("steam"));
    const berth = { x: game.ship.x, y: game.ship.y };
    Object.assign(game.ship, { x: 0, y: 1500, anchored: false });
    expect(ofType(finishWork(game), "refitted")).toEqual([]);
    expect(game.jobs).toEqual([{ drive: "steam", ticks: 0 }]);
    expect(parseSave(writeSave(game)).jobs).toEqual(game.jobs);
    Object.assign(game.ship, { ...berth, drive: "steam", speed: 0, sail: 0 });
    run(game, 1, [{ type: "anchor", down: true }]);
    expect(game.jobs).toHaveLength(1);
    game.ship.drive = "sail";
    expect(ofType(run(game, 1), "refitted")).toHaveLength(1);
    expect(game.ship.drive).toBe("steam");
  });

  it("can be taken off the queue again even once it is made, for all it cost", () => {
    const game = rich(gameAtHome());
    const { stores } = structuredClone(game);
    obey(game, order("steam"));
    Object.assign(game.ship, { drive: "steam" });
    finishWork(game);
    expect(game.jobs).toHaveLength(1);
    expect(obey(game, { type: "take-off", which: 0 })).toEqual([]);
    expect(game.jobs).toEqual([]);
    expect(game.stores).toEqual(stores);
  });

  it("puts what was fitted to the sails in the locker, and nothing else", () => {
    const game = rich(gameAtHome());
    game.ship.gear = ["sails", "hold", "muskets"];
    obey(game, order("solar"));
    finishWork(game);
    expect(game.ship.gear).toEqual(["hold", "muskets"]);
    expect(game.locker).toEqual(["sails"]);
    // Nor can they be put back on, until there is something to put them on.
    expect(obey(game, { type: "fit", gear: "sails" })).toEqual(refusal("no-sails"));
    obey(game, order("sail"));
    finishWork(game);
    expect(obey(game, { type: "fit", gear: "sails" })).toEqual([]);
  });

  it("is refused for a reason, and then takes nothing", () => {
    const refused = (change: (game: Game) => void, drive: DriveId, why: Refusal) => {
      const game = rich(gameAtHome());
      change(game);
      const before = structuredClone(game);
      expect(obey(game, order(drive)), why).toEqual(refusal(why));
      expect(game).toEqual(before);
    };
    refused((g) => Object.assign(g.ship, { anchored: false }), "steam", "not-in-port");
    refused(() => {}, "sail", "fitted");
    refused((g) => (g.xp = 0), "steam", "level");
    refused(() => {}, "diesel", "no-yard");
    refused((g) => obey(g, order("steam")), "solar", "busy");
    refused((g) => (g.stores.metal = 0), "steam", "short");
  });

  it("takes a shipyard for the big ones", () => {
    const { game } = gameAtYard();
    rich(game);
    for (const h of game.holdings) for (const good of GOOD_IDS) h.stores[good] = 60;
    expect(obey(game, order("diesel"))).toEqual([]);
  });

  it("is on offer under boats, for everything the ship hasn't got", () => {
    const game = rich(gameAtHome());
    const drives = offerHere(game)?.can.boats.flatMap(({ item }) =>
      "drive" in item ? [item.drive] : [],
    );
    expect(drives).toEqual(DRIVE_IDS.filter((id) => id !== "sail"));
  });
});

describe("the part a nuclear engine is built round", () => {
  const { part } = REFITS.nuclear;

  /** At a shipyard of the player's, with plenty of everything but that. */
  const atYard = () => {
    const { game } = gameAtYard();
    rich(game);
    for (const h of game.holdings) for (const good of GOOD_IDS) h.stores[good] = 90;
    return game;
  };

  it("is wanted by nothing else, and is no use aboard", () => {
    expect(DRIVE_IDS.filter((id) => REFITS[id].part)).toEqual(["nuclear"]);
    expect(GADGET_IDS).not.toContain(part);
    const game = atYard();
    game.locker = [part];
    expect(obey(game, { type: "fit", gear: part })).toEqual(refusal("part"));
    game.ship.gear = [part];
    expect(findFault(game)).not.toBeNull();
  });

  it("has to be in the locker, and is used up, and comes back if the engine is taken out", () => {
    const game = atYard();
    expect(obey(game, order("nuclear"))).toEqual(refusal("no-part"));
    game.locker = [part];
    expect(obey(game, order("nuclear"))).toEqual([]);
    expect(game.locker).toEqual([]);
    expect(findPart(game)).toEqual([]);
    finishWork(game);
    expect(game.ship.drive).toBe("nuclear");
    expect(findPart(game)).toEqual([]);
    expect(findFault(game)).toBeNull();
    obey(game, order("diesel"));
    finishWork(game);
    expect(game.ship.drive).toBe("diesel");
    expect(game.locker).toEqual([part]);
  });

  it("comes back if the engine is taken off the queue", () => {
    const game = atYard();
    game.locker = [part];
    obey(game, order("nuclear"));
    Object.assign(game.ship, { drive: "nuclear" });
    finishWork(game);
    // Not while there is no room for the rest of it.
    expect(obey(game, { type: "take-off", which: 0 })).toEqual(refusal("no-room"));
    expect(game.locker).toEqual([]);
    for (const h of game.holdings) h.stores = noGoods();
    expect(obey(game, { type: "take-off", which: 0 })).toEqual([]);
    expect(game.locker).toEqual([part]);
  });

  it("is coughed up by old machinery now and then, when it is fed, and only ever one", () => {
    let found = 0;
    for (let s = 0; s < 200; s++) {
      const game = outThere();
      addRelic(game, "stiller");
      game.ship.anchored = true;
      game.ship.hold.metal = 20;
      game.rng = { s: s * 7919 };
      const events = [1, 2].flatMap(() => obey(game, { type: "feed", relic: 0 }));
      const gear = ofType(events, "found-gadget").map((e) => e.gear);
      expect(gear.length).toBeLessThanOrEqual(1);
      expect(game.locker).toEqual(gear);
      expect(gear.every((id) => id === part)).toBe(true);
      found += gear.length;
    }
    // Two meals each.
    const chance = 1 - (1 - MACHINERY.part) ** 2;
    expect(found / 200).toBeGreaterThan(chance - 0.12);
    expect(found / 200).toBeLessThan(chance + 0.12);
  });

  it("is what the machine in the middle has to spare, whatever it is told", () => {
    const game = hubGame();
    Object.assign(game.hub, { stage: "asking", cleared: true });
    const events = obey(game, { type: "answer-machine", answer: "keep" });
    expect(ofType(events, "found-gadget")).toEqual([{ type: "found-gadget", gear: part }]);
    expect(game.locker).toContain(part);
    expect(findFault(game)).toBeNull();
  });
});

describe("what drives a ship", () => {
  it.each(DRIVE_IDS)("is mended with what it is made of: %s", (drive) => {
    const game = rich(gameAtHome());
    const good = DRIVES[drive].mends;
    Object.assign(game.ship, { drive, hull: 100, rig: RIG.max - 2 * RIG.per[good] });
    expect(repairBill(game)).toEqual({ timber: 0, [good]: 2 });
    const before = game.stores[good];
    expect(obey(game, { type: "repair" })).toEqual([]);
    expect(game.ship.rig).toBe(RIG.max);
    expect(game.stores[good]).toBe(before - 2);
  });
});
