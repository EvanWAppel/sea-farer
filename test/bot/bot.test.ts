import { describe, expect, it } from "vitest";
import { newBot, play, safe, think } from "../../src/bot/bot";
import { type Goods, RECIPE_IDS, RECIPES } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import { tooDeepAt } from "../../src/sim/deeps";
import { draftBetween } from "../../src/sim/depths";
import { levelOf, TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { type Command, type Game, newGame, obey, step } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
import { fresh } from "../helpers/fresh";
import { anchorAt, anchorHome, siteOf } from "../helpers/game";

// `pnpm bot` measures balance over many planets. These only prove that the milestone can be played
// from an empty hold to an armed skiff, by the same orders a player gives.
describe("a whole M2 game", () => {
  it.each(["alpha", "beta", "gamma"])("ends with an armed skiff: %s", (seed) => {
    const report = play(seed, ["muskets"]);
    expect(report.stuck).toBeNull();
    expect(report.minutes[0]).toBeGreaterThan(8);
    expect(report.minutes[0]).toBeLessThan(60);
    expect(report.trips).toBeGreaterThanOrEqual(2);
  });

  it.each(["steam", "solar"] as const)("can be started, and got as far, with %s", (drive) => {
    const report = play("alpha", ["muskets"], 2, 60, false, drive);
    expect(report.stuck).toBeNull();
    expect(report.minutes[0]).toBeGreaterThan(8);
    expect(report.minutes[0]).toBeLessThan(60);
  });
});

describe("at anchor beside what it came for", () => {
  it("goes back to work, if something has stopped it", () => {
    const game = newGame("campaign-1");
    const site = siteOf(game, "ore");
    anchorAt(game, site);
    Object.assign(site, { known: true, stock: site.max, unease: 0 });
    const bot = newBot(["muskets"]);
    bot.goal = { for: "site", site: site.id, at: { x: game.ship.x, y: game.ship.y } };
    game.work = null;
    expect(think(game, bot)).toEqual([{ type: "work", on: true }]);
  });
});

it("goes round again when it has been everywhere and what it wants has run out", () => {
  const game = newGame("campaign-1");
  anchorHome(game);
  game.ship.hold = noGoods({ provisions: 20 });
  for (const site of game.world.sites) site.stock = 0;
  const bot = newBot(["muskets"]);
  bot.visited = game.world.islands.map((i) => i.id);
  bot.searched = game.world.regions.map((r) => r.id);
  for (let i = 0; i < 3; i++) step(game, think(game, bot));
  expect(bot.goal?.for).toBe("look");
  expect(game.ship.anchored).toBe(false);
});

describe("at home with the goods for something", () => {
  const atHome = fresh(() => {
    const game = newGame("campaign-1");
    anchorHome(game);
    game.ship.hold = noGoods({ provisions: 20 });
    return game;
  });

  /** At anchor at home with nothing to put away or mend, and these in the stores. */
  function stocked(stores: Partial<Goods>): Game {
    const game = atHome();
    game.stores = noGoods(stores);
    return game;
  }
  const crafts = (orders: Command[]) =>
    orders.flatMap((order) => (order.type === "craft" ? [order.recipe] : []));

  it("never asks for what its level doesn't allow, and isn't refused", () => {
    const { needs, level } = RECIPES.guns;
    expect(level).toBeGreaterThan(1);
    const game = stocked(needs);
    const bot = newBot(["guns"]);
    expect(levelOf(game)).toBe(1);
    expect(crafts(think(game, bot))).toEqual([]);
    expect(game.jobs).toEqual([]);
    game.xp = xpFor(level) - 1;
    expect(crafts(think(game, bot))).toEqual([]);
    game.xp = xpFor(level);
    // The level brings a choice as well, which is made first.
    step(game, think(game, bot));
    const orders = think(game, bot);
    expect(orders).toEqual([{ type: "craft", recipe: "guns" }]);
    expect(orders.flatMap((order) => obey(game, order))).toEqual([]);
  });

  it("gets on with what its level does allow on the way to it", () => {
    const { metal = 0, ...rest } = RECIPES.guns.needs;
    expect(metal).toBeGreaterThan(0);
    expect(RECIPES.metal.level).toBe(1);
    const game = stocked({ ...rest, ...RECIPES.metal.needs });
    expect(think(game, newBot(["guns"]))).toEqual([{ type: "craft", recipe: "metal" }]);
    // Whatever it picks, at any level, is something that level can make.
    for (const recipe of RECIPE_IDS) {
      for (let level = 1; level <= TOP_LEVEL; level++) {
        const at = stocked({ ...RECIPES[recipe].needs });
        at.xp = xpFor(level);
        for (const made of crafts(think(at, newBot([recipe]))))
          expect(RECIPES[made].level, `${made} at level ${level}`).toBeLessThanOrEqual(level);
      }
    }
  });

  it("asks for one thing at a time, and waits while something made hasn't been handed over", () => {
    const game = stocked(RECIPES.muskets.needs);
    const bot = newBot(["muskets"]);
    game.jobs = [{ recipe: "planks", ticks: 0 }];
    expect(crafts(think(game, bot))).toEqual([]);
    game.jobs = [];
    expect(crafts(think(game, bot))).toEqual(["muskets"]);
  });
});

describe("where it will go", () => {
  it("is anywhere its hull can sail to, and nowhere else", () => {
    const game = newGame("campaign-1");
    const home = islandById(game.world, game.home);
    const open = () => game.world.islands.filter((i) => i.region !== 0 && safe(i, game));
    // A skiff has its own cluster, and nothing across deep water.
    const near = open();
    expect(near.length).toBeGreaterThan(7);
    for (const { region } of near) expect(region).toBe(home.region);
    Object.assign(game.ship, { kind: "sloop", hands: HULLS.sloop.minHands });
    const far = open();
    expect(new Set(far.map((i) => i.region)).size).toBe(5);
    for (const i of far) expect(game.world.regions[i.region]?.difficulty).toBeLessThanOrEqual(2);
    Object.assign(game.ship, { kind: "brig", drive: "diesel", gear: ["strakes"] });
    expect(new Set(open().map((i) => i.region)).size).toBeGreaterThan(8);
    for (const i of far) expect(draftBetween(game.world, home, i)).not.toBe("ocean");
  });

  it("never takes it out of its depth, from an empty hold to an armed skiff", () => {
    const game = newGame("campaign-2");
    const bot = newBot(["muskets"]);
    let [ticks, wet] = [0, 0];
    while (!game.ship.gear.includes("muskets") && game.tick < 3 * 3600 * TICKS_PER_SECOND) {
      step(game, think(game, bot));
      for (let i = 1; i < 5; i++) step(game, []);
      ticks++;
      if (tooDeepAt(game) > 0) wet++;
    }
    expect(game.ship.gear).toContain("muskets");
    expect(wet / ticks).toBeLessThan(0.02);
  });
});

describe("at home with a hold that is full", () => {
  it("doesn't go on asking for fuel there is no room for", () => {
    const game = newGame("full", "steam");
    anchorHome(game);
    Object.assign(game.ship, { hold: noGoods({ timber: 11, provisions: 18 }) });
    game.stores.timber = 11;
    const bot = newBot(["muskets"]);
    for (let i = 0; i < 5; i++) for (const order of think(game, bot)) obey(game, order);
    expect(think(game, bot).filter((o) => o.type === "load")).toEqual([]);
  });
});

describe("at home with more food than there is room for beside the fuel", () => {
  it("puts some of it ashore and goes out again", () => {
    const game = newGame("fed", "steam");
    anchorHome(game);
    Object.assign(game.ship, { hold: noGoods({ timber: 12, provisions: 16 }) });
    const bot = newBot(["muskets"]);
    const asked: string[] = [];
    for (let i = 0; i < 8 && game.ship.anchored; i++)
      for (const order of think(game, bot)) {
        asked.push(order.type);
        obey(game, order);
      }
    expect(asked).toContain("store");
    expect(game.ship.hold.provisions).toBe(10);
    expect(bot.goal?.for).not.toBe("home");
  });
});

describe("after losing a ship", () => {
  it("doesn't go back to look at what it was lost on the way to", () => {
    const game = newGame("campaign-1");
    // In something that can cross to another region, or there would be nowhere else to look.
    Object.assign(game.ship, { kind: "sloop", hands: HULLS.sloop.minHands });
    for (const land of game.world.islands) land.seen = false;
    // Nor home's own sites, which would be somewhere to go before looking for any.
    for (const site of game.world.sites) site.known = false;
    const bot = newBot(["muskets"]);
    think(game, bot);
    const first = bot.goal;
    expect(first?.for).toBe("look");
    think(game, bot);
    expect(bot.goal).toBe(first);
    game.losses++;
    think(game, bot);
    expect(bot.goal).toMatchObject({ for: "look" });
    expect(bot.goal?.at).not.toEqual(first?.at);
  });

  it("doesn't go round an island that has already cost it one", () => {
    const game = newGame("campaign-1");
    const bot = newBot(["muskets"]);
    const [island] = game.world.islands.filter((i) => i.id !== game.home);
    const { id, x, y } = island as { id: number; x: number; y: number };
    bot.goal = { for: "look", at: { x, y }, near: 200, island: id };
    game.losses++;
    think(game, bot);
    expect(bot.visited).toContain(id);
  });
});

it("keeps collecting while provisions fill the larder but freight is only half full", () => {
  const game = newGame("campaign-1");
  const site = siteOf(game, "ore");
  anchorAt(game, site);
  Object.assign(site, { known: true, stock: site.max, unease: 0 });
  game.ship.hold = noGoods({ provisions: 18, fibre: 20 });
  game.stores = noGoods();
  const bot = newBot(["muskets"]);
  think(game, bot);
  expect(bot.goal?.for).toBe("site");
});
