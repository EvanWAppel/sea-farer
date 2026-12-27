import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  hintFor,
  lookAround,
  nextFacing,
  nextPlace,
  oddsFrom,
  ordersFor,
  placesIn,
  planLines,
  targetOf,
  wayBy,
} from "../../src/app/orders";
import { type Shown, sceneOf } from "../../src/app/replay";
import { MEND } from "../../src/content/battle";
import { BATTLE } from "../../src/content/fight-words";
import { facesOut, mendable } from "../../src/sim/battle";
import { newGame } from "../../src/sim/game";
import { FACINGS, type Facing, type Hex } from "../../src/sim/hex";
import type { Fighter, Step } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";

const sim = vi.hoisted(() => ({
  shot: { shots: 3, chance: 0.48, expect: 10.1 } as object | null,
  board: null as number | null,
  flee: false,
  /** Where the last shot was reckoned from. */
  from: undefined as unknown,
}));
vi.mock("../../src/sim/battle", async (real) => ({
  ...(await real<object>()),
  shotOdds: (...args: unknown[]) => {
    sim.from = args[4];
    return sim.shot;
  },
  boardOdds: () => sim.board,
  canFlee: () => sim.flee,
}));
beforeEach(() => {
  Object.assign(sim, { shot: { shots: 3, chance: 0.48, expect: 10.1 }, board: null, flee: false });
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
    const { of } = setUp();
    expect(of("rig")).toMatchObject({
      can: true,
      says: "3 shots at 48%: ~10% torn",
    });
    expect(of("board")).toMatchObject({ can: true, says: "62% to take the ship" });
    expect(of("mend-rig")).toMatchObject({ can: true, says: BATTLE.mends(3 * MEND.perHand.rig) });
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
    expect(says("mend-rig")).toBe(`${Math.floor(by)}% better`);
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

  it("puts the map in words, for whoever can't see it", () => {
    const { scene } = setUp({ at: { q: -2, r: 0 }, facing: 5 });
    Object.assign(scene.fighters[1] ?? {}, { at: { q: -2, r: 3 }, facing: 3 });
    expect(lookAround(scene)).toBe(
      "You are pointing north-east. The Civil Apology is 3 lengths away to the south-east, " +
        "pointing west. The wind blows south-east, at 80%.",
    );
  });
});
