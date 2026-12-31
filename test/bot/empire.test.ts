import { describe, expect, it } from "vitest";
import { pantry } from "../../src/bot/captains";
import { newLandlord, rule } from "../../src/bot/empire";
import { type Ambition, crewFood, daysBetween, landAt } from "../../src/bot/outlook";
import { arm, desert, endow, reign } from "../../src/bot/reign";
import { CLAIM, STABILITY } from "../../src/content/holdings";
import { noGoods } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { type Holding, ticksIn } from "../../src/sim/state";
import { coalPort } from "../helpers/coal-port";
import { fresh } from "../helpers/fresh";
import { commission } from "../helpers/routes";

const plain: Ambition = { islands: 2, ways: ["outpost"], builds: ["fort"] };

// `pnpm empire` measures balance over many planets. These only prove that an empire can be built and
// kept by the same orders a player gives, and lost by giving none.
describe("an empire with a landlord", () => {
  it("uses supplies at home when its ship is already at the local outpost site", () => {
    const { game, island } = coalPort();
    game.holdings = [];
    game.stores = noGoods(CLAIM.outpost);
    Object.assign(game.ship, { hands: 5, gear: ["muskets"], hold: noGoods({ provisions: 16 }) });
    const me = newLandlord(plain);
    me.project = { what: "claim", how: "outpost", island: island.id, needs: CLAIM.outpost };
    expect(rule(game, me)).toContainEqual({ type: "claim", how: "outpost" });
  });
  it("lands enough for one local skiff even if it is less than a large fleet needs", () => {
    const { game, island } = coalPort();
    commission(
      game,
      island.id,
      { order: { kind: "supply", from: game.home, to: island.id } },
      { kind: "skiff", hands: 3 },
    );
    game.stores.provisions = 0;
    Object.assign(game.ship, { hands: 5, gear: ["muskets"] });
    game.ship.hold = noGoods({ provisions: crewFood(game) + pantry(game) });
    const me = newLandlord(plain);
    rule(game, me);
    expect(me.errand).toMatchObject({ why: "food", island: game.home });
  });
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

const errands = fresh(() => {
  const game = newGame("errands");
  endow(game, 1);
  return game;
});

/** What it sets out to do first, with five hands and muskets, once it holds an island nearby. */
function firstErrand(change: (game: Game, holding: Holding) => void) {
  const game = errands();
  Object.assign(game.ship, { gear: ["muskets"], hands: 5 });
  const [holding] = game.holdings;
  if (!holding) throw new Error("no island");
  change(game, holding);
  const me = newLandlord({ ...plain, islands: 1, builds: [] });
  rule(game, me);
  return { why: me.errand?.why, there: me.errand?.island === holding.island };
}

describe("what a landlord does first", () => {
  it("meets a raid if the ship should win, and stays away if it shouldn't", () => {
    const raid = (strength: number) =>
      firstErrand((game, holding) => {
        holding.garrison = 0;
        const sail = daysBetween(game, game.ship, landAt(game, holding.island));
        holding.raid = { lands: game.tick + ticksIn(sail + 0.1), strength };
      });
    expect(raid(2)).toEqual({ why: "raid", there: true });
    expect(raid(9).why).not.toBe("raid");
  });

  it("visits an island that is about to feel forgotten, and not one it has just left", () => {
    const seen = (days: number) =>
      firstErrand((game, holding) => {
        game.tick = ticksIn(20);
        holding.visited = game.tick - ticksIn(days);
        holding.stores.provisions = 25;
      });
    expect(seen(STABILITY.lately)).toEqual({ why: "visit", there: true });
    expect(seen(0).why).not.toBe("visit");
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
