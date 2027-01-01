import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  armsFor,
  hintFor,
  lookAround,
  nextFacing,
  nextPlace,
  oddsFrom,
  ordersFor,
  placesIn,
  planLines,
  targetOf,
  targetsFor,
  wayBy,
} from "../../src/app/orders";
import { type Shown, sceneOf } from "../../src/app/replay";
import { MEND } from "../../src/content/battle";
import type { DriveId } from "../../src/content/drives";
import { BATTLE } from "../../src/content/fight-words";
import type { Gear } from "../../src/content/goods";
import { facesOut, mendable } from "../../src/sim/battle";
import { newGame } from "../../src/sim/game";
import { FACINGS, type Facing, type Hex } from "../../src/sim/hex";
import type { Boat, Fighter, Game, Step, Target } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";

const sim = vi.hoisted(() => ({
  shot: { shots: 3, chance: 0.48, expect: 10.1 } as object | null,
  board: null as number | null,
  flee: false,
  /** Where the last shot was reckoned from, */
  from: undefined as unknown,
  /** and the weapons for which nothing bears. */
  idle: [] as unknown[],
}));
vi.mock("../../src/sim/battle", async (real) => ({
  ...(await real<object>()),
  shotOdds: (...args: unknown[]) => {
    sim.from = args[4];
    return sim.idle.includes(args[5]) ? null : sim.shot;
  },
  volleyFor: (game: Game, _who: number, _at: number, target: Target) => {
    const ship = game.ship;
    return ["muskets", "guns", "chaser"].flatMap((by) =>
      ship.gear.includes(by as Gear) && sim.shot && !sim.idle.includes(by)
        ? [{ by, aim: target === "rig" ? "rig" : by === "muskets" ? "crew" : "hull", ...sim.shot }]
        : [],
    );
  },
  boardOdds: () => sim.board,
  canFlee: () => sim.flee,
}));
beforeEach(() => {
  Object.assign(sim, { shot: { shots: 3, chance: 0.48, expect: 10.1 }, board: null, flee: false });
  sim.idle = [];
});

const way = (q: number, r: number, facing: Facing, cost: number, path: Step[] = []) => ({
  at: { q, r },
  facing,
  cost,
  path,
});

describe("finding a way about the map", () => {
  const reach = [
    way(0, 0, 0, 0),
    way(0, 0, 1, 1, ["starboard"]),
    way(0, 0, 5, 1, ["port"]),
    way(1, 0, 1, 2, ["ahead", "starboard"]),
    way(1, 0, 0, 1, ["ahead"]),
    way(2, 0, 0, 2, ["ahead", "ahead"]),
    way(0, 1, 1, 2, ["starboard", "ahead"]),
    way(-3, 2, 1, 4, ["starboard"]),
  ];
  const places = placesIn(reach);
  const place = (at: Hex) => places.find((p) => p.at.q === at.q && p.at.r === at.r) ?? null;

  it("gathers the ways of pointing at each hex, fewest moves first", () => {
    expect(places).toHaveLength(5);
    expect(place({ q: 1, r: 0 })?.ways.map((w) => w.cost)).toEqual([1, 2]);
  });

  it("knows a direct step from a longer way", () => {
    expect(wayBy(reach, "ahead")?.at).toEqual({ q: 1, r: 0 });
    expect(wayBy(reach.slice(0, 1), "ahead")).toBeNull();
  });

  it("moves over the map a hex at a time, the way the arrow points", () => {
    const from = (at: Hex, to: "left" | "right" | "up" | "down") => nextPlace(places, at, to)?.at;
    expect(from({ q: 0, r: 0 }, "right")).toEqual({ q: 1, r: 0 });
    expect(from({ q: 2, r: 0 }, "left")).toEqual({ q: 1, r: 0 });
    expect(from({ q: 0, r: 0 }, "down")).toEqual({ q: 0, r: 1 });
    expect(from({ q: 0, r: 1 }, "up")).toBeDefined();
    expect(from({ q: 0, r: 0 }, "up")).toBeUndefined();
  });

  it("goes to the next row before one that is more nearly straight below", () => {
    // The first is straight down but two rows away; the second is off to one side, in the next.
    const rows = [
      { at: { q: -1, r: 2 }, ways: [] },
      { at: { q: 1, r: 1 }, ways: [] },
    ];
    expect(nextPlace(rows, { q: 0, r: 0 }, "down")?.at).toEqual({ q: 1, r: 1 });
  });

  it("turns to the next facing there is a way to, whichever way round", () => {
    const here = place({ q: 0, r: 0 });
    if (!here) throw new Error("no place");
    expect(nextFacing(here, 0, 1).facing).toBe(1);
    expect(nextFacing(here, 1, 1).facing).toBe(5);
    expect(nextFacing(here, 0, -1).facing).toBe(5);
  });
});

describe("what can be done this turn", () => {
  const setUp = (you: Partial<Fighter> = {}) => {
    const game = newGame("orders");
    Object.assign(game.ship, { gear: ["muskets"], rig: 30, hull: 90, hands: 3 });
    joinBattle(game, addBoat(game, "pirate", { kind: "cutter" }), you);
    const scene = sceneOf(game);
    const orders = ordersFor(game, scene);
    const of = (id: string) => orders.find((o) => o.id === id);
    return { game, scene, orders, of };
  };

  it("gives the numbers before you commit", () => {
    sim.board = 0.62;
    const { of } = setUp({ at: { q: 1, r: -2 } });
    expect(of("rig")).toMatchObject({
      can: true,
      says: "3 shots at 48%: ~10% torn",
    });
    expect(of("board")).toMatchObject({ can: true, says: "62% to take the ship" });
    expect(of("mend-rig")).toMatchObject({
      can: true,
      says: `${BATTLE.mends(3 * MEND.perHand.rig)}. 1 extra move next turn if wind and crew hold`,
    });
  });

  it("says why not", () => {
    const { why } = BATTLE;
    const { of } = setUp();
    expect(of("board")).toMatchObject({ can: false, says: why.apart });
    expect(of("run")).toMatchObject({ can: false, says: why.middle });
    expect(of("mend-hull")?.can).toBe(false);
    expect(of("mend-hull")?.says).toContain(why.mended);
    expect(setUp({ moves: 0 }).of("run")?.says).toBe(why.slow);

    sim.shot = null;
    expect(setUp().of("rig")).toMatchObject({ can: false, says: why.blocked });
    expect(setUp({ at: { q: -5, r: 3 } }).of("rig")?.says).toBe(why.far);
    const { game, scene } = setUp();
    game.ship.gear = [];
    expect(ordersFor(game, scene)[0]?.says).toBe(why.unarmed);
  });

  it("says to turn the bow, once there is no more edge to reach", () => {
    expect(setUp({ at: { q: -8, r: 3 } }).of("run")?.says).toBe(BATTLE.why.inward);
    expect(setUp({ at: { q: -7, r: 3 } }).of("run")?.says).toBe(BATTLE.why.middle);
    // It points off already, but hasn't the moves for it.
    const off = FACINGS.find((facing) => facesOut({ at: { q: -8, r: 3 }, facing })) as Facing;
    expect(setUp({ at: { q: -8, r: 3 }, facing: off, moves: 1 }).of("run")?.says).toBe(
      BATTLE.why.spent,
    );
  });

  it("promises no more mending than there will be, and says what the hull is safe from", () => {
    const { game, scene } = setUp();
    Object.assign(game.ship, { kind: "cutter", hands: 4, rig: 30, hull: 49.6 });
    const says = (id: string) => ordersFor(game, scene).find((o) => o.id === id)?.says;
    const by = mendable(game, 0, "rig");
    expect(by % 1).toBeGreaterThan(0); // or there is nothing to round
    expect(says("mend-rig")).toBe(
      `${Math.floor(by)}% better. 1 extra move next turn if wind and crew hold`,
    );
    game.ship.rig = 49;
    expect(says("mend-rig")).toBe("1% better. No extra moves next turn if wind and crew hold");
    expect(says("mend-hull")).toBe("hardly any better. Muskets can't hurt it");
    game.ship.hull = 100;
    expect(says("mend-hull")).toContain("Muskets can't hurt it");
  });

  it.each(["guns", "chaser"] as const)("doesn't call the hull safe from a ship with %s", (gear) => {
    const { game, scene } = setUp();
    (scene.fighters[1] as Shown).gear = ["muskets", gear];
    const says = () => ordersFor(game, scene).find((o) => o.id === "mend-hull")?.says;
    expect(says()).toBe(BATTLE.why.mended);
    game.ship.hull = 20;
    expect(says()).not.toContain("Muskets");
  });

  it("says that it would be by grapnel, and what keeps them from reaching", () => {
    const { why } = BATTLE;
    const board = (at: Hex, land: Hex[] = [], gear: Gear[] = ["grapnels"]) => {
      const { game } = setUp({ at });
      game.ship.gear = gear;
      Object.assign(game.battle ?? {}, { land });
      return ordersFor(game, sceneOf(game)).find((o) => o.id === "board");
    };
    // They are at 2,-2.
    const [near, off, far] = [
      { q: 1, r: -2 },
      { q: 0, r: -2 },
      { q: -1, r: -2 },
    ];
    sim.board = 0.62;
    expect(board(near)?.says).toBe("62% to take the ship");
    expect(board(off)).toMatchObject({ can: true, says: "62% to take it, by grapnel" });
    sim.board = null;
    expect(board(far)?.says).toBe(why.hooks);
    expect(board(off, [near])?.says).toBe(why.land);
    expect(board(off, [], ["muskets"])?.says).toBe(why.apart);
  });

  it("says that it is their grapnels, before anything else, when they are why you can't run", () => {
    const run = (you: Partial<Fighter>, gear: Gear[]) => {
      const { game, scene } = setUp(you);
      if (game.boats[0]) game.boats[0].ship.gear = gear;
      return ordersFor(game, scene).find((o) => o.id === "run");
    };
    const beside = { at: { q: 1, r: -2 } };
    for (const more of [{}, { moves: 0 }, { acted: true }])
      expect(run({ ...beside, ...more }, ["grapnels"])).toMatchObject({
        can: false,
        says: BATTLE.why.hooked,
      });
    expect(run(beside, ["muskets"])?.says).toBe(BATTLE.why.middle);
    expect(run({ at: { q: 0, r: -2 } }, ["grapnels"])?.says).toBe(BATTLE.why.middle);
  });

  it("says what is left to do, down to ending the turn", () => {
    const { hints } = BATTLE;
    const left = [
      { moves: 3, acted: false },
      { moves: 0, acted: false },
      { moves: 2, acted: true },
      { moves: 0, acted: true },
    ];
    expect(left.map(hintFor)).toEqual([hints.both, hints.action, hints.moves, hints.neither]);
  });

  it("allows one action a turn", () => {
    const { orders } = setUp({ acted: true });
    expect(orders.map((o) => o.can)).not.toContain(true);
    expect(orders[0]?.says).toBe(BATTLE.why.acted);
  });

  it("says what could be fired from somewhere else", () => {
    const { game, scene } = setUp();
    expect(targetOf(scene)).toBe(1);
    const there = way(0, 0, 0, 1);
    expect(oddsFrom(game, scene, there)).toBe("From there: 3 shots at 48%");
    expect(sim.from).toBe(there);
    sim.shot = null;
    expect(oddsFrom(game, scene, way(0, 0, 0, 1))).toBe("From there: nothing bears");
  });

  it("talks of shots from a hex only while there is one to fire", () => {
    const plan = { place: { at: { q: 0, r: 0 }, ways: [] }, pinned: false };
    const lines = (you: Partial<Fighter>, more = {}) => {
      const { game, scene } = setUp(you);
      return planLines(game, scene, { ...plan, way: way(0, 0, 1, 2, ["ahead"]), ...more });
    };
    const sail = "Sail here, 2 moves, pointing south-east";
    expect(lines({})).toEqual([sail, "From there: 3 shots at 48%"]);
    expect(lines({ acted: true })).toEqual([sail]);
    expect(lines({ acted: true }, { pinned: true })).toEqual([sail, BATTLE.chooseFacing]);
    expect(lines({}, { way: way(0, 0, 0, 0) })[0]).toBe(BATTLE.stay);
  });

  it("says of each weapon what could be fired from somewhere else, leaving out what couldn't", () => {
    const { game } = setUp();
    Object.assign(game.ship, { gear: ["chaser", "guns", "muskets"] });
    const from = () => oddsFrom(game, sceneOf(game), way(0, 0, 0, 1));
    sim.shot = { shots: 1, chance: 0.48, expect: 1 };
    expect(from()).toBe("From there: 1 musket at 48%, 1 gun at 48%, the chaser at 48%");
    sim.idle = ["guns"];
    sim.shot = { shots: 4, chance: 0.48, expect: 1 };
    expect(from()).toBe("From there: 4 muskets at 48%, the chaser at 48%");
    sim.idle = ["guns", "muskets", "chaser"];
    expect(from()).toBe("From there: nothing bears");
  });

  it("goes on saying it while the bow is being turned about, which is what decides it", () => {
    const { game, scene } = setUp();
    const plan = { place: { at: { q: 0, r: 0 }, ways: [] }, way: way(0, 0, 1, 2, ["ahead"]) };
    expect(planLines(game, scene, { ...plan, pinned: true })).toEqual([
      "Sail here, 2 moves, pointing south-east",
      BATTLE.chooseFacing,
      "From there: 3 shots at 48%",
    ]);
  });

  it("puts the map in words, for whoever can't see it", () => {
    const { scene } = setUp({ at: { q: -2, r: 0 }, facing: 5 });
    Object.assign(scene.fighters[1] ?? {}, { at: { q: -2, r: 3 }, facing: 3 });
    expect(lookAround(scene)).toBe(
      "You are pointing north-east. The Civil Apology is 3 lengths away to the south-east, " +
        "pointing west. The wind blows south-east, at 80%.",
    );
  });
});

describe("choosing what to fire", () => {
  const { why } = BATTLE;
  /** A brig at 0,0 pointing east, with them wherever they are put. */
  const setUp = (gear: Gear[], them: Hex, ship: object = {}) => {
    const game = newGame("arms");
    Object.assign(game.ship, { kind: "brig", hands: 20, gear, ...ship });
    joinBattle(game, addBoat(game, "pirate"), { at: { q: 0, r: 0 } }, { at: them }, { land: [] });
    return { game, scene: sceneOf(game) };
  };
  const all: Gear[] = ["guns", "chaser", "guns", "muskets", "grapnels"];
  const [abeam, ahead, astern] = [
    { q: -1, r: 2 },
    { q: 2, r: 0 },
    { q: -2, r: 0 },
  ];
  const says = (gear: Gear[], them: Hex, ship?: object) => {
    const { game, scene } = setUp(gear, them, ship);
    return armsFor(game, scene).map((a) => [a.by, a.says]);
  };

  it("offers the same targets on the same keys whatever is aboard", () => {
    for (const gear of [all, ["grapnels", "chaser"] as Gear[]]) {
      const { scene } = setUp(gear, abeam);
      expect(targetsFor(scene, 1).map(({ target, key }) => [target, key])).toEqual([
        ["rig", "Z"],
        ["ship", "X"],
        ["hold", "C"],
      ]);
    }
  });

  it("has two early volleys on the same keys with every weapon", () => {
    const { game, scene } = setUp(all, abeam);
    for (const gear of [all, ["guns"] as Gear[], ["muskets"] as Gear[]]) {
      game.ship.gear = gear;
      expect(
        ordersFor(game, scene)
          .filter((o) => o.act.do === "fire")
          .map(({ key, name, act }) => [key, name, act]),
      ).toEqual([
        ["1", BATTLE.rig.sails, { do: "fire", at: 1, aim: "rig" }],
        ["2", BATTLE.ship, { do: "fire", at: 1, aim: "ship" }],
      ]);
    }
  });

  it("names what drives the ship shot at, and the one that is mended", () => {
    const { game } = setUp(["guns"], abeam);
    sim.shot = { shots: 4, chance: 0.67, expect: 15.2 };
    const named = (yours: DriveId, theirs: DriveId) => {
      game.ship.drive = yours;
      (game.boats[0] as Boat).ship.drive = theirs;
      const orders = ordersFor(game, sceneOf(game));
      const of = (id: string) => orders.find((o) => o.id === id);
      return [of("rig")?.name, of("rig")?.says, of("mend-rig")?.name];
    };
    const [torn, off] = ["4 shots at 67%: ~15% torn", "4 shots at 67%: ~15% off the engine"];
    expect(named("sail", "steam")).toEqual([BATTLE.rig.engine, off, BATTLE.mendRig.sails]);
    expect(named("solar", "sail")).toEqual([BATTLE.rig.sails, torn, BATTLE.mendRig.engine]);
  });

  it("gives the chance and the damage of each, the way the rules reckon it", () => {
    const { game, scene } = setUp(all, abeam);
    sim.shot = { shots: 4, chance: 0.67, expect: 15.2 };
    sim.idle = ["chaser"];
    expect(ordersFor(game, scene).slice(0, 2)).toMatchObject([
      { can: true, says: "4 muskets at 67%, 4 guns at 67%: ~97% torn" },
      { can: true, says: "4 muskets at 67%, 4 guns at 67%: ~15% off the hull, ~0.9 hands" },
    ]);
    expect(says(all, abeam)[1]).toEqual(["guns", "4 at 67%"]);
  });

  it("says why each can't be used, whichever is picked", () => {
    sim.shot = null;
    expect(says(all, ahead)).toEqual([
      ["muskets", why.blocked],
      ["guns", why.askew],
      ["chaser", why.blocked],
    ]);
    expect(says(all, abeam)[1]).toEqual(["guns", why.blocked]);
    expect(says(all, abeam)[2]).toEqual(["chaser", why.askew]);
    expect(says(all, astern)[2]).toEqual(["chaser", why.askew]);
    // Each has its own range: 5, 6 and 8.
    expect(says(all, { q: 6, r: 0 }).map(([, s]) => s)).toEqual([why.far, why.askew, why.blocked]);
    expect(says(all, { q: 7, r: 0 }).map(([, s]) => s)).toEqual([why.far, why.far, why.blocked]);
    // One hand can't serve a gun, but can fire a musket.
    expect(says(all, abeam, { hands: 1 })).toEqual([
      ["muskets", why.blocked],
      ["guns", why.unserved],
      ["chaser", why.unserved],
    ]);
    const { game, scene } = setUp(all, ahead);
    const fires = ordersFor(game, scene).slice(0, 2);
    const reasons = "Muskets: No clear shot. Guns: Nothing bears that way. Chaser: No clear shot";
    expect(fires.map((o) => [o.can, o.says])).toEqual([
      [false, reasons],
      [false, reasons],
    ]);
  });

  it("says when there are more guns than there are hands for", () => {
    sim.shot = { shots: 2, chance: 0.67, expect: 15.2 };
    expect(says(all, abeam, { hands: 5 })[1]).toEqual(["guns", "2 of 4 at 67%, for want of hands"]);
  });

  it("says that nothing aboard can be fired, not that there are no muskets", () => {
    sim.shot = null;
    const { game, scene } = setUp(["grapnels"], abeam);
    expect(armsFor(game, scene)).toEqual([]);
    expect(ordersFor(game, scene).slice(0, 2)).toMatchObject([
      { can: false, says: why.unarmed },
      { can: false, says: why.unarmed },
    ]);
    expect(why.unarmed).not.toMatch(/musket/i);
  });
});
