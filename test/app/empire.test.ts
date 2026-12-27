import { afterEach, describe, expect, it, vi } from "vitest";
import {
  empireLine,
  empireReport,
  handsWanted,
  nameOf,
  offersHere,
  regionReports,
  worstFirst,
  worstOn,
} from "../../src/app/empire";
import { CLAIMING, EMPIRE, WORST } from "../../src/content/empire-words";
import { TROUBLES } from "../../src/content/holding-words";
import { BONUSES, CLAIM, REGION, SUPPLY } from "../../src/content/holdings";
import { obey } from "../../src/sim/game";
import type { ClaimBar } from "../../src/sim/holdings";
import { bonusOf, regionOf } from "../../src/sim/regions";
import { type Game, type Holding, ticksIn } from "../../src/sim/state";
import { emptyIslands, gameByEmptyIsland } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { addSite, bareGame, firstOut, hold, islandsIn, islandsOut } from "../helpers/upkeep";

// Raids are another branch's. Here a hand is worth one, and the stronger side always wins.
const militia = vi.hoisted(() => ({ is: 3 }));
vi.mock("../../src/sim/raids", async (original) => ({
  ...(await original<typeof import("../../src/sim/raids")>()),
  defenceOf: (_: Game, h: Holding) => h.garrison,
  holdOdds: (defence: number, strength: number) => (defence >= strength ? 1 : 0.2),
  militiaOf: () => militia.is,
}));
afterEach(() => {
  militia.is = 3;
});

const raid = (game: Game, days: number, strength: number) => ({
  raid: { lands: game.tick + ticksIn(days), strength },
});
/** Fed, guarded and just seen: nothing wrong with it. */
const content = (game: Game, island: number, more: Partial<Holding> = {}) => {
  const holding = hold(game, island, { garrison: 6, ...more });
  holding.stores.provisions = 30;
  return holding;
};

describe("the worst of what is wrong", () => {
  it("is nothing on an island that is looked after", () => {
    const game = bareGame();
    expect(worstOn(game, content(game, firstOut(game)))).toBeNull();
  });

  it("is a raid that will probably win, before anything else, and not one that won't", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game), { garrison: 2, meal: 1, ...raid(game, 0.8, 5) });
    expect(worstOn(game, holding)).toEqual({
      label: "Raid in 0.8 days",
      says: WORST.raid.says(0.8),
    });
    Object.assign(holding, raid(game, 0.8, 1));
    expect(worstOn(game, holding)?.label).toBe(TROUBLES.hungry.label);
  });

  it("is food that is about to run out, before too few hands", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game));
    holding.stores.provisions = 0;
    expect(worstOn(game, holding)?.label).toBe(WORST.food.label);
    holding.stores.provisions = 20;
    expect(worstOn(game, holding)?.label).toBe(TROUBLES.bare.label);
  });

  it("always says what fixes it", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game), { meal: 1 });
    expect(worstOn(game, holding)?.says).toBe("There is nothing to eat: bring provisions.");
    // Whatever upset it is over, and it hasn't noticed yet.
    const shaken = content(game, firstOut(game, "rim"), { stage: "raids", stability: 30 });
    expect(worstOn(game, shaken)?.label).toBe(WORST.shaken);
  });
});

describe("islands with the worst first", () => {
  it("puts raids it will lose first, then stages, then what is falling, then stability", () => {
    const game = bareGame();
    const [a, b, c, d, e, f] = [...islandsOut(game, "inner")] as [
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    content(game, a, { stability: 90 });
    content(game, b, { stability: 58 });
    hold(game, c, { stability: 80 }).stores.provisions = 0;
    Object.assign(game.holdings[2] as Holding, { meal: 1 });
    content(game, d, { stage: "grumbling", stability: 50 });
    content(game, e, { garrison: 1, ...raid(game, 1.4, 4) });
    content(game, f, { garrison: 1, ...raid(game, 0.4, 4) });
    expect(worstFirst(game).map((h) => h.island)).toEqual([f, e, d, c, b, a]);
  });
});

describe("the line on the HUD", () => {
  it("isn't there until an island is held", () => {
    expect(empireLine(bareGame())).toBeNull();
  });

  it("counts the islands and names the worst off", () => {
    const game = bareGame();
    const [a, b] = islandsOut(game, "inner") as [number, number];
    content(game, a);
    expect(empireLine(game)).toEqual({ count: "1 island", worst: null, bad: false });
    hold(game, b, { stage: "unrest", stability: 10, meal: 1 });
    expect(empireLine(game)).toEqual({
      count: "2 islands",
      worst: `${nameOf(game, b)}: ${TROUBLES.hungry.label}`,
      bad: true,
    });
  });
});

describe("the report on an island", () => {
  const reportOn = (game: Game) => {
    const [first] = empireReport(game).islands;
    if (!first) throw new Error("no report");
    return first;
  };

  it("adds the forces up, and says how long is left", () => {
    const game = bareGame();
    hold(game, firstOut(game), { meal: 1 });
    const { net, forces, left, food } = reportOn(game);
    expect(net).toBeCloseTo(forces.reduce((sum, f) => sum + f.by, 0));
    expect(net).toBeLessThan(0);
    expect(left).toBeGreaterThan(1);
    expect(food).toBe(EMPIRE.foodless);
  });

  it("gives words to food that never runs out", () => {
    const game = bareGame();
    const island = firstOut(game);
    addSite(game, island, "garden");
    content(game, island, { garrison: 0 });
    expect(reportOn(game)).toMatchObject({ food: "Grows all it eats", hungry: false });
    expect(JSON.stringify(reportOn(game))).not.toContain("Infinity");
  });

  it("says what is made, and why nothing is", () => {
    const game = bareGame();
    const island = firstOut(game);
    const holding = content(game, island);
    expect(reportOn(game).makes).toBe(EMPIRE.makesNothing);
    addSite(game, island, "timber");
    addSite(game, island, "ore");
    expect(reportOn(game).makes).toBe("Timber and ore, 1.2 a day in all");
    holding.stores.timber = SUPPLY.room;
    expect(reportOn(game).makes).toBe("Ore, 1.2 a day in all");
    holding.stores.ore = SUPPLY.room;
    expect(reportOn(game).makes).toBe(EMPIRE.full);
    holding.stage = "unrest";
    expect(reportOn(game).makes).toBe(EMPIRE.idle);
  });

  it("doesn't promise provisions from an island that eats them all", () => {
    const game = bareGame();
    const island = firstOut(game);
    addSite(game, island, "garden");
    content(game, island, { garrison: 6 });
    expect(reportOn(game).makes).toBe(EMPIRE.eaten);
  });

  it("counts a fort as half the hands wanted", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game, "middle"));
    expect(handsWanted(game, holding)).toBe(4);
    holding.buildings.push("fort");
    expect(handsWanted(game, holding)).toBe(2);
  });
});

describe("the report on a region", () => {
  it("counts home, leaves out islands in open unrest, and says whose it is", () => {
    const game = bareGame();
    const region = regionOf(game, game.home);
    const [a, b] = islandsIn(game, region) as [number, number];
    expect(regionReports(game)).toHaveLength(1);
    hold(game, a);
    expect(regionReports(game)[0]).toMatchObject({
      counted: 2,
      unrest: 0,
      home: true,
      ours: false,
    });
    const last = hold(game, b);
    expect(regionReports(game)[0]).toMatchObject({ counted: REGION.hold, ours: true });
    last.stage = "unrest";
    expect(regionReports(game)[0]).toMatchObject({ counted: 2, unrest: 1, ours: false });
    expect(regionReports(game)[0]?.bonus.name).toBe(BONUSES[bonusOf(region)].name);
  });
});

describe("ways to claim an island", () => {
  it("has words for everything that can stand in the way", () => {
    const facts = { goodwill: 10, lacks: "ore", coin: 40, missing: "3 planks" };
    const bars = Object.keys(CLAIMING.bars) as ClaimBar[];
    expect(new Set(bars.map((bar) => CLAIMING.bars[bar](facts))).size).toBe(bars.length);
  });

  it("says which goods are missing for an outpost, and nothing once they are there", () => {
    const { game } = gameByEmptyIsland();
    game.ship.hold.planks = 2;
    const [offer] = offersHere(game);
    expect(offer?.costs).toContain("6 planks, 3 canvas and 4 provisions");
    expect(offer?.bar).toContain("4 planks, 3 canvas and 4 provisions");
    Object.assign(game.ship.hold, CLAIM.outpost);
    expect(offersHere(game)[0]?.bar).toBeNull();
    game.ship.hands = 1;
    expect(offersHere(game)[0]?.bar).toMatch(/spare anybody/);
  });

  it("says what a port wants, what is short, and how its defenders look", () => {
    const { game, port } = gameInPort();
    game.coin = 100;
    Object.assign(game.ship, { hands: 3, hull: 100, rig: 100, gear: [] });
    const offer = (how: string) => offersHere(game).find((o) => o.how === how);
    expect(offer("agreement")?.bar).toContain(`goodwill is ${port.goodwill}`);
    port.goodwill = CLAIM.goodwill;
    expect(offer("agreement")?.costs).toContain("250 coin");
    expect(offer("agreement")?.bar).toContain("150 coin short");
    expect(offer("force")?.bar).toMatch(/muskets/);
    expect(offer("force")?.gives).toContain(CLAIMING.later);
    game.ship.gear = ["muskets"];
    expect(offer("force")).toMatchObject({ bar: null, defenders: "About as strong as you" });
    militia.is = 9;
    expect(offer("force")?.defenders).toBe("Far too many for you");
  });

  it("charges what it says", () => {
    const { game, port } = gameInPort();
    Object.assign(port, { goodwill: 80 });
    game.coin = 1000;
    const said = offersHere(game).find((o) => o.how === "agreement")?.costs;
    obey(game, { type: "claim", how: "agreement" });
    expect(said).toContain(`${1000 - game.coin} coin`);
    expect(offersHere(game).some((o) => o.island === port.island)).toBe(false);
  });

  it("has nothing to offer at sea", () => {
    const { game } = gameByEmptyIsland();
    game.ship.anchored = false;
    expect(offersHere(game)).toEqual([]);
    expect(emptyIslands(game).length).toBeGreaterThan(0);
  });
});
