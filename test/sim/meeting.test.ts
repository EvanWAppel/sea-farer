import { beforeEach, describe, expect, it, vi } from "vitest";
import { HAGGLE, MEETING_WORDS, TRAFFIC } from "../../src/content/boats";
import { GOOD_IDS, type Good } from "../../src/content/goods";
import { LEVELS } from "../../src/content/levels";
import { startBattle } from "../../src/sim/battle";
import { noGoods, roomIn } from "../../src/sim/cargo";
import { type Command, type Game, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { boatPrices, demand, demandOdds } from "../../src/sim/meeting";
import type { Ship } from "../../src/sim/sailing";
import { type Boat, refuse, ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { regionAt } from "../../src/sim/world";
import { anchorHome, calmWind, gameAt, ofType, openSea } from "../helpers/game";

// The fight itself is somebody else's business. What matters here is that it starts.
vi.mock("../../src/sim/battle", async (original) => ({
  ...(await original<typeof import("../../src/sim/battle")>()),
  startBattle: vi.fn((_game: Game, boat: number, first: "you" | "them") => [
    { type: "battle-joined", boat, first },
  ]),
}));
beforeEach(() => vi.mocked(startBattle).mockClear());

/** An armed player at sea, and one boat alongside. */
function alongside(kind: Boat["kind"] = "trader", ship: Partial<Ship> = {}) {
  const game = calmWind(openSea(gameAt({ x: 4000, y: 0 })));
  game.region = regionAt(game.world, game.ship).id;
  game.ship.gear = ["muskets"];
  game.coin = 100;
  const own = { ...structuredClone(game.ship), hold: noGoods({ timber: 10, glow: 2 }) };
  const boat: Boat = {
    id: 7,
    kind,
    name: "Test",
    ship: { ...own, x: 4100, ...ship },
    coin: 30,
    bound: null,
    mood: "sailing",
    shy: 0,
  };
  game.boats = [boat];
  game.nextBoat = 8;
  return { game, boat };
}

function hailed(kind: Boat["kind"] = "trader", ship: Partial<Ship> = {}) {
  const met = alongside(kind, ship);
  step(met.game, [{ type: "hail", boat: 7 }]);
  return met;
}

/** A pirate has stopped the player and wants money. */
function stopped(toll: number) {
  const met = alongside("pirate");
  met.game.meeting = { boat: 7, by: "them", toll, talked: false, demanded: false };
  return met;
}

const order = (game: Game, type: "talk" | "demand" | "pay-toll" | "attack" | "part") =>
  step(game, [{ type }]);

const barter = (game: Game, way: "buy" | "sell", good: Good, amount: number) =>
  step(game, [{ type: "barter", way, good, amount }]);

/** The meeting is over and the other boat wants no more of it. */
function expectOver(game: Game, boat: Boat) {
  expect(game.meeting).toBeNull();
  expect(boat.shy).toBe(game.tick + ticksIn(TRAFFIC.shy) - (game.battle ? 0 : 1));
}

describe("hailing", () => {
  it("opens a meeting and stops time", () => {
    const { game } = alongside();
    expect(step(game, [{ type: "hail", boat: 7 }])).toEqual([]);
    expect(game.meeting).toEqual({
      boat: 7,
      by: "you",
      toll: null,
      talked: false,
      demanded: false,
    });
    const { tick } = game;
    step(game, []);
    expect(game.tick).toBe(tick);
    expect(JSON.parse(JSON.stringify(game))).toEqual(game);
  });

  it("is refused out of earshot, by the shy, and in the middle of something", () => {
    const far = alongside("trader", { x: 4000 + TRAFFIC.hail + 20 });
    expect(step(far.game, [{ type: "hail", boat: 7 }])).toEqual(refuse("too-far"));
    expect(far.game.meeting).toBeNull();

    const shy = alongside();
    shy.boat.shy = 50;
    expect(step(shy.game, [{ type: "hail", boat: 7 }])).toEqual(refuse("shy"));

    const met = hailed();
    expect(step(met.game, [{ type: "hail", boat: 7 }])).toEqual(refuse("engaged"));

    const ashore = alongside();
    anchorHome(ashore.game);
    ashore.game.region = regionAt(ashore.game.world, ashore.game.ship).id;
    Object.assign(ashore.boat.ship, { x: ashore.game.ship.x + 50, y: ashore.game.ship.y });
    expect(step(ashore.game, [{ type: "hail", boat: 7 }])).toEqual(refuse("engaged"));
  });
});

describe("robbing whoever you have just traded with", () => {
  it("isn't on: a trade is a trade", () => {
    const { game, boat } = hailed("trader", { hands: 1, gear: [] });
    expect(demandOdds(game)).toBe(1);
    barter(game, "buy", "glow", 1);
    expect(order(game, "demand")).toEqual(refuse("not-now"));
    expect(boat.coin).toBeGreaterThan(30);
  });

  it("whichever of you sold", () => {
    const { game } = hailed("trader", { hands: 1, gear: [] });
    game.ship.hold.timber = 5;
    expect(ofType(barter(game, "sell", "timber", 5), "sold")).toHaveLength(1);
    expect(order(game, "demand")).toEqual(refuse("not-now"));
  });

  it("is still open to anyone whose trade came to nothing", () => {
    const { game } = hailed("trader", { hands: 1, gear: [] });
    barter(game, "buy", "ore", 1);
    expect(ofType(order(game, "demand"), "gave-in")).toHaveLength(1);
  });
});

describe("hailing a pirate that was giving chase", () => {
  it("doesn't bring a toll on a day when one has been dealt with", () => {
    const { game, boat } = alongside("pirate");
    boat.mood = "chasing";
    game.quiet = 500;
    step(game, [{ type: "hail", boat: 7 }]);
    expect(game.meeting).toMatchObject({ by: "you", toll: null });
  });
});

describe("with nobody alongside", () => {
  it.each<Command>([
    { type: "talk" },
    { type: "demand" },
    { type: "pay-toll" },
    { type: "barter", way: "buy", good: "timber", amount: 1 },
    { type: "attack" },
    { type: "part" },
  ])("there is nothing to $type", (command) => {
    const { game } = alongside();
    expect(step(game, [command])).toEqual(refuse("not-now"));
  });
});

describe("talking", () => {
  /** Put these islands on the planet, unseen, going east. Returns their ids. */
  function withIslands(game: Game, count: number, apart = 500): number[] {
    const shape = game.world.islands[0];
    if (!shape) throw new Error("no island to copy");
    const ids = Array.from({ length: count }, (_, i) => 500 + i);
    for (const [i, id] of ids.entries())
      game.world.islands.push({ ...shape, id, x: 5000 + i * apart, y: 2000, seen: false });
    return ids;
  }

  it("puts an unseen island on the chart, one with something on it if it can", () => {
    const { game } = hailed();
    const ids = withIslands(game, 5);
    const port = { makes: [], lacks: [], stock: noGoods(), usual: noGoods(), goodwill: 0 };
    game.world.ports = [{ island: 504, ...port }];
    expect(order(game, "talk")).toEqual([{ type: "rumour", island: 504 }]);
    expect(game.world.islands.filter((i) => ids.includes(i.id) && i.seen)).toHaveLength(1);
    expect(game.meeting).not.toBeNull();
  });

  it("settles for any unseen island, but only a near one", () => {
    const { game } = hailed();
    withIslands(game, 1);
    expect(order(game, "talk")).toEqual([{ type: "rumour", island: 500 }]);

    const other = hailed();
    withIslands(other.game, 1);
    Object.assign(other.game.world.islands.at(-1) as object, { x: 4000 - HAGGLE.hearsay - 10 });
    expect(order(other.game, "talk")).toEqual([{ type: "gossip" }]);
  });

  it("is gossip once there is nothing to tell", () => {
    const { game } = hailed();
    expect(order(game, "talk")).toEqual([{ type: "gossip" }]);
  });

  it("is once a meeting, and not with someone waiting to be paid", () => {
    const { game } = hailed();
    order(game, "talk");
    expect(order(game, "talk")).toEqual(refuse("not-now"));
    expect(order(stopped(10).game, "talk")).toEqual(refuse("not-now"));
  });
});

describe("demanding", () => {
  /** How likely a boat with this many hands is to give in to a player with that many. */
  const oddsAgainst = (hands: number, mine = 5) => {
    const { game, boat } = hailed("trader", { hands, gear: ["muskets"] });
    game.ship.hands = mine;
    return { game, boat, odds: demandOdds(game) };
  };

  it("has odds that follow from strength", () => {
    const { game, boat, odds } = oddsAgainst(4);
    const ratio = strengthOf(game.ship) / strengthOf(boat.ship);
    expect(odds).toBeCloseTo((ratio - HAGGLE.never) / (HAGGLE.sure - HAGGLE.never));
    expect(oddsAgainst(1).odds).toBe(1);
    expect(oddsAgainst(5, 2).odds).toBe(0);
  });

  it("gets their coin from the weak, who then leave in a hurry", () => {
    const { game, boat } = oddsAgainst(1);
    expect(order(game, "demand")).toEqual([{ type: "gave-in", boat: 7, coin: 30 }]);
    expect(game.coin).toBe(130);
    expect(boat.coin).toBe(0);
    expect(boat.mood).toBe("fleeing");
    expectOver(game, boat);
  });

  it("gets nothing from the strong, and can't be tried twice", () => {
    const { game, boat } = oddsAgainst(5, 2);
    expect(order(game, "demand")).toEqual([{ type: "stood-up", boat: 7 }]);
    expect(game.coin).toBe(100);
    expect(boat.coin).toBe(30);
    expect(game.meeting).not.toBeNull();
    expect(order(game, "demand")).toEqual(refuse("not-now"));
  });

  it("goes as often as the odds say", () => {
    const { game, boat } = hailed("trader", { hands: 2 });
    const odds = demandOdds(game);
    let gave = 0;
    for (let i = 0; i < 300; i++) {
      game.meeting = { boat: 7, by: "you", toll: null, talked: false, demanded: false };
      if (ofType(demand(game), "gave-in").length > 0) gave++;
      boat.coin = 1;
    }
    expect(odds).toBeGreaterThan(0.3);
    expect(odds).toBeLessThan(0.7);
    expect(Math.abs(gave / 300 - odds)).toBeLessThan(0.1);
  });

  it("takes muskets", () => {
    const { game } = oddsAgainst(1);
    game.ship.gear = [];
    expect(order(game, "demand")).toEqual(refuse("unarmed"));
    expect(demandOdds(game)).toBe(0);
    expect(game.meeting?.demanded).toBe(false);
  });

  it("isn't for someone who is demanding from you", () => {
    expect(order(stopped(10).game, "demand")).toEqual(refuse("not-now"));
  });

  it("is seen by every trader near enough, but standing up to it is not a robbery", () => {
    const see = (hands: number, mine?: number) => {
      const { game } = oddsAgainst(hands, mine);
      const witness: Boat = structuredClone(game.boats[0] as Boat);
      witness.id = 8;
      witness.ship.y = 1000;
      game.boats.push(witness);
      order(game, "demand");
      return witness.mood;
    };
    expect(see(1)).toBe("fleeing");
    expect(see(5, 2)).toBe("sailing");
  });
});

describe("a toll", () => {
  it("can be paid, and that is the end of it", () => {
    const { game, boat } = stopped(40);
    expect(order(game, "pay-toll")).toEqual([{ type: "parted", boat: 7 }]);
    expect([game.coin, boat.coin]).toEqual([60, 70]);
    expectOver(game, boat);
  });

  it("takes what there is if there isn't enough", () => {
    const { game, boat } = stopped(8);
    game.coin = 3;
    order(game, "pay-toll");
    expect([game.coin, boat.coin]).toEqual([0, 33]);
    expect(game.meeting).toBeNull();
  });

  it("can't be paid when nobody asked", () => {
    const { game } = hailed("pirate");
    expect(order(game, "pay-toll")).toEqual(refuse("not-now"));
    expect(game.coin).toBe(100);
  });

  it("is refused by leaving, and then they attack", () => {
    const { game, boat } = stopped(40);
    expect(order(game, "part")).toEqual([{ type: "battle-joined", boat: 7, first: "them" }]);
    expect(startBattle).toHaveBeenCalledExactlyOnceWith(game, 7, "them");
    expect(game.coin).toBe(100);
    expectOver(game, boat);
  });
});

describe("trading at sea", () => {
  it("does not trade bitumen even with some aboard", () => {
    const { game, boat } = hailed();
    game.ship.hold.bitumen = boat.ship.hold.bitumen = 1;
    for (const way of ["buy", "sell"] as const)
      expect(barter(game, way, "bitumen", 1)[0]?.type).toBe("refused");
  });
  it("never makes money by buying and selling the same thing", () => {
    for (const good of GOOD_IDS) {
      const { asks, gives } = boatPrices(good);
      expect(Number.isInteger(asks) && Number.isInteger(gives)).toBe(true);
      expect(gives).toBeGreaterThan(0);
      expect(asks).toBeGreaterThan(gives);
    }
    // Timber is worth 3: 4.05 and 2.1, both rounded their way.
    expect(boatPrices("timber")).toEqual({ asks: 5, gives: 2 });
  });

  it("moves goods one way and coin the other", () => {
    const { game, boat } = hailed();
    const had = game.xp;
    expect(barter(game, "buy", "timber", 4)).toEqual([
      { type: "bought", good: "timber", amount: 4, coin: 20 },
    ]);
    // Buying teaches nobody anything.
    expect(game.xp).toBe(had);
    expect([game.coin, boat.coin]).toEqual([80, 50]);
    expect([game.ship.hold.timber, boat.ship.hold.timber]).toEqual([4, 6]);
    expect(barter(game, "sell", "timber", 3)).toEqual([
      { type: "sold", good: "timber", amount: 3, coin: 6 },
    ]);
    // Selling does, at sea as in a port: by the coin it fetched (`LEVELS.earns.sold`).
    expect(game.xp - had).toBeCloseTo(6 * LEVELS.earns.sold, 9);
    expect([game.coin, boat.coin]).toEqual([86, 44]);
    expect([game.ship.hold.timber, boat.ship.hold.timber]).toEqual([1, 9]);
    expect(game.meeting).not.toBeNull();
  });

  it("buys no more than they have, you can pay for, and there is room for", () => {
    const stock = hailed();
    barter(stock.game, "buy", "timber", 99);
    expect(stock.game.ship.hold.timber).toBe(10);
    expect(barter(stock.game, "buy", "timber", 1)).toEqual(refuse("short"));

    const poor = hailed();
    poor.game.coin = 14;
    barter(poor.game, "buy", "timber", 99);
    expect([poor.game.ship.hold.timber, poor.game.coin]).toEqual([2, 4]);
    expect(barter(poor.game, "buy", "timber", 1)).toEqual(refuse("no-coin"));

    const full = hailed();
    full.game.ship.hold = noGoods({ provisions: roomIn(full.game.ship) + 18 - 5 });
    barter(full.game, "buy", "timber", 99);
    expect(full.game.ship.hold.timber).toBe(2);
    expect(barter(full.game, "buy", "timber", 1)).toEqual(refuse("hold-full"));
  });

  it("sells no more than you have, they can pay for, and they have room for", () => {
    const { game, boat } = hailed();
    expect(barter(game, "sell", "ore", 1)).toEqual(refuse("short"));
    game.ship.hold.glow = 9;
    // Glow fetches 9, and they have 30.
    barter(game, "sell", "glow", 99);
    expect([game.ship.hold.glow, boat.coin, game.coin]).toEqual([6, 3, 127]);
    expect(barter(game, "sell", "glow", 1)).toEqual(refuse("short"));

    const full = hailed();
    full.game.ship.hold.timber = 9;
    full.boat.ship.hold = noGoods({ provisions: roomIn(full.boat.ship) + 18 - 3 });
    barter(full.game, "sell", "timber", 99);
    expect(full.game.ship.hold.timber).toBe(8);
    expect(barter(full.game, "sell", "timber", 1)).toEqual(refuse("hold-full"));
  });

  it("is for traders", () => {
    const { game } = hailed("pirate");
    expect(barter(game, "buy", "timber", 1)).toEqual(refuse("not-now"));
  });
});

describe("ending it", () => {
  it("parts, and is left alone for a while", () => {
    const { game, boat } = hailed("pirate");
    expect(order(game, "part")).toEqual([{ type: "parted", boat: 7 }]);
    expectOver(game, boat);
    expect(startBattle).not.toHaveBeenCalled();
    expect(step(game, [{ type: "hail", boat: 7 }])).toEqual(refuse("shy"));
  });

  it("attacks first, with muskets", () => {
    const { game, boat } = hailed();
    expect(ofType(order(game, "attack"), "battle-joined")).toEqual([
      { type: "battle-joined", boat: 7, first: "you" },
    ]);
    expect(startBattle).toHaveBeenCalledExactlyOnceWith(game, 7, "you");
    expectOver(game, boat);
    expect(boat.mood).toBe("fleeing");
  });

  it("attacks someone who wants a toll, too", () => {
    const { game } = stopped(40);
    order(game, "attack");
    expect(startBattle).toHaveBeenCalledExactlyOnceWith(game, 7, "you");
  });

  it("can't attack with nothing to attack with", () => {
    const { game } = hailed();
    game.ship.gear = [];
    expect(order(game, "attack")).toEqual(refuse("unarmed"));
    expect(game.meeting).not.toBeNull();
    expect(startBattle).not.toHaveBeenCalled();
  });
});

describe("the words", () => {
  it("cover every kind of boat that can be hailed, and every ring", () => {
    for (const kind of ["trader", "pirate"] as const) {
      expect(MEETING_WORDS.greeting[kind].length).toBeGreaterThan(2);
      expect(MEETING_WORDS.parted[kind].length).toBeGreaterThan(2);
    }
    const lines = Object.values(MEETING_WORDS.gossip).flat();
    expect(lines.length).toBeGreaterThanOrEqual(12);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("say how far off a boat may be hailed, the same as the rule", () => {
    const { game, boat } = alongside("trader", { x: 4000 + TRAFFIC.hail - 5 });
    expect(dist(game.ship, boat.ship)).toBeLessThan(TRAFFIC.hail);
    step(game, [{ type: "hail", boat: 7 }]);
    expect(game.meeting).not.toBeNull();
  });
});

describe("pirates and their manners", () => {
  it("one that is already chasing wants its toll, even if hailed first", () => {
    const { game, boat } = alongside("pirate");
    boat.mood = "chasing";
    const events = step(game, [{ type: "hail", boat: 7 }]);
    const toll = Math.floor(100 * HAGGLE.toll);
    expect(events).toContainEqual({ type: "hailed", boat: 7, toll });
    expect(game.meeting).toMatchObject({ by: "them", toll });
  });

  it("one that is only passing asks for nothing", () => {
    const { game } = hailed("pirate");
    expect(game.meeting).toMatchObject({ by: "you", toll: null });
  });

  it("the quiet after one outlasts the pirate it came from", () => {
    const { game } = stopped(10);
    order(game, "pay-toll");
    expect(game.quiet).toBe(game.tick - 1 + ticksIn(TRAFFIC.quiet));
    game.boats = [];
    expect(game.quiet).toBeGreaterThan(game.tick);
  });

  it("dealing with a trader buys no quiet", () => {
    const { game } = hailed();
    order(game, "part");
    expect(game.quiet).toBe(0);
  });
});
