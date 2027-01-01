import { describe, expect, it, vi } from "vitest";
import {
  barterRows,
  bestLoad,
  canAdd,
  everythingAshore,
  foodFor,
  foodKept,
  gearLeft,
  isLocked,
  loadWeight,
  looksLike,
  marketRows,
  wreckageOf,
} from "../../src/app/dealing";
import { most } from "../../src/app/prices";
import { type Gear, GOODS } from "../../src/content/goods";
import { PORTS } from "../../src/content/ports";
import { TRADE_IDS, TRADES, type Trade } from "../../src/content/trades";
import { CREW } from "../../src/content/tuning";
import { cargoWeight, noGoods, weightOf } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { roomAt } from "../../src/sim/holdings";
import type { Port } from "../../src/sim/market";
import { effectsOf } from "../../src/sim/trades";
import { addBoat } from "../helpers/fight";
import { anchorHome } from "../helpers/game";
import { gameAtHolding } from "../helpers/holdings";

// Prices belong to the simulation. Here only what the page makes of them matters.
vi.mock("../../src/sim/meeting", () => ({ boatPrices: () => ({ asks: 4, gives: 2 }) }));
vi.mock("../../src/sim/market", async (real) => ({
  ...(await real<object>()),
  priceOf: () => ({ buy: 5, sell: 3 }),
  quote: (_p: unknown, _g: unknown, way: string, n: number) => n * (way === "buy" ? 5 : 3),
}));

describe("sizing up another boat", () => {
  it("says it in words, from theirs to yours", () => {
    const game = newGame("looks");
    game.ship.gear = ["muskets"];
    const { ship } = addBoat(game, "pirate");
    expect(looksLike(game, ship)).toBe("About your size");
    expect(looksLike(game, { ...ship, hands: 9 })).toBe("Would flatten you");
    expect(looksLike(game, { ...ship, hands: 1 })).toBe("Held together by optimism");
  });
});

describe("putting everything ashore", () => {
  const load = (game: Game) => {
    Object.assign(game.ship, { hands: 4, hold: noGoods({ provisions: 12, ore: 3, planks: 2 }) });
    return Object.fromEntries(everythingAshore(game));
  };

  it("feeds an island of yours, and keeps a day or so of food for the crew", () => {
    const { game } = gameAtHolding();
    const kept = 5; // 4 hands at 0.7 a day, for a day and a half
    expect(load(game)).toEqual({ provisions: 12 - kept, ore: 3, planks: 2 });
    expect(foodKept(game)).toBe(kept);
    game.ship.hold.provisions = 3;
    expect(everythingAshore(game).map(([good]) => good)).toEqual(["ore", "planks"]);
    expect(foodKept(game)).toBe(3);
  });

  it("keeps as much as the crew really eats", () => {
    const { game } = gameAtHolding();
    load(game);
    const hungry = TRADE_IDS.find((id) => ((TRADES[id] as Trade).effects.appetite ?? 1) > 1);
    if (!hungry) throw new Error("nobody eats more");
    game.trades = [{ id: hungry, until: null, to: null }];
    expect(foodKept(game)).toBe(Math.ceil(4 * CREW.eats * CREW.keeps * effectsOf(game).appetite));
    expect(foodKept(game)).toBeGreaterThan(5);
  });

  it("puts ashore only what there is room for", () => {
    const { game, holding } = gameAtHolding();
    const room = roomAt(holding);
    Object.assign(holding.stores, { provisions: room - 2, ore: room, planks: 0 });
    expect(load(game)).toEqual({ provisions: 2, planks: 2 });
  });

  it("leaves the provisions aboard at home, which has no use for them", () => {
    const game = newGame("home");
    anchorHome(game);
    expect(load(game)).toEqual({ ore: 3, planks: 2 });
  });
});

describe("trading alongside", () => {
  const setUp = () => {
    const game = newGame("barter");
    game.coin = 17;
    Object.assign(game.ship.hold, { provisions: 0, timber: 6 });
    const boat = addBoat(game, "trader", { hold: noGoods({ ore: 10, timber: 1 }) }, { coin: 5 });
    return { game, boat };
  };

  it("lists what either has, and nothing else", () => {
    const { game, boat } = setUp();
    expect(barterRows(game, boat).map((r) => r.good)).toEqual(["timber", "ore"]);
  });

  it("offers as many as coin, room and the hold allow, on both sides", () => {
    const { game, boat } = setUp();
    const row = (good: string) => barterRows(game, boat).find((r) => r.good === good);
    expect(row("ore")).toMatchObject({ theirs: 10, mostToBuy: 4, buyAll: 16 }); // 17 coin at 4
    expect(row("timber")).toMatchObject({ mostToSell: 2, sellAll: 4 }); // their 5 coin at 2
    game.coin = 1000;
    expect(row("ore")?.mostToBuy).toBe(9); // 28 of 40 free, at 3 each
    game.ship.hold.timber = 0;
    expect(row("ore")?.mostToBuy).toBe(10); // all they have
    game.ship.hold.timber = 6;
    boat.coin = 1000;
    expect(row("timber")?.mostToSell).toBe(4); // 32 of their 40 is full
  });

  it("says why they won't take something", () => {
    const { game, boat } = setUp();
    const wont = () => barterRows(game, boat).find((r) => r.good === "timber")?.wont;
    expect(wont()).toBeNull();
    boat.coin = 1;
    expect(wont()).toBe("broke");
    boat.coin = 500;
    boat.ship.hold.ore = 13;
    expect(wont()).toBe("full");
    game.ship.hold.timber = 0; // nothing to sell them is no fault of theirs
    expect(wont()).toBeNull();
  });

  it("says why you can't have something", () => {
    const { game, boat } = setUp();
    boat.ship.hold.ore = 2;
    game.coin = 100;
    const ore = () => barterRows(game, boat).find((r) => r.good === "ore");
    expect(ore()?.cant).toBeNull();
    game.coin = 1;
    expect(ore()).toMatchObject({ cant: "poor", mostToBuy: 0 });
    game.ship.hold = noGoods({ provisions: 58 });
    expect(ore()?.cant).toBe("full");
    boat.ship.hold.ore = 0;
    game.ship.hold.ore = 1;
    expect(ore()?.cant).toBe("none");
  });

  it("marks what a port has plenty of, and what it is short of", () => {
    const { game } = setUp();
    const port: Port = {
      island: 0,
      makes: ["ore"],
      lacks: ["glow"],
      stock: noGoods({ ore: 30, canvas: 2 }),
      usual: noGoods(PORTS.keeps),
      goodwill: 0,
    };
    const rows = marketRows(game, port);
    const of = (good: string) => rows.find((r) => r.good === good);
    expect(of("ore")).toMatchObject({ mark: "cheap", mostToBuy: 3, buyAll: 15 });
    expect(of("glow")).toMatchObject({ mark: "dear", mostToBuy: 0 });
    expect(of("timber")).toMatchObject({ mark: null, mostToSell: 6, sellAll: 18 });
  });

  it("stops selling when one more would fetch nothing", () => {
    expect(most(10, 1000, (n) => Math.min(n, 4) * 3)).toBe(4);
    expect(most(10, 7, (n) => n * 3)).toBe(2);
    expect(most(0, 7, (n) => n)).toBe(0);
  });
});

describe("the best load that fits", () => {
  it("takes the most valuable for its weight, and fills up with the rest", () => {
    const hold = noGoods({ timber: 10, glow: 3, salvage: 4 });
    const take = bestLoad(hold, 12);
    expect(take).toEqual({ glow: 3, salvage: 4 });
    expect(loadWeight(take)).toBe(3 * GOODS.glow.weight + 4 * GOODS.salvage.weight);
    expect(bestLoad(hold, 14)).toEqual({ glow: 3, salvage: 4, timber: 1 });
    expect(bestLoad(hold, 0)).toEqual({});
  });

  it("keeps food for the crew before anything worth more, but no more than that", () => {
    const hold = noGoods({ glow: 10, provisions: 9 });
    expect(bestLoad(hold, 12, 4)).toMatchObject({ provisions: 4, glow: 8 });
    expect(bestLoad(hold, 3, 4)).toEqual({ provisions: 3 });
    expect(bestLoad(noGoods({ glow: 10, provisions: 2 }), 12, 4)).toEqual({
      provisions: 2,
      glow: 10,
    });
    // Whatever room is left over is still used.
    expect(bestLoad(hold, 40, 4)).toEqual({ provisions: 9, glow: 10 });
  });
});

describe("adding to a load", () => {
  it("stops at what there is, and at what there is room for", () => {
    const hold = noGoods({ ore: 5, glow: 1 });
    const { weight } = GOODS.ore;
    expect(canAdd({ ore: 1 }, "ore", hold, 2 * weight)).toBe(true);
    expect(canAdd({ ore: 2 }, "ore", hold, 2 * weight)).toBe(false);
    expect(canAdd({ ore: 1, glow: 1 }, "ore", hold, 2 * weight)).toBe(false);
    expect(canAdd({ glow: 1 }, "glow", hold, 100)).toBe(false);
  });
});

describe("food to bring along", () => {
  it("lasts the whole crew three days, less what is aboard already", () => {
    expect(foodFor(5, noGoods())).toBe(11);
    expect(foodFor(5, noGoods({ provisions: 4 }))).toBe(7);
    expect(foodFor(1, noGoods({ provisions: 20 }))).toBe(0);
  });
});

describe("what a beaten ship is worth", () => {
  it("counts what floats, and what of it there is room for, best first", () => {
    const game = newGame("wreck");
    const { floats, fits } = wreckageOf(game, "cutter");
    expect(fits).toEqual(floats);
    expect(floats).toMatchObject({ salvage: 4, metal: 2, planks: 5, canvas: 4, ore: 0 });
    game.ship.hold = noGoods({ timber: 10 }); // half of a skiff's hold, at 2 each
    game.ship.hold.provisions = 29;
    expect(cargoWeight(game.ship)).toBe(31);
    const packed = wreckageOf(game, "cutter").fits;
    expect(packed.salvage * GOODS.salvage.weight).toBeGreaterThan(9 - GOODS.salvage.weight);
    expect(weightOf(packed)).toBeLessThanOrEqual(9);
  });

  it("names the fittings that stay behind, but not muskets, or what they have already", () => {
    const old = { gear: ["muskets", "hold", "sails"] as Gear[] };
    expect(gearLeft(old, { gear: [] })).toEqual(["a second hold", "better sails"]);
    expect(gearLeft(old, { gear: ["hold"] })).toEqual(["better sails"]);
    // One set of guns there doesn't stand for two here.
    expect(gearLeft({ gear: ["guns", "guns"] }, { gear: ["guns"] })).toHaveLength(1);
  });

  it("knows when muskets have nowhere to go but the locker", () => {
    const full = { kind: "cutter", gear: ["guns", "chaser"] as Gear[] } as const;
    expect(isLocked({ gear: ["muskets", "sails"] }, full)).toBe(true);
    expect(isLocked({ gear: ["sails"] }, full)).toBe(false);
    expect(isLocked({ gear: ["muskets"] }, { kind: "cutter", gear: ["guns"] })).toBe(false);
    // They have their own.
    expect(isLocked({ gear: ["muskets"] }, { kind: "skiff", gear: ["muskets"] })).toBe(false);
  });
});

it("plans the loose cargo and the fuel hold together when looting", () => {
  const { ship } = newGame("Cargo", "steam");
  ship.hold = noGoods({ coal: 4 });
  const hold = noGoods({ ore: 5, coal: 3, timber: 4 });
  expect(bestLoad(hold, 0, 0, ship)).toEqual({ coal: 3, timber: 1 });
  expect(canAdd({ coal: 3 }, "timber", hold, 0, ship)).toBe(true);
  expect(canAdd({ coal: 3, timber: 1 }, "timber", hold, 0, ship)).toBe(false);
  expect(loadWeight({ coal: 3, timber: 2 }, ship)).toBe(2);
});
