import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  mendBy,
  nextFacing,
  nextPlace,
  oddsFrom,
  ordersFor,
  placesIn,
  targetOf,
  wayBy,
} from "../../src/app/orders";
import { sceneOf } from "../../src/app/replay";
import { MEND } from "../../src/content/battle";
import { BATTLE } from "../../src/content/fight-words";
import { HULLS } from "../../src/content/hulls";
import { newGame } from "../../src/sim/game";
import type { Facing, Hex } from "../../src/sim/hex";
import type { Fighter, Step } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";

const sim = vi.hoisted(() => ({
  shot: { shots: 3, chance: 0.48, expect: 10.1 } as object | null,
  board: null as number | null,
  flee: false,
}));
vi.mock("../../src/sim/battle", async (real) => ({
  ...(await real<object>()),
  shotOdds: () => sim.shot,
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
    Object.assign(game.ship, { gear: ["muskets"], rig: 50, hull: 90, hands: 3 });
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
      says: "3 shots at 48%, about −10%",
    });
    expect(of("board")).toMatchObject({ can: true, says: "62% to take the ship" });
    expect(of("mend-rig")).toMatchObject({ can: true, says: `${3 * MEND.perHand}% better` });
  });

  it("says why not", () => {
    const { why } = BATTLE;
    const { of } = setUp();
    expect(of("board")).toMatchObject({ can: false, says: why.apart });
    expect(of("run")).toMatchObject({ can: false, says: why.middle });
    expect(of("mend-hull")).toMatchObject({ can: false, says: why.mended });
    expect(setUp({ moves: 0 }).of("run")?.says).toBe(why.slow);

    sim.shot = null;
    expect(setUp().of("rig")).toMatchObject({ can: false, says: why.blocked });
    expect(setUp({ at: { q: -5, r: 3 } }).of("rig")?.says).toBe(why.far);
    const { game, scene } = setUp();
    game.ship.gear = [];
    expect(ordersFor(game, scene)[0]?.says).toBe(why.unarmed);
  });

  it("allows one action a turn", () => {
    const { orders } = setUp({ acted: true });
    expect(orders.map((o) => o.can)).not.toContain(true);
    expect(orders[0]?.says).toBe(BATTLE.why.acted);
  });

  it("mends by the hand, less on a bigger ship, and never past good enough", () => {
    expect(mendBy({ kind: "skiff", hands: 3, rig: 20, hull: 100 }, "rig")).toBe(3 * MEND.perHand);
    expect(mendBy({ kind: "cutter", hands: 8, rig: 20, hull: 100 }, "rig")).toBe(
      (8 * MEND.perHand) / HULLS.cutter.tough,
    );
    expect(mendBy({ kind: "skiff", hands: 3, rig: 66, hull: 100 }, "rig")).toBe(4);
    expect(mendBy({ kind: "skiff", hands: 3, rig: 20, hull: 100 }, "hull")).toBe(0);
  });

  it("says what could be fired from somewhere else", () => {
    const { game, scene } = setUp();
    expect(targetOf(scene)).toBe(1);
    expect(oddsFrom(game, scene, way(0, 0, 0, 1))).toBe("From there: 3 shots at 48%");
    sim.shot = null;
    expect(oddsFrom(game, scene, way(0, 0, 0, 1))).toBe("From there: nothing bears");
  });
});
