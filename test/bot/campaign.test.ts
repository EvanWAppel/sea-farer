import { describe, expect, it } from "vitest";
import { endowRegions, WANT } from "../../src/bot/campaign";
import { command, payroll, servedBy } from "../../src/bot/captains";
import { newLandlord, rule } from "../../src/bot/empire";
import { dueIn, larderFor } from "../../src/bot/outlook";
import { ashore } from "../../src/bot/quay";
import { GOOD_IDS } from "../../src/content/goods";
import { BUILDINGS, OFFICE, REGION } from "../../src/content/holdings";
import { type Game, newGame, obey } from "../../src/sim/game";
import { controlled, regionOf } from "../../src/sim/regions";
import { type Holding, ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { layUp } from "../helpers/fleet";
import { anchorBy, anchorHome } from "../helpers/game";
import { tended } from "../helpers/offices";
import { commission } from "../helpers/routes";
import { bareGame, hold, islandsIn, islandsOut, pass } from "../helpers/upkeep";

/** Armed, well off and well manned, with the whole planet on the chart, in a ship that will do. */
function ready(game: Game): Game {
  Object.assign(game.ship, { kind: "sloop", gear: ["muskets", "sails", "hold"], hands: 12 });
  game.ship.hold.provisions = 30;
  for (const land of game.world.islands) land.seen = true;
  game.coin = 2000;
  return game;
}

/** What it sets out to put together next. */
function nextProject(game: Game) {
  const me = newLandlord(WANT);
  rule(game, me);
  return me.project;
}

const content = { garrison: 6, stability: 90 };

describe("what a campaign does next", () => {
  it("finishes the region it has most of, before any nearer island", () => {
    const game = ready(bareGame());
    const [first, second] = islandsOut(game, "inner") as [number, number];
    for (const id of [first, second]) hold(game, id, content).stores.provisions = 25;
    const project = nextProject(game);
    expect(project).toMatchObject({ what: "claim" });
    expect(regionOf(game, project?.island as number)).toBe(regionOf(game, first));
  });

  it("builds an office in a region as soon as it controls it, and at home for home's", () => {
    const game = ready(bareGame());
    const its = islandsOut(game, "inner").slice(0, REGION.hold);
    for (const id of its) hold(game, id, content).stores.provisions = 25;
    const project = nextProject(game);
    expect(project).toMatchObject({ what: "build", building: "office" });
    expect(its).toContain(project?.island);

    const other = ready(bareGame());
    for (const id of islandsIn(other, regionOf(other, other.home)).slice(0, REGION.hold - 1))
      hold(other, id, content).stores.provisions = 25;
    expect(nextProject(other)).toMatchObject({ building: "office", island: other.home });
  });

  it("puts off both when it couldn't pay for another", () => {
    const game = ready(bareGame());
    for (const id of islandsOut(game, "inner").slice(0, REGION.hold))
      hold(game, id, content).stores.provisions = 25;
    game.coin = OFFICE.coin;
    expect(nextProject(game)).not.toMatchObject({ building: "office" });
  });
});

describe("a campaign out for food", () => {
  /** Whether it is still after food, having called for some at this many places a moment ago. */
  const stillAfter = (calls: number, aboard: number) => {
    const game = ready(bareGame());
    hold(game, islandsOut(game, "inner")[0] as number, content);
    game.coin = 0;
    game.stores.provisions = 40;
    game.ship.hold.provisions = aboard;
    const me = newLandlord(WANT);
    for (let i = 0; i < calls; i++) me.done[`food:${i}:-:`] = game.tick;
    rule(game, me);
    return me.errand?.why === "food";
  };

  it("gives it up after two calls, unless its own crew would go hungry", () => {
    expect(stillAfter(0, 14)).toBe(true);
    expect(stillAfter(2, 14)).toBe(false);
    expect(stillAfter(2, 2)).toBe(true);
  });
});

describe("a region with an office", () => {
  it("wants nothing brought, by the player or a captain, but hands", () => {
    const { game, others } = tended(1000, { garrison: 2 });
    const first = others[0] as Holding;
    commission(game, game.home, { order: { kind: "supply", from: game.home, to: first.island } });
    pass(game, 10);
    expect([larderFor(game, first), dueIn(game, first)]).toEqual([0, Number.POSITIVE_INFINITY]);
    expect(servedBy(game)).toEqual([]);
    first.garrison = 0;
    game.ship.hands = 5;
    expect(dueIn(game, first)).toBeLessThan(1);
    game.offices.open = [];
    expect(larderFor(game, first)).toBeGreaterThan(0);
    expect(servedBy(game)).toContain(first);
  });

  it("has coin kept for its office", () => {
    const { game } = tended();
    expect(payroll(game)).toBeGreaterThanOrEqual(2 * OFFICE.coin);
  });

  it("still has what it made brought home, from wherever that is worth most", () => {
    const { game, others } = tended();
    const [less, more] = others as [Holding, Holding];
    more.stores.salvage = 9;
    less.stores.fibre = 9;
    commission(game, game.home);
    expect(command(game, 0)).toMatchObject({ order: { kind: "supply", to: more.island } });
  });

  it("is worth a ship for one captain, and nobody gets one before there is an office", () => {
    const laysDown = (open: boolean) => {
      const { game } = tended();
      anchorHome(game);
      if (!open) game.offices.open = [];
      for (const good of GOOD_IDS) game.stores[good] = 60;
      return doAll(game).includes("build-ship");
    };
    expect([laysDown(false), laysDown(true)]).toEqual([false, true]);
  });

  it("isn't put in the hands of a captain who has had enough", () => {
    const { game } = tended();
    commission(game, game.home, { loyalty: 0 });
    expect(command(game, 0)).toBeNull();
  });
});

/** Do everything it can think of at anchor here. */
function doAll(game: Game, me = newLandlord(WANT)): string[] {
  const did: string[] = [];
  for (let order = ashore(game, me); order; order = ashore(game, me)) {
    expect(obey(game, order).filter((e) => e.type === "refused")).toEqual([]);
    did.push(order.type);
    if (did.length > 60) throw new Error(`going in circles: ${did.slice(-8)}`);
  }
  return did;
}

describe("at a quay, on a campaign", () => {
  it("moves to a bigger ship, and takes what was fitted along", () => {
    const game = bareGame();
    anchorHome(game);
    Object.assign(game.ship, { hands: 5, gear: ["muskets"] });
    layUp(game, "sloop");
    game.stores.provisions = 60;
    doAll(game);
    expect(game.ship.kind).toBe("sloop");
    expect(game.ship.gear).toContain("muskets");
    expect(game.ship.hands).toBeGreaterThanOrEqual(5);
  });

  it("delivers an office in two loads, and leaves the first one there", () => {
    const game = bareGame();
    const its = islandsOut(game, "inner").slice(0, REGION.hold);
    const [holding] = its.map((id) => hold(game, id, content)) as [Holding];
    anchorBy(game, islandById(game.world, holding.island));
    const { needs } = BUILDINGS.office;
    const me = newLandlord(WANT);
    me.project = { what: "build", building: "office", island: holding.island, needs };
    game.coin = 0;
    game.ship.hold.planks = needs.planks;
    doAll(game, me);
    expect(holding.stores.planks).toBe(needs.planks);
    expect(holding.building).toBeNull();
    const { canvas, metal, salvage } = needs;
    Object.assign(game.ship.hold, { canvas, metal, salvage });
    doAll(game, me);
    expect(holding.building?.id).toBe("office");
  });
});

describe("regions to be given at the start", () => {
  it("are controlled, and have an office each", () => {
    const game = newGame("campaign-0");
    endowRegions(game, 5, 1000);
    expect(controlled(game).filter(Boolean)).toHaveLength(5);
    pass(game, 0.01);
    expect(game.offices.open).toHaveLength(5);
    expect(game.holdings.every((h) => h.garrison >= 2)).toBe(true);
    expect(game.tick).toBeLessThan(ticksIn(1));
  });
});
