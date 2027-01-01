import { describe, expect, it } from "vitest";
import type { Gear } from "../../src/content/goods";
import type { Ship } from "../../src/sim/sailing";
import { isArmed, soundnessFor, strengthNow, strengthOf } from "../../src/sim/strength";
import { meetAtSea } from "../helpers/battle";

// How well it predicts is measured by `pnpm fights`. These are what it has to take into account.
describe("strength", () => {
  const BRIG = { kind: "brig", hands: 20, hull: 100, rig: 100 } as const;
  const of = (gear: Gear[], more: Partial<Pick<Ship, "kind" | "hands" | "hull" | "rig">> = {}) =>
    strengthOf({ ...BRIG, ...more, gear });

  it("is a hand each with muskets, whatever they are standing on", () => {
    for (const kind of ["skiff", "cutter", "leviathan"] as const)
      expect(of(["muskets"], { kind, hands: 3 })).toBeCloseTo(3);
    expect(of([], { kind: "skiff", hands: 4 })).toBeCloseTo(2);
  });

  it("goes up with every gun there are hands for", () => {
    const one = of(["muskets", "guns"]);
    expect(one).toBeGreaterThan(of(["muskets"]));
    expect(of(["muskets", "guns", "guns"])).toBeGreaterThan(one);
    expect(of(["guns", "guns", "guns"])).toBeGreaterThan(of([]) * 1.3);
    expect(of(["guns", "guns"], { hands: 4 })).toBeCloseTo(of(["guns"], { hands: 4 }));
    expect(of(["chaser"])).toBeGreaterThan(of([]));
  });

  it("counts the guns that can fire with muskets, and puts a full gun crew near them", () => {
    const crew = { hands: 26 };
    const both = of(["muskets", "guns", "guns"], crew);
    expect(both / of(["muskets"], crew)).toBeGreaterThan(1.1);
    expect(both / of(["guns", "guns", "guns"], crew)).toBeLessThan(1.1);
  });

  it("goes up with plate and nets, and down with damage to either part", () => {
    const plain = of(["muskets"]);
    for (const id of ["strakes", "netting", "glass"] as const)
      expect(of(["muskets", id]), id).toBeGreaterThan(plain);
    // Nothing to do with fighting.
    for (const id of ["hold", "copper"] as const) expect(of(["muskets", id])).toBe(plain);
    for (const worn of [{ hull: 40 }, { rig: 40 }])
      expect(of(["muskets"], worn)).toBeLessThan(plain);
  });

  it("counts everybody aboard the player's ship", () => {
    const game = meetAtSea();
    expect(strengthNow(game)).toBe(strengthOf(game.ship));
    game.people = [{ name: "Ada Pell", role: "surgeon", trait: "noble", owed: 0 }];
    expect(strengthNow(game)).toBeGreaterThan(strengthOf(game.ship));
  });

  it("can be turned around, to find how sound a ship of some strength is", () => {
    const best = of(["muskets"]);
    for (const worn of [45, 70, 100])
      expect(soundnessFor(of(["muskets"], { hull: worn, rig: worn }) / best)).toBeCloseTo(
        worn / 100,
      );
  });

  it("is a different thing from being armed, which any weapon will do for", () => {
    for (const id of ["muskets", "guns", "chaser", "grapnels"] as const)
      expect(isArmed({ gear: ["hold", id] }), id).toBe(true);
    expect(isArmed({ gear: ["hold", "strakes", "glass"] })).toBe(false);
  });
});
