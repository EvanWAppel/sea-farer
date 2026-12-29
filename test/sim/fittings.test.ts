import { describe, expect, it } from "vitest";
import { FITTING_IDS, FITTINGS, type Fitting, GADGET_IDS } from "../../src/content/fittings";
import { type Gear, RECIPES } from "../../src/content/goods";
import { HULL_IDS, HULLS, SLOTS } from "../../src/content/hulls";
import { NO_EFFECTS } from "../../src/content/trades";
import {
  barToFit,
  combine,
  countOf,
  freeSlots,
  mostHands,
  mostRoom,
  roomIn,
} from "../../src/sim/fittings";
import { newGame } from "../../src/sim/game";
import { effectsOf } from "../../src/sim/trades";

describe("hulls", () => {
  it("each carries more, needs more and takes more than the one before, but one", () => {
    const by = (key: "minHands" | "tough" | "worth" | "maxHands") =>
      HULL_IDS.map((id) => HULLS[id][key] as number);
    for (const key of ["minHands", "maxHands", "tough", "worth"] as const)
      expect(by(key)).toEqual(by(key).toSorted((a, b) => a - b));
  });

  it("each is the best of the six at something, or the cheapest to run", () => {
    const best = (score: (id: (typeof HULL_IDS)[number]) => number) =>
      HULL_IDS.reduce((a, b) => (score(b) > score(a) ? b : a));
    expect(best((id) => -HULLS[id].minHands)).toBe("skiff");
    expect(best((id) => HULLS[id].speed)).toBe("sloop");
    expect(best((id) => HULLS[id].hold)).toBe("leviathan");
    expect(best((id) => HULLS[id].hold / HULLS[id].minHands)).toBe("skiff");
    // A brig is mostly hold, and a frigate mostly fight, for what they cost to crew.
    expect(HULLS.brig.hold).toBeGreaterThan(HULLS.frigate.hold);
    expect(HULLS.frigate.slots.arms).toBeGreaterThan(HULLS.brig.slots.arms);
  });
});

describe("fittings", () => {
  it.each(FITTING_IDS)("%s can be got somehow, and fits at least one hull", (id) => {
    const made = Object.values(RECIPES).some((r) => "gear" in r.makes && r.makes.gear === id);
    const fitting: Fitting = FITTINGS[id];
    expect(made).toBe(!fitting.found);
    // A part of something else is of no use to any of them.
    const fits = HULL_IDS.some((kind) => barToFit({ kind, gear: [] }, id) === null);
    expect(fits).toBe(!fitting.part);
  });

  it.each(GADGET_IDS)("the %s both helps and hinders", (id) => {
    const better = new Set(["speed", "turn", "gather", "sight", "hold", "thrust", "mends"]);
    for (const key of ["anchor", "aim", "rail", "repair"]) better.add(key);
    const { effects = {} }: Fitting = FITTINGS[id];
    const helps = Object.entries(effects).map(
      ([k, v]) => v > NO_EFFECTS[k as keyof typeof NO_EFFECTS] === better.has(k),
    );
    expect(new Set(helps).size).toBe(2);
  });

  it("go in slots of their own kind, as many as the hull has", () => {
    const gear: Gear[] = ["muskets"];
    expect(barToFit({ kind: "skiff", gear }, "grapnels")).toBe("no-slot");
    expect(barToFit({ kind: "skiff", gear }, "hold")).toBeNull();
    expect(barToFit({ kind: "cutter", gear }, "grapnels")).toBeNull();
    expect(freeSlots({ kind: "leviathan", gear }, "arms")).toBe(HULLS.leviathan.slots.arms - 1);
  });

  it("some want a bigger hull, and some are no use twice", () => {
    expect(barToFit({ kind: "skiff", gear: [] }, "guns")).toBe("too-small");
    expect(barToFit({ kind: "frigate", gear: ["muskets"] }, "muskets")).toBe("fitted");
    expect(barToFit({ kind: "frigate", gear: ["guns", "guns"] }, "guns")).toBeNull();
    expect(countOf({ gear: ["guns", "muskets", "guns"] }, "guns")).toBe(2);
  });

  it("holds add room by the size of the hull, and bunks add berths", () => {
    expect(roomIn({ kind: "skiff", gear: ["hold"] })).toBe(60);
    expect(roomIn({ kind: "brig", gear: ["hold", "hold"] })).toBe(220 + 55 * 2);
    expect(mostHands({ kind: "brig", gear: ["bunks"] })).toBe(34);
    for (const kind of HULL_IDS) {
      const gear = Array.from({ length: HULLS[kind].slots.hold }, () => "hold" as const);
      expect(mostRoom(kind)).toBe(roomIn({ kind, gear }));
    }
  });

  it("combines what is multiplied and what is added", () => {
    expect(combine([])).toEqual(NO_EFFECTS);
    const both = combine([
      { speed: 1.5, hold: 10 },
      { speed: 2, hold: -4 },
    ]);
    expect(both).toEqual({ ...NO_EFFECTS, speed: 3, hold: 6 });
  });

  it("count alongside strange trades and people", () => {
    const game = newGame("all of it");
    game.ship.gear = ["scales"];
    game.people = [{ name: "Kit Vane", role: "cook", trait: "hungry", owed: 0 }];
    const { appetite, nightWeight } = effectsOf(game);
    expect(appetite).toBeCloseTo(0.75 * 1.08);
    expect(nightWeight).toBeCloseTo(FITTINGS.scales.effects.nightWeight);
    expect(SLOTS).toHaveLength(5);
  });
});
