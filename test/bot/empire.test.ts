import { describe, expect, it } from "vitest";
import { newLandlord, rule } from "../../src/bot/empire";
import { type Ambition, daysBetween, landAt } from "../../src/bot/outlook";
import { arm, desert, endow, reign } from "../../src/bot/reign";
import { STABILITY } from "../../src/content/holdings";
import { newGame } from "../../src/sim/game";
import { ticksIn } from "../../src/sim/state";

const plain: Ambition = { islands: 2, ways: ["outpost"], builds: ["fort"] };

// `pnpm empire` measures balance over many planets. These only prove that an empire can be built and
// kept by the same orders a player gives, and lost by giving none.
describe("an empire with a landlord", () => {
  it.each(["empire-1", "empire-8"])("is claimed, fed and kept: %s", (seed) => {
    const start = arm(seed);
    const report = reign(start, plain, 12);
    expect(report.refused).toEqual([]);
    expect(report.stuck).toBeNull();
    expect(report.reached).not.toBeNull();
    expect(report.lost).toEqual([]);
    expect(report.held).toBe(2);
    const { game } = start;
    for (const h of game.holdings) {
      expect(h.stage).toBe("calm");
      expect(h.stores.provisions).toBeGreaterThan(0);
      expect(game.tick - h.visited).toBeLessThan(ticksIn(STABILITY.lately + 1));
    }
  });
});

describe("a raid on its way", () => {
  /** A crew of five with muskets, and an island nearby with nobody on it and raiders an hour off. */
  function raided(strength: number) {
    const game = newGame("raided");
    endow(game, 1);
    Object.assign(game.ship, { gear: ["muskets"], hands: 5 });
    const [holding] = game.holdings;
    if (!holding) throw new Error("no island");
    holding.garrison = 0;
    const sail = daysBetween(game, game.ship, landAt(game, holding.island));
    holding.raid = { lands: game.tick + ticksIn(sail + 0.1), strength };
    const me = newLandlord(plain);
    rule(game, me);
    return me.errand;
  }

  it("is met if the ship should win, and not if it shouldn't", () => {
    expect(raided(2)?.why).toBe("raid");
    expect(raided(9)?.why).not.toBe("raid");
  });
});

describe("an empire left alone", () => {
  it("falls apart over days, with a warning before each loss", () => {
    const game = newGame("forgotten");
    endow(game, 6);
    const gone = desert(game, 60);
    expect(gone).toHaveLength(6);
    for (const { first, warned } of gone) {
      expect(first).toBeGreaterThan(STABILITY.notice * 2);
      expect(warned).toBeGreaterThanOrEqual(STABILITY.notice);
    }
    const days = gone.map((g) => g.day);
    expect(Math.min(...days)).toBeGreaterThan(STABILITY.lately);
    expect(Math.max(...days) - Math.min(...days)).toBeGreaterThan(1);
  });
});
