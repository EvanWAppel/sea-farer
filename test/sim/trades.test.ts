import { describe, expect, it } from "vitest";
import type { GOOD_IDS } from "../../src/content/goods";
import { type Effects, NO_EFFECTS, TRADE_IDS, TRADES, type Trade } from "../../src/content/trades";
import { DAY_SECONDS, TICKS_PER_SECOND, UNEASE } from "../../src/content/tuning";
import { capacity, loadOf } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { effectsOf, strike } from "../../src/sim/trades";
import { islandById } from "../../src/sim/world";
import { anchorBy, anchorHome, calmWind, gameAt, ofType, openSea, run } from "../helpers/game";

const S = TICKS_PER_SECOND;
const DAY = DAY_SECONDS * S;

/** Whether more of it is good for you. */
const MORE_IS_BETTER: Record<keyof Effects, boolean> = {
  speed: true,
  turn: true,
  gather: true,
  sight: true,
  hold: true,
  appetite: false,
  dayWeight: false,
  nightWeight: false,
  hurt: false,
  current: false,
  noSail: false,
};

const settle = (game: Game, id: (typeof TRADE_IDS)[number]) =>
  run(game, 1, [{ type: "settle", trade: id }]);

describe("strange trades", () => {
  it.each(TRADE_IDS)("%s both helps and hinders", (id) => {
    const effects = Object.entries(TRADES[id].effects) as [keyof Effects, number][];
    const helps = effects.filter(([k, v]) => v > NO_EFFECTS[k] === MORE_IS_BETTER[k]);
    expect(helps.length).toBeGreaterThan(0);
    expect(helps.length).toBeLessThan(effects.length);
  });

  it("differ by how far out you are, with a choice in every ring", () => {
    for (const ring of ["inner", "middle", "rim"])
      expect(TRADE_IDS.filter((id) => TRADES[id].ring === ring).length).toBeGreaterThanOrEqual(2);
  });

  it("never come twice at once, or more than you can keep track of", () => {
    const game = newGame("greedy");
    for (const ring of ["inner", "middle", "rim", "inner", "middle"] as const) strike(game, ring);
    expect(game.trades).toHaveLength(UNEASE.most);
    expect(new Set(game.trades.map((t) => t.id)).size).toBe(UNEASE.most);
  });

  it("change how the ship behaves while they last", () => {
    const game = newGame("effects");
    expect(effectsOf(game)).toEqual(NO_EFFECTS);
    game.trades = [
      { id: "passenger", until: null, to: null },
      { id: "debt", until: null, to: null },
    ];
    expect(effectsOf(game)).toMatchObject({ speed: 1.1, appetite: 2, hold: 10, gather: 0.75 });
    const before = capacity(newGame("effects"));
    expect(capacity(game)).toBe(before + 10);
  });

  it("make the boat faster or slower for real", () => {
    const speed = (trades: Game["trades"]) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
      game.trades = trades;
      run(game, S * 12, [{ type: "sail", set: 2 }]);
      return game.ship.speed;
    };
    const plain = speed([]);
    const helped = speed([{ id: "passenger", until: null, to: null }]);
    expect(helped / plain).toBeCloseTo(1.1, 1);
  });

  it("night ballast is light by day and heavy by night", () => {
    const game = newGame("ballast");
    game.ship.hold.ore = 6;
    const plain = loadOf(game);
    game.trades = [{ id: "ballast", until: null, to: null }];
    expect(loadOf(game)).toBeCloseTo(plain / 2);
    game.tick = Math.round(DAY * 0.8);
    expect(loadOf(game)).toBeCloseTo(plain * 2);
  });
});

describe("dealing with them", () => {
  const all = Object.entries(TRADES) as [(typeof TRADE_IDS)[number], Trade][];
  const ending = (how: string) => {
    const found = all.find(([, t]) => t.ending.how === how);
    if (!found) throw new Error(`no trade ends by ${how}`);
    return found;
  };

  it("a delivery names an island at a fair distance, and ends on anchoring there", () => {
    for (let i = 0; i < 30; i++) {
      const game = newGame(`deliver-${i}`);
      while (!game.trades.some((t) => t.id === "passenger")) {
        game.trades = [];
        strike(game, "inner");
      }
      const to = game.trades[0]?.to;
      if (to === null || to === undefined) throw new Error("nowhere to go");
      const island = islandById(game.world, to);
      expect(island.seen).toBe(true);
      expect(island.region).not.toBe(0);
      expect(dist(game.ship, island)).toBeGreaterThan(2000);
      expect(dist(game.ship, island)).toBeLessThan(9000);
      expect(ofType(run(game, 5), "trade-over")).toEqual([]);
      anchorBy(game, island);
      expect(run(game, 1)).toContainEqual({ type: "trade-over", trade: "passenger" });
      expect(game.trades).toEqual([]);
    }
  });

  it("waiting ends by itself, on time", () => {
    const [id, trade] = ending("wait");
    if (trade.ending.how !== "wait") throw new Error();
    const game = newGame("wait");
    while (!game.trades.some((t) => t.id === id)) {
      game.trades = [];
      strike(game, trade.ring);
    }
    run(game, trade.ending.days * DAY - S);
    expect(game.trades).toHaveLength(1);
    expect(run(game, S * 2)).toContainEqual({ type: "trade-over", trade: id });
  });

  it("payment needs a port and the goods, and takes them", () => {
    const [id, trade] = ending("pay");
    if (trade.ending.how !== "pay") throw new Error();
    const [good, amount] = Object.entries(trade.ending.goods)[0] as [
      (typeof GOOD_IDS)[number],
      number,
    ];
    const game = newGame("pay");
    game.trades = [{ id, until: null, to: null }];
    expect(settle(game, id)).toContainEqual({ type: "refused", why: "short" });
    game.stores[good] = amount - 1;
    game.ship.hold[good] = 1;
    game.ship.anchored = false;
    expect(settle(game, id)).toContainEqual({ type: "refused", why: "not-in-port" });
    anchorHome(game);
    expect(settle(game, id)).toContainEqual({ type: "trade-over", trade: id });
    expect([game.stores[good], game.ship.hold[good], game.trades.length]).toEqual([0, 0, 0]);
  });
});
