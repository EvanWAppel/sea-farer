import { describe, expect, it } from "vitest";
import { CAPTAINS, HABIT_IDS, HABITS, type Habit, LOYALTY } from "../../src/content/captains";
import { captainRoom, captainStrength, captainWage, moodOf } from "../../src/sim/captains";
import { roomIn } from "../../src/sim/fittings";
import type { Captain } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { richGame } from "../helpers/saves";

describe("captains", () => {
  const captain = richGame().captains[0] as Captain;

  it("are each better at something for their habit, and worse at something", () => {
    for (const id of HABIT_IDS) {
      const { pace = 1, hold = 1, strength = 1, wage = 1, sulks = 1 }: Habit = HABITS[id];
      const gains = [pace - 1, hold - 1, strength - 1, 1 - wage, 1 - sulks];
      expect(gains.some((g) => g > 0) && gains.some((g) => g < 0), id).toBe(true);
    }
  });

  it("change what a ship costs, carries and could beat", () => {
    const { ship } = captain;
    const known = (habit: Captain["habit"]) => ({ ...captain, habit });
    expect(captainWage(known("grand"), ship)).toBeCloseTo(CAPTAINS.wage.cutter * 1.35);
    expect(captainRoom(known("packs"))).toBe(Math.floor(roomIn(ship) * 1.25));
    expect(captainStrength(known("peace"))).toBeCloseTo(strengthOf(ship) * 0.75);
    expect(captainStrength(known("early"))).toBe(strengthOf(ship));
  });

  it("are content, then unhappy, then for sale", () => {
    const at = (loyalty: number) => moodOf({ loyalty });
    expect([at(LOYALTY.starts), at(LOYALTY.sour)]).toEqual(["content", "content"]);
    expect([at(LOYALTY.sour - 0.1), at(LOYALTY.forSale)]).toEqual(["sour", "sour"]);
    expect(at(LOYALTY.forSale - 0.1)).toBe("for-sale");
  });
});
