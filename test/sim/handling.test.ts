import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { CREW, HULL } from "../../src/content/tuning";
import { newGame, obey } from "../../src/sim/game";
import { handlingFor } from "../../src/sim/handling";
import type { Ship } from "../../src/sim/sailing";
import { strengthOf } from "../../src/sim/strength";
import { addBoat, meet } from "../helpers/fight";

const ship = (more: Partial<Ship>): Ship => ({ ...newGame("handling").ship, ...more });
const speed = (more: Partial<Ship>) => handlingFor(ship(more), false).speed;

describe("a crew", () => {
  it("too small for its ship slows it at sea, and spare hands don't help", () => {
    const { minHands, maxHands } = HULLS.cutter;
    const full = speed({ kind: "cutter", hands: minHands });
    expect(speed({ kind: "cutter", hands: 1 }) / full).toBeCloseTo(
      Math.max(CREW.short, 1 / minHands),
    );
    expect(speed({ kind: "cutter", hands: maxHands })).toBe(full);
  });

  it("can't be added to in the middle of a meeting", () => {
    const game = newGame("engaged");
    game.stores.provisions = 50;
    meet(game, addBoat(game, "trader"));
    expect(obey(game, { type: "hire" })).toEqual([{ type: "refused", why: "engaged" }]);
  });
});

describe("a rough strength", () => {
  it("counts hands in full, and how tough the ship is by its square root", () => {
    const fit = { hands: 4, hull: HULL.max, rig: 100, gear: ["muskets"] as const };
    const skiff = strengthOf({ kind: "skiff", ...fit });
    expect(strengthOf({ kind: "skiff", ...fit, hands: 8 }) / skiff).toBeCloseTo(2);
    expect(strengthOf({ kind: "cutter", ...fit }) / skiff).toBeCloseTo(
      Math.sqrt(HULLS.cutter.tough),
    );
  });
});
