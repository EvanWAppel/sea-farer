import { afterEach, describe, expect, it, vi } from "vitest";
import {
  comfortOf,
  eachEats,
  empireLine,
  empireReport,
  handsWanted,
  offersHere,
  raided,
  regionReports,
  standingOf,
  worstFirst,
  worstOn,
} from "../../src/app/empire";
import { officialName } from "../../src/app/places";
import { TOGETHER } from "../../src/content/company-words";
import { CLAIMING, EMPIRE, STAGE_WORDS, WORST } from "../../src/content/empire-words";
import type { Good } from "../../src/content/goods";
import { TROUBLES } from "../../src/content/holding-words";
import { BONUSES, CLAIM, COMFORT, REGION, SUPPLY } from "../../src/content/holdings";
import { QUEUE_WORDS } from "../../src/content/levels";
import { obey } from "../../src/sim/game";
import type { ClaimBar } from "../../src/sim/holdings";
import { bonusOf, regionOf } from "../../src/sim/regions";
import { type Game, type Holding, ticksIn } from "../../src/sim/state";
import { alongside, command } from "../helpers/captains";
import { bringAlongside, emptyIslands, gameByEmptyIsland } from "../helpers/holdings";
import { tended } from "../helpers/offices";
import { gameInPort } from "../helpers/ports";
import { addSite, bareGame, firstOut, hold, islandsIn, islandsOut, pass } from "../helpers/upkeep";

// Raids are another branch's. Here a hand is worth one, and the stronger side always wins.
const militia = vi.hoisted(() => ({ is: 3 }));
/** Set by a test that wants a raid to go some way in particular. */
const chance = vi.hoisted(() => ({ is: null as number | null }));
vi.mock("../../src/sim/raids", async (original) => ({
  ...(await original<typeof import("../../src/sim/raids")>()),
  defenceOf: (_: Game, h: Holding) => h.garrison,
  holdOdds: (defence: number, strength: number) => chance.is ?? (defence >= strength ? 1 : 0.2),
  militiaOf: () => militia.is,
}));
afterEach(() => {
  militia.is = 3;
  chance.is = null;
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

describe("how many islands can be held comfortably", () => {
  const { islands: first, perLevel, strains } = COMFORT;
  const most = first + perLevel;
  const holding = (count: number) => {
    const game = bareGame();
    for (const { id } of game.world.islands.filter((i) => i.id !== game.home).slice(0, count))
      hold(game, id);
    return game;
  };

  it("is said next to how many there are, and what comes of more", () => {
    expect(comfortOf(holding(most))).toEqual({
      says: `${most} of ${most} islands held comfortably.`,
      isOver: false,
    });
    const { says, isOver } = comfortOf(holding(most + 2));
    expect(isOver).toBe(true);
    expect(says).toBe(EMPIRE.over(most + 2, most, Math.round(200 * strains)));
    expect(says).toContain("6% faster");
  });

  it("leaves out those that an office sees to, and says so", () => {
    const { game, holdings } = tended();
    expect(comfortOf(game).says).toBe(
      `${EMPIRE.comfort(0, most)} ${EMPIRE.tended(holdings.length)}`,
    );
  });
});

describe("the worst of what is wrong", () => {
  it("is nothing on an island that is looked after", () => {
    const game = bareGame();
    expect(worstOn(game, content(game, firstOut(game)))).toBeNull();
  });

  it("is a raid that will probably win, before anything else, and not one that won't", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game), { garrison: 2, meal: 1, ...raid(game, 0.8, 5) });
    expect(worstOn(game, holding)).toMatchObject({
      label: "Raid in 0.8 days",
      says: expect.stringMatching(/^Raiders land in 0\.8 days\./),
    });
    Object.assign(holding, raid(game, 0.8, 1));
    expect(worstOn(game, holding)?.label).toBe(TROUBLES.hungry.label);
  });

  it("says how a raid will go by how likely that is, and nothing once it is all but beaten", () => {
    const game = bareGame();
    const holding = content(game, firstOut(game), raid(game, 1, 5));
    const said = (odds: number) => {
      chance.is = odds;
      return worstOn(game, holding)?.says;
    };
    expect(said(0.03)).toContain("almost certainly win");
    expect(said(0.25)).toContain("probably win");
    expect(said(0.5)).toContain("either way");
    for (const odds of [0.72, 0.85, 0.89]) expect(said(odds)).toContain("probably be seen off");
    expect(said(0.92)).toBeUndefined();
  });

  it("only sends the player to meet raiders with muskets aboard, and says what else helps", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game), raid(game, 1, 5));
    const says = () => worstOn(game, holding)?.says;
    game.ship.gear = ["muskets"];
    expect(says()).toMatch(/Land more hands there, or be there to meet them\.$/);
    game.ship.gear = [];
    expect(says()).not.toContain("be there");
    expect(says()).toMatch(/Land more hands there\. A fort would help.* With muskets aboard/);
    holding.building = { id: "fort", ready: game.tick + 1 };
    expect(says()).not.toContain("fort");
    holding.building = { id: "hall", ready: game.tick + 1 };
    expect(says()).toContain("fort");
    holding.buildings.push("fort");
    expect(says()).not.toContain("fort");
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
    const shaken = content(game, firstOut(game, "hard"), { stage: "raids", stability: 30 });
    expect(worstOn(game, shaken)?.label).toBe(WORST.shaken);
  });
});

describe("islands with the worst first", () => {
  it("puts raids it will lose first, then stages, then what is falling, then stability", () => {
    const game = bareGame();
    const [a, b, c, d, e, f] = [...islandsOut(game, "easy")] as [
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

  it("doesn't put a raid first that will be seen off", () => {
    const game = bareGame();
    const [a, b] = islandsOut(game, "easy") as [number, number];
    content(game, a, { ...raid(game, 0.2, 4), stability: 90 });
    content(game, b, { stage: "grumbling", stability: 50 });
    expect(worstFirst(game).map((h) => h.island)).toEqual([b, a]);
  });

  it("lists where raiders are headed by when they land", () => {
    const game = bareGame();
    const [a, b, c, d] = islandsOut(game, "easy") as [number, number, number, number];
    hold(game, a, raid(game, 1.4, 4));
    hold(game, b);
    hold(game, c, raid(game, 0.4, 1));
    hold(game, d, raid(game, 0.9, 9));
    expect(raided(game)).toEqual([c, d, a]);
  });
});

describe("the line on the HUD", () => {
  it("isn't there until an island is held", () => {
    expect(empireLine(bareGame())).toBeNull();
  });

  it("counts the islands and names the worst off", () => {
    const game = bareGame();
    const [a, b] = islandsOut(game, "easy") as [number, number];
    content(game, a);
    expect(empireLine(game)).toEqual({ count: "1 island", worst: null, bad: false });
    hold(game, b, { stage: "unrest", stability: 10, meal: 1 });
    expect(empireLine(game)).toEqual({
      count: "2 islands",
      worst: `${officialName(game, b)}: ${TROUBLES.hungry.label}`,
      bad: true,
    });
  });

  it("raises the alarm for a raid, even on a calm island", () => {
    const game = bareGame();
    content(game, firstOut(game), { garrison: 2, ...raid(game, 1, 5) });
    expect(empireLine(game)).toMatchObject({
      worst: expect.stringContaining("Raid in 1 day"),
      bad: true,
    });
  });
});

describe("the card of an island you hold", () => {
  it("says the stage it is in, then the worst of it", () => {
    const game = bareGame();
    const holding = content(game, firstOut(game));
    expect(standingOf(game, holding)).toBe(`${STAGE_WORDS.calm}. ${WORST.none}`);
    Object.assign(holding, { stage: "raids", stability: 30 });
    expect(standingOf(game, holding)).toMatch(new RegExp(`^${STAGE_WORDS.raids}\\. .*keep it fed`));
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
    const { net, forces, leaving, food } = reportOn(game);
    expect(net).toBeCloseTo(forces.reduce((sum, f) => sum + f.by, 0));
    expect(net).toBeLessThan(0);
    expect(leaving).toMatch(/^Lost in \d days if you leave it$/);
    expect(food).toBe(EMPIRE.foodless);
  });

  it("calls an island safe to leave, but never with a raid on its way", () => {
    const game = bareGame();
    const island = firstOut(game);
    addSite(game, island, "garden");
    const holding = content(game, island, { garrison: 1, buildings: ["hall", "fort"] });
    expect(reportOn(game).leaving).toBe(EMPIRE.safe);
    Object.assign(holding, raid(game, 1, 1));
    expect(reportOn(game).leaving).toBeNull();
    // It can still be lost for other reasons, and that is worth saying.
    Object.assign(holding, { buildings: [], garrison: 0, meal: 1, stability: 20 });
    game.world.sites = [];
    holding.stores.provisions = 0;
    expect(reportOn(game).leaving).toMatch(/^Lost/);
  });

  it("says that the hands are enough once they are, and not one short of it", () => {
    const game = bareGame();
    const holding = content(game, firstOut(game), { garrison: 1 });
    expect(reportOn(game).hands).toBe("1 of the 2 it wants");
    holding.garrison = 2;
    expect(reportOn(game).hands).toBe("2, which is enough");
  });

  it("mentions a port's coin, and what the workshop is making", () => {
    const { game, port } = gameInPort();
    const holding = content(game, port.island);
    expect(reportOn(game)).toMatchObject({
      makes: expect.stringContaining(`${SUPPLY.tithe} coin a day`),
      workshop: null,
    });
    holding.jobs = [{ recipe: "planks", ticks: ticksIn(0.5) }];
    expect(reportOn(game).workshop).toBe("Saw planks. Ready in 0.5 days.");
    holding.jobs.push({ recipe: "canvas", ticks: ticksIn(1) }, { recipe: "planks", ticks: 9 });
    expect(reportOn(game).workshop).toBe(`Saw planks. Ready in 0.5 days. ${QUEUE_WORDS.behind(2)}`);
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

  /** Goods a day that end up in the stores, over a good while. */
  const gains = (game: Game, holding: Holding, days: number, counted: Good[]) => {
    const total = () => counted.reduce((sum, g) => sum + holding.stores[g], 0);
    const before = total();
    pass(game, days);
    return (total() - before) / days;
  };
  const perDay = (says: string | undefined) => Number(says?.match(/([\d.]+) a day/)?.[1]);

  it.each([
    [["garden"], 0, ["provisions"]],
    [["garden"], 1, ["provisions"]],
    [["garden", "timber"], 0, ["timber"]],
    [["garden", "timber"], 3, ["timber"]],
    [["garden", "garden", "ore"], 0, ["provisions", "ore"]],
    [["timber"], 2, ["timber"]],
  ] as const)("says what is left to keep where there is %j and a garrison of %d", (...given) => {
    const [sites, garrison, counted] = given;
    const game = bareGame();
    const island = firstOut(game);
    for (const site of sites) addSite(game, island, site);
    const holding = hold(game, island, { garrison, buildings: ["hall", "fort", "storehouse"] });
    holding.stores.provisions = 45;
    const { makes } = reportOn(game);
    expect(makes.includes("besides what they eat")).toBe(sites.some((s) => s === "garden"));
    // To the nearest tenth, and give or take the one that is half made.
    expect(Math.abs(perDay(makes) - gains(game, holding, 20, [...counted]))).toBeLessThan(0.11);
  });

  it("says what each hand eats there, which is half as much with the larders full", () => {
    const game = bareGame();
    const region = game.world.regions.find((r) => r.ring !== "hub" && bonusOf(r.id) === "larder");
    const islands = islandsIn(game, region?.id ?? -1).slice(0, REGION.hold);
    const [first] = islands.map((id) => hold(game, id));
    expect(eachEats(game, first as Holding)).toBeCloseTo(SUPPLY.hand / 2);
    game.holdings.pop();
    expect(eachEats(game, first as Holding)).toBeCloseTo(SUPPLY.hand);
  });

  it("counts a fort as half the hands wanted", () => {
    const game = bareGame();
    const holding = hold(game, firstOut(game, "middling"));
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

describe("the regions", () => {
  it("come with the one nearest to being yours first", () => {
    const game = bareGame();
    const from = regionOf(game, game.home);
    const [one, two] = game.world.regions
      .filter((r) => r.ring !== "hub" && r.id !== from)
      .map((r) => r.id) as [number, number];
    for (const id of islandsIn(game, one).slice(0, 1)) hold(game, id);
    for (const id of islandsIn(game, two).slice(0, 3)) hold(game, id);
    expect(regionReports(game).map((r) => [r.region, r.counted])).toEqual([
      [two, 3],
      ...(one < from ? [one, from] : [from, one]).map((id) => [id, 1]),
    ]);
  });
});

describe("ways to claim an island", () => {
  it("has words for everything that can stand in the way", () => {
    const facts = { goodwill: 10, lacks: "ore", coin: 40, missing: "3 planks" };
    const bars = Object.keys(CLAIMING.bars) as ClaimBar[];
    expect(new Set(bars.map((bar) => CLAIMING.bars[bar](facts))).size).toBe(bars.length);
  });

  it("offers a show of arms without a militia on an empty shore", () => {
    const { game } = gameByEmptyIsland();
    game.ship.gear = ["muskets"];
    expect(offersHere(game).find((o) => o.how === "force")).toMatchObject({
      costs: CLAIMING.showOfForce,
      bar: null,
      defenders: null,
      company: null,
      war: null,
    });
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

  it("says who else would come to an attack, on either side", () => {
    const { game } = gameInPort();
    game.ship.gear = ["muskets"];
    const force = () => offersHere(game).find((o) => o.how === "force");
    expect(force()?.company).toBeNull();
    alongside(game, command(game, {}, { name: "Tamsin Orr" }));
    expect(force()?.company).toBe(TOGETHER.would.you("Tamsin Orr"));
    expect(offersHere(game).find((o) => o.how === "agreement")?.company).toBeNull();
  });

  it("promises what the island would keep with the hands it begins with", () => {
    const { game, island } = gameByEmptyIsland();
    game.world.sites = [];
    addSite(game, island.id, "garden");
    addSite(game, island.id, "timber");
    Object.assign(game.ship.hold, CLAIM.outpost);
    const before = structuredClone(game);
    const said = offersHere(game)[0]?.gives;
    // Only asked, not done.
    expect(game).toEqual(before);
    expect(said).toBe("Timber, 0.6 a day, besides what they eat.");
    obey(game, { type: "claim", how: "outpost" });
    Object.assign(game.holdings[0]?.stores ?? {}, { provisions: 30 });
    pass(game, 10.2);
    expect(game.holdings[0]?.stores.timber).toBe(6);

    // The one hand takes nearly all of what a garden alone would leave.
    const alone = gameByEmptyIsland();
    alone.game.world.sites = [];
    addSite(alone.game, alone.island.id, "garden");
    expect(offersHere(alone.game)[0]?.gives).toBe("Provisions, 0.1 a day, besides what they eat.");
    alone.game.world.sites = [];
    addSite(alone.game, alone.island.id, "ore");
    expect(offersHere(alone.game)[0]?.gives).toBe("Ore, 1.2 a day in all.");
  });

  it("promises what a port would keep with nobody stationed there, once it settles", () => {
    const { game, port } = gameInPort();
    game.world.sites = [];
    addSite(game, port.island, "garden");
    const stock = structuredClone(port.stock);
    for (const { gives } of offersHere(game))
      expect(gives).toMatch(/^Provisions, 0\.5 a day, besides what they eat;/);
    expect(port.stock).toEqual(stock);
  });

  it("doesn't promise a harbour or coin from an island with neither", () => {
    const { game } = gameByEmptyIsland();
    expect(offersHere(game)[0]?.gives).not.toMatch(/harbour|coin/);
    expect(offersHere(gameInPort().game)[0]?.gives).toMatch(/harbour and market, and 3 coin/);
  });

  it("means the nearer of two islands in reach", () => {
    const { game, island } = gameByEmptyIsland();
    const other = emptyIslands(game).find((i) => i.id !== island.id);
    if (!other) throw new Error("no other island");
    for (const [gap, nearer] of [
      [20, other],
      [150, island],
    ] as const) {
      bringAlongside(game, other.id, gap);
      // Only the first shore has no contact. Each way goes to its nearest eligible island.
      expect(offersHere(game).map(({ island, how }) => [island, how])).toEqual([
        [nearer.id, "outpost"],
        [island.id, "force"],
      ]);
    }
  });

  it("charges what it says", () => {
    const { game, port } = gameInPort();
    Object.assign(port, { goodwill: CLAIM.most });
    game.coin = 1000;
    const asks = () => offersHere(game).find((o) => o.how === "agreement")?.costs;
    expect(asks()).not.toContain("More goodwill");
    port.goodwill = 80;
    const said = asks();
    expect(said).toContain("More goodwill would bring it down");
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
