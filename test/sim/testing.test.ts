import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HAGGLE } from "../../src/content/boats";
import { CAPTAINS, HABITS, type Habit, LOYALTY } from "../../src/content/captains";
import { PEOPLE, ROLES, TRAITS, type Trait } from "../../src/content/crew";
import { REFITS } from "../../src/content/drives";
import { GOOD_IDS, GOODS, type Goods, RECIPE_IDS, RECIPES } from "../../src/content/goods";
import { HARBOUR_LEVELS } from "../../src/content/harbour";
import { BUILDINGS, CLAIM, OFFICE } from "../../src/content/holdings";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { QUEUE } from "../../src/content/levels";
import { PORTS } from "../../src/content/ports";
import { NEWS, type NewsClass, TREATY } from "../../src/content/powers";
import { RELICS } from "../../src/content/rim";
import { TALES } from "../../src/content/tales";
import { TEST_GAME } from "../../src/content/test-games";
import { TRADES, type Trade } from "../../src/content/trades";
import { CREW, HULL, REGIONS, RIG } from "../../src/content/tuning";
import { roomFor } from "../../src/sim/cargo";
import { levelOf, TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { type Command, embark, type Game, newGame, obey, step } from "../../src/sim/game";
import { askingPrice } from "../../src/sim/holdings";
import { toHand } from "../../src/sim/port";
import { inHand, roomOn, waitingOn } from "../../src/sim/queue";
import { parseSave, SaveError, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { addRelic, outThere } from "../helpers/edge";
import { awayYard } from "../helpers/fleet";
import { anchorBy, anchorHome, ofType, run } from "../helpers/game";
import { emptyIslands } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";

const planets = new Map<string, Game>();
/** A game at anchor at home. Planets are slow to make, so each is made once. */
function atHome(testing: boolean, seed = "test game"): Game {
  const key = `${seed}:${testing}`;
  if (!planets.has(key)) planets.set(key, newGame(seed, "sail", testing));
  const game = structuredClone(planets.get(key) as Game);
  anchorHome(game);
  return game;
}
const testGame = () => atHome(true);
const realGame = () => atHome(false);

/** Clear of the harbour and still on the home shelf. */
function offHome(game: Game) {
  const { x, y } = islandById(game.world, game.home);
  return { x: x + 700, y, anchored: false };
}

/** The same game, had it been begun as a test game. Only for what a planet has to be built for. */
const asTest = <T extends Game>(game: T): T => Object.assign(game, { testing: true });

/** An order that has to be carried out. */
function order(game: Game, command: Command) {
  const events = obey(game, command);
  expect(ofType(events, "refused"), command.type).toEqual([]);
  return events;
}
const refusal = (game: Game, command: Command) => ofType(obey(game, command), "refused")[0]?.why;
const full = () => Object.fromEntries(GOOD_IDS.map((good) => [good, TEST_GAME.goods]));

describe("a test game", () => {
  it("is one only if it is begun as one, and otherwise the same planet", () => {
    const real = newGame("test game");
    const game = newGame("test game", "sail", true);
    expect([real.testing, game.testing]).toEqual([false, true]);
    expect(game.coin).toBe(TEST_GAME.coin);
    expect(game.stores).toEqual(full());
    expect({ ...game, testing: false, coin: real.coin, stores: real.stores }).toEqual(real);
    expect(findFault(game)).toBeNull();
  });

  it("begins on the planet everybody plays on, like any other", () => {
    const [real, game] = [embark("a"), embark("a", "sail", true)];
    expect(game.testing).toBe(true);
    expect({ ...game, testing: false, coin: real.coin, stores: real.stores }).toEqual(real);
  });

  it("has more of everything than anything asks for at once", () => {
    const bills: Partial<Goods>[] = [
      CLAIM.outpost,
      ...RECIPE_IDS.map((id) => RECIPES[id].needs),
      ...HULL_IDS.map((id) => HULLS[id].needs),
      ...HARBOUR_LEVELS.map((level) => level.needs),
      ...Object.values(BUILDINGS).map((b) => b.needs),
      ...Object.values<Trade>(TRADES).flatMap(({ ending }) =>
        ending.how === "pay" ? [ending.goods] : [],
      ),
      ...Object.values(TALES).flatMap(({ choices }) =>
        choices.map((choice) => choice.costs?.goods ?? {}),
      ),
      ...Object.values(RELICS).map(({ eats, amount }) => ({ [eats]: amount })),
      { timber: HULL.patch.timber },
    ];
    expect(bills.length).toBeGreaterThan(40);
    for (const n of bills.flatMap((bill) => Object.values(bill)))
      expect(n).toBeLessThanOrEqual(TEST_GAME.goods);
  });

  it("has more coin than anything asks in coin at once", () => {
    const most = (all: readonly number[]) => Math.max(...all);
    // The dearest there can be of each: a captain's pay a day, somebody's with a trade, a hull.
    const captain =
      most(Object.values(CAPTAINS.wage)) *
      most(Object.values<Habit>(HABITS).map((h) => h.wage ?? 1));
    const hand =
      most(Object.values(ROLES).map((role) => role.wage)) *
      most(Object.values<Trait>(TRAITS).map((trait) => trait.wage ?? 1));
    const tough = most(HULL_IDS.map((id) => HULLS[id].tough));
    const offices = REGIONS.rings.reduce((n, ring) => n + ring.count, 0);
    const news = most(Object.values<NewsClass>(NEWS).map(({ times }) => times[1]));
    // The last one a port has of what it lacks, with the worst of news about it.
    const unit = (value: number) =>
      Math.ceil(value * PORTS.scarce.price * news * 2 ** PORTS.curve * (1 + PORTS.cut));

    const prices: Record<string, number> = {
      ...Object.fromEntries(
        Object.entries(TALES).flatMap(([id, { choices }]) =>
          choices.flatMap(({ costs }, i) =>
            costs?.coin ? [[`tale ${id}, choice ${i}`, costs.coin]] : [],
          ),
        ),
      ),
      "an island by agreement, with no goodwill to speak of": CLAIM.coin,
      "a hand at a harbour that isn't yours": PORTS.signOn,
      "somebody with a trade, signed on": Math.ceil(hand * PEOPLE.signOn),
      "a captain, and hands for the emptiest ship":
        Math.ceil(captain * CAPTAINS.signOn) +
        most(HULL_IDS.map((id) => HULLS[id].minHands)) * CREW.signOn,
      "a captain's back pay, at the most they can be owed": Math.ceil(captain * CAPTAINS.owed),
      "matching an offer to a captain": Math.ceil(captain * LOYALTY.price),
      "a wreck of the toughest hull, mended for coin":
        Math.ceil((HULL.max * tough) / PORTS.perCoin) +
        Math.ceil((RIG.max * tough) / PORTS.perCoin),
      "an office in every region, for a day": OFFICE.coin * offices,
      "a day of the dearest treaty": TREATY.most,
      "the least a pirate asks": HAGGLE.least,
      ...Object.fromEntries(
        GOOD_IDS.map((good) => [`one ${good}, at its dearest`, unit(GOODS[good].value)]),
      ),
      // No ship is bought for coin. What one fetches is the nearest there is to a price for it.
      ...Object.fromEntries(HULL_IDS.map((id) => [`what a ${id} fetches`, HULLS[id].worth])),
    };
    // What is asked for an island is never more than it is with no goodwill at all.
    for (let goodwill = 0; goodwill <= CLAIM.most; goodwill += 5)
      expect(askingPrice(goodwill)).toBeLessThanOrEqual(CLAIM.coin);
    expect(Object.keys(prices).length).toBeGreaterThan(30);
    expect(Object.keys(prices).filter((what) => what.startsWith("tale")).length).toBeGreaterThan(5);
    for (const [what, coin] of Object.entries(prices)) {
      expect(coin, what).toBeGreaterThan(0);
      expect(coin, what).toBeLessThan(TEST_GAME.coin);
    }
  });

  it("has its coin and home's stores made good after every order", () => {
    const game = testGame();
    order(game, { type: "load", good: "metal", amount: 3 });
    expect([game.ship.hold.metal, game.stores.metal]).toEqual([3, TEST_GAME.goods]);
    // What is added to them is kept.
    order(game, { type: "store", good: "metal", amount: 3 });
    expect([game.ship.hold.metal, game.stores.metal]).toEqual([0, TEST_GAME.goods + 3]);
    // Whatever else went, any order at all puts it back, a refused one included.
    game.coin = 0;
    game.stores.glow = 0;
    expect(refusal(game, { type: "sell", good: "glow", amount: 1 })).toBe("not-in-port");
    expect([game.coin, game.stores.glow]).toEqual([TEST_GAME.coin, TEST_GAME.goods]);
  });

  it("never runs out of coin, whoever is paid, and keeps what it earns", () => {
    const { game } = gameInPort();
    asTest(game);
    order(game, { type: "buy", good: "provisions", amount: 2 });
    expect(game.ship.hold.provisions).toBe(2);
    expect(game.coin).toBe(TEST_GAME.coin);
    order(game, { type: "sell", good: "provisions", amount: 2 });
    expect(game.coin).toBeGreaterThan(TEST_GAME.coin);
  });

  it("is made good as the days pass, with no order given", () => {
    const game = testGame();
    game.people = [{ name: "Ada Pell", role: "cook", trait: "hums", owed: 4 }];
    game.coin = 0;
    game.stores.timber = 0;
    game.stores.planks = TEST_GAME.goods + 5;
    run(game, 30);
    expect(game.coin).toBe(TEST_GAME.coin);
    expect(game.stores).toEqual({ ...full(), planks: TEST_GAME.goods + 5 });
  });

  it("makes, hires and mends at home, and nothing takes any goods", () => {
    const game = testGame();
    const aboard = { ...game.ship.hold };
    Object.assign(game.ship, { hull: 20, rig: 20 });
    for (const recipe of ["planks", "canvas", "metal", "muskets"] as const)
      order(game, { type: "craft", recipe });
    order(game, { type: "repair" });
    order(game, { type: "hire" });
    expect(game.ship).toMatchObject({ hull: 100, rig: 100, hands: 4, hold: aboard });
    expect(game.stores).toEqual(full());
    expect(game.jobs.map((job) => "recipe" in job && job.recipe)).toEqual([
      "planks",
      "canvas",
      "metal",
      "muskets",
    ]);
  });

  it("claims and builds on an island with nothing on it, with nothing aboard", () => {
    const game = testGame();
    const [island] = emptyIslands(game);
    if (!island) throw new Error("no empty islands");
    anchorBy(game, island);
    for (const good of GOOD_IDS) game.ship.hold[good] = 0;
    game.ship.hands = 4;
    order(game, { type: "claim", how: "outpost" });
    const [holding] = game.holdings;
    if (!holding) throw new Error("nothing claimed");
    order(game, { type: "build", building: "workshop" });
    holding.buildings.push("workshop");
    order(game, { type: "craft", recipe: "planks" });
    expect(Object.values(game.ship.hold).every((n) => n === 0)).toBe(true);
    // The island still has to be supplied: nothing fills its stores, and nothing is said to be in them.
    expect(Object.values(holding.stores).every((n) => n === 0)).toBe(true);
    order(game, { type: "load", good: "planks", amount: 5 });
    expect(game.ship.hold.planks).toBe(0);
  });

  it("is never short of what something asks for, wherever it is", () => {
    const game = testGame();
    for (const good of GOOD_IDS) expect(toHand(game, good)).toBeGreaterThanOrEqual(TEST_GAME.goods);
    Object.assign(game.ship, {
      ...offHome(game),
    });
    for (const good of GOOD_IDS) {
      game.ship.hold[good] = 0;
      expect(toHand(game, good)).toBe(TEST_GAME.goods);
    }
  });

  it("patches the hull with no timber aboard, and feeds old machinery with nothing", () => {
    const game = testGame();
    Object.assign(game.ship, {
      ...offHome(game),
      speed: 0,
      sail: 0,
      hull: 20,
    });
    game.ship.hold.timber = 0;
    order(game, { type: "patch" });
    expect(game.ship.hull).toBe(20 + HULL.patch.mends);
    expect(game.ship.hold.timber).toBe(0);

    const out = asTest(outThere());
    const relic = addRelic(out, "stiller");
    out.ship.anchored = true;
    for (const good of GOOD_IDS) out.ship.hold[good] = 0;
    expect(ofType(order(out, { type: "feed", relic: relic.id }), "relic-fed")).toHaveLength(1);
    expect(Object.values(out.ship.hold).every((n) => n === 0)).toBe(true);
  });

  it("gets nothing back for what is taken off a queue, having paid nothing for it", () => {
    const game = testGame();
    const aboard = { ...game.ship.hold };
    order(game, { type: "craft", recipe: "planks" });
    order(game, { type: "craft", recipe: "muskets" });
    order(game, { type: "take-off", which: 1 });
    expect(game.jobs).toHaveLength(1);
    expect(game.stores).toEqual(full());
    expect(game.ship.hold).toEqual(aboard);
  });

  it("has an engine for no goods, and burns fuel like any other", () => {
    const game = testGame();
    awayYard(1, ["harbour"], game);
    game.xp = xpFor(REFITS.steam.level);
    game.ship.hold.coal = 0;
    order(game, { type: "refit", drive: "steam" });
    expect(game.stores).toEqual(full());
    expect(ofType(run(game, ticksIn(REFITS.steam.days)), "refitted")).toHaveLength(1);
    Object.assign(game.ship, {
      ...offHome(game),
      sail: 2,
    });
    game.ship.hold.coal = 2;
    run(game, 60);
    expect(game.ship.hold.coal).toBe(1);
  });

  it("has a crew that doesn't eat", () => {
    const game = testGame();
    Object.assign(game.ship, {
      ...offHome(game),
      sail: 0,
    });
    game.ship.hold.provisions = 3;
    // Anybody else would be hungry within the minute.
    game.ship.meal = 0.999;
    expect(ofType(run(game, 1800), "hungry")).toEqual([]);
    expect(game.ship).toMatchObject({ hungry: false, meal: 0, hold: { provisions: 3 } });
  });

  it("goes by every other rule: the queue's room, its benches, the level, the days and the hold", () => {
    const game = testGame();
    // Level 1: six spaces, and nothing that takes the second level.
    expect(roomOn(game)).toBe(QUEUE.room(1));
    expect(refusal(game, { type: "craft", recipe: "guns" })).toBe("level");
    expect(refusal(game, { type: "build-ship", hull: "brig" })).toBe("level");
    for (let i = 0; i < QUEUE.room(1); i++) order(game, { type: "craft", recipe: "planks" });
    expect(refusal(game, { type: "craft", recipe: "planks" })).toBe("queue-full");
    // One bench, so one in hand, and it takes the days it takes.
    expect(inHand({ jobs: game.jobs, benches: 1 })).toHaveLength(1);
    expect(waitingOn({ jobs: game.jobs, benches: 1 })).toHaveLength(QUEUE.room(1) - 1);
    const days = ticksIn(RECIPES.planks.days);
    expect(game.jobs[0]?.ticks).toBe(days);
    expect(ofType(run(game, days - 1), "job-done")).toEqual([]);
    expect(ofType(run(game, 1), "job-done")).toHaveLength(1);
    // The hold is as big as it is, however much there is to put in it.
    order(game, { type: "load", good: "ore", amount: 9999 });
    expect(roomFor(game, "ore")).toBe(0);
    expect(game.ship.hold.ore).toBeLessThan(HULLS.skiff.hold);
    // And what is done in port is done in port.
    game.ship.anchored = false;
    expect(refusal(game, { type: "craft", recipe: "planks" })).toBe("not-in-port");
  });

  it("earns experience as any game does", () => {
    const game = testGame();
    order(game, { type: "craft", recipe: "planks" });
    const before = game.xp;
    run(game, ticksIn(RECIPES.planks.days));
    expect(game.xp).toBeGreaterThan(before);
  });

  it("sinks like any other, and is still one afterwards", () => {
    const game = testGame();
    Object.assign(game.ship, {
      ...offHome(game),
      hull: 0.0001,
    });
    expect(ofType(run(game, 600), "sunk")).toHaveLength(1);
    expect([game.losses, game.testing]).toEqual([1, true]);
  });
});

describe("going up a level in a test game", () => {
  it("goes up one at a time, to the start of the next, and says so", () => {
    const game = testGame();
    game.xp = 12.3;
    expect(order(game, { type: "test-level" })).toEqual([{ type: "level", level: 2 }]);
    expect([game.xp, levelOf(game)]).toEqual([xpFor(2), 2]);
    expect(roomOn(game)).toBe(QUEUE.room(2));
    order(game, { type: "craft", recipe: "guns" });
    // From the middle of a level too.
    game.xp = (xpFor(4) + xpFor(5)) / 2;
    expect(order(game, { type: "test-level" })).toEqual([{ type: "level", level: 5 }]);
    expect(game.xp).toBe(xpFor(5));
  });

  it("reaches the highest level, and is refused past it", () => {
    const game = testGame();
    for (let level = 2; level <= TOP_LEVEL; level++) {
      order(game, { type: "test-level" });
      expect(levelOf(game)).toBe(level);
      expect(roomOn(game)).toBe(QUEUE.room(level));
    }
    const { xp } = game;
    expect(refusal(game, { type: "test-level" })).toBe("top-level");
    expect(game.xp).toBe(xp);
    expect(findFault(game)).toBeNull();
  });

  it("is refused in a fight or a meeting, like most things", () => {
    const game = testGame();
    game.tale = { id: Object.keys(TALES)[0] as keyof typeof TALES };
    expect(refusal(game, { type: "test-level" })).toBe("engaged");
    expect(levelOf(game)).toBe(1);
  });
});

describe("any other game", () => {
  it("pays for everything, and is given nothing", () => {
    const game = realGame();
    game.stores.timber = 6;
    order(game, { type: "craft", recipe: "planks" });
    expect([game.stores.timber, toHand(game, "timber")]).toEqual([0, 0]);
    expect(refusal(game, { type: "craft", recipe: "planks" })).toBe("short");
    const { coin } = game;
    run(game, 60);
    expect(game.coin).toBe(coin);
    expect(game.coin).toBeLessThan(TEST_GAME.coin);
    expect(game.stores.timber).toBe(0);
  });

  it("gets back what it paid for what is taken off a queue", () => {
    const game = realGame();
    game.stores.timber = 12;
    order(game, { type: "craft", recipe: "planks" });
    order(game, { type: "craft", recipe: "planks" });
    order(game, { type: "take-off", which: 1 });
    expect(game.stores.timber).toBe(6);
  });

  it("has a crew that eats, and a hull that takes timber to patch", () => {
    const game = realGame();
    Object.assign(game.ship, {
      ...offHome(game),
      sail: 0,
      speed: 0,
      hull: 20,
    });
    game.ship.hold.timber = 0;
    expect(refusal(game, { type: "patch" })).toBe("short");
    game.ship.hold.provisions = 0;
    game.ship.meal = 0.999;
    expect(ofType(run(game, 1800), "hungry")).toHaveLength(1);
  });

  it("can't go up a level for the asking", () => {
    const game = realGame();
    game.xp = 12.3;
    expect(refusal(game, { type: "test-level" })).toBe("not-a-test");
    expect(game.xp).toBe(12.3);
  });
});

describe("the mark", () => {
  /** One of every order there is. The compiler sees to it that none is left out. */
  function everyOrder(game: Game): Record<Command["type"], Command> {
    const island = emptyIslands(game)[0]?.id ?? -1;
    return {
      submarine: { type: "submarine", action: "dive" },
      "sea-buy": { type: "sea-buy", drive: "solar" },
      thanks: { type: "thanks" },
      "ur-buy": { type: "ur-buy", what: "tar" },
      "buy-skiff": { type: "buy-skiff", drive: "solar" },
      "first-drive": { type: "first-drive", drive: "solar" },
      warehouse: { type: "warehouse" },
      collector: { type: "collector", site: 0 },
      salvage: { type: "salvage", wreck: 1 },
      rudder: { type: "rudder", to: 1 },
      sail: { type: "sail", set: 1 },
      anchor: { type: "anchor", down: true },
      work: { type: "work", on: true },
      patch: { type: "patch" },
      jettison: { type: "jettison", good: "provisions", amount: 1 },
      store: { type: "store", good: "provisions", amount: 1 },
      load: { type: "load", good: "timber", amount: 1 },
      craft: { type: "craft", recipe: "planks" },
      "move-job": { type: "move-job", from: 1, to: 2 },
      "take-off": { type: "take-off", which: 1 },
      "abandon-job": { type: "abandon-job", which: 0 },
      repair: { type: "repair" },
      hire: { type: "hire" },
      settle: { type: "settle", trade: "debt" },
      buy: { type: "buy", good: "ore", amount: 1 },
      sell: { type: "sell", good: "ore", amount: 1 },
      hail: { type: "hail", boat: 1 },
      talk: { type: "talk" },
      demand: { type: "demand" },
      "pay-toll": { type: "pay-toll" },
      barter: { type: "barter", way: "buy", good: "ore", amount: 1 },
      attack: { type: "attack" },
      part: { type: "part" },
      battle: { type: "battle", act: { do: "end" } },
      spoils: { type: "spoils", choose: "sink", take: {} },
      claim: { type: "claim", how: "outpost" },
      conversation: { type: "conversation", scene: "intro" },
      respond: { type: "respond", island, step: 0, choice: 0 },
      assault: { type: "assault" },
      station: { type: "station", hands: 1 },
      build: { type: "build", building: "fort" },
      improve: { type: "improve" },
      "build-ship": { type: "build-ship", hull: "skiff" },
      "take-ship": { type: "take-ship", which: 0 },
      "sell-ship": { type: "sell-ship", which: 0 },
      fit: { type: "fit", gear: "muskets" },
      unfit: { type: "unfit", gear: "muskets" },
      "sign-on": { type: "sign-on" },
      dismiss: { type: "dismiss", role: null },
      abandon: { type: "abandon", island },
      introduce: { type: "introduce", to: "salvage" },
      gift: { type: "gift", to: "salvage", coin: 1 },
      propose: { type: "propose", to: "salvage", what: "truce" },
      answer: { type: "answer", to: "salvage", yes: true },
      declare: { type: "declare", on: "salvage" },
      link: { type: "link", island, to: game.home },
      course: { type: "course", id: null, to: { x: game.ship.x + 200, y: game.ship.y }, speed: 1 },
      resume: { type: "resume", id: null },
      "hire-captain": { type: "hire-captain", which: 0 },
      "order-captain": { type: "order-captain", id: 1, order: null },
      "match-offer": { type: "match-offer", id: 1 },
      promote: { type: "promote", id: 1, which: 0 },
      "pay-off": { type: "pay-off", id: 1 },
      "go-down": { type: "go-down" },
      "answer-machine": { type: "answer-machine", answer: "slow" },
      choose: { type: "choose", choice: 0 },
      learn: { type: "learn", lesson: "sail" },
      feed: { type: "feed", relic: game.world.relics[0]?.id ?? 0 },
      stow: { type: "stow" },
      refit: { type: "refit", drive: "steam" },
      perk: { type: "perk", id: "hands" },
      "test-level": { type: "test-level" },
      "test-island": { type: "test-island", island: game.home },
    };
  }

  it.each([false, true])("is not changed by any order there is: a test game, %s", (testing) => {
    const start = atHome(testing);
    start.stores.timber = 60;
    let given = 0;
    for (const command of Object.values(everyOrder(start))) {
      const game = structuredClone(start);
      obey(game, { type: "craft", recipe: "planks" });
      obey(game, { type: "craft", recipe: "planks" });
      obey(game, { type: "craft", recipe: "planks" });
      obey(game, command);
      step(game, [command]);
      expect(game.testing, command.type).toBe(testing);
      given++;
    }
    expect(given).toBeGreaterThan(50);
  });

  it("is written by nothing in the rules but the beginning of a game", () => {
    const writes = readdirSync("src/sim", { recursive: true, encoding: "utf8" })
      .filter((file) => file.endsWith(".ts"))
      .flatMap((file) =>
        readFileSync(`src/sim/${file}`, "utf8")
          .split("\n")
          .filter((line) =>
            /\btesting\s*(=(?!=)|:(?!\s*boolean))|\btesting,|["']testing["']/.test(line),
          )
          .map((line) => `${file}: ${line.trim()}`),
      );
    // The two ways to begin a game are told, and hand it on to the one that makes it.
    expect(writes).toEqual([
      'game.ts: export function embark(luck: string, drive: StarterId = "sail", testing = false): Game {',
      // biome-ignore lint/suspicious/noTemplateCurlyInString: it is a line of the source.
      "game.ts: return begin(`${PLANET.mark}${luck}`, world, drive, testing, realms);",
      'game.ts: export function newGame(name: string, drive: StarterId = "sail", testing = false): Game {',
      "game.ts: testing,",
    ]);
  });

  it("is kept in the save, which opens only as what it is", () => {
    const game = testGame();
    order(game, { type: "craft", recipe: "muskets" });
    run(game, 50);
    const text = writeSave(game);
    expect(parseSave(text, true)).toEqual(game);
    expect(() => parseSave(text)).toThrow(SaveError);
    expect(() => parseSave(text)).toThrow(/test game/);
    expect(() => parseSave(text, false)).toThrow(SaveError);

    const real = realGame();
    expect(parseSave(writeSave(real))).toEqual(real);
    expect(() => parseSave(writeSave(real), true)).toThrow(SaveError);
    expect(() => parseSave(writeSave(real), true)).toThrow(/isn't a test game/);
  });

  it("rejects a missing test mark in either place", () => {
    const file = JSON.parse(writeSave(realGame()));
    delete file.game.testing;
    for (const asTest of [true, false])
      expect(() => parseSave(JSON.stringify(file), asTest)).toThrow(/damaged \(test mark\)/);
  });
});
