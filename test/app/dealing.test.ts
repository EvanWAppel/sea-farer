import { describe, expect, it, vi } from "vitest";
import {
  barterRows,
  bestLoad,
  gossipFor,
  loadWeight,
  looksLike,
  marketRows,
} from "../../src/app/dealing";
import { most } from "../../src/app/prices";
import { GOODS } from "../../src/content/goods";
import { noGoods } from "../../src/sim/cargo";
import { newGame } from "../../src/sim/game";
import type { Port } from "../../src/sim/market";
import { addBoat } from "../helpers/fight";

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
    expect(looksLike(game, { ...ship, hands: 9 })).toBe("Leave them to it");
    expect(looksLike(game, { ...ship, hands: 1 })).toBe("Held together by optimism");
  });

  it("hears the same thing for the same moment, and not always the same thing", () => {
    const heard = [0, 1, 2, 3].map((tick) => gossipFor({ tick }, 1));
    expect(new Set(heard).size).toBeGreaterThan(1);
    expect(gossipFor({ tick: 2 }, 1)).toBe(heard[2]);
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

  it("marks what a port has plenty of, and what it is short of", () => {
    const { game } = setUp();
    const port: Port = {
      island: 0,
      makes: ["ore"],
      lacks: ["glow"],
      stock: noGoods({ ore: 30, canvas: 2 }),
      usual: noGoods(),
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
});
