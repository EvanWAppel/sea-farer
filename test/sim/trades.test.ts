import { describe, expect, it, vi } from "vitest";
import type { GOOD_IDS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { type Effects, NO_EFFECTS, TRADE_IDS, TRADES, type Trade } from "../../src/content/trades";
import { CREW, DAY_SECONDS, DISC, SIGHT, TICKS_PER_SECOND, UNEASE } from "../../src/content/tuning";
import { capacity, loadOf } from "../../src/sim/cargo";
import { windAt } from "../../src/sim/fields";
import { type Game, isNight, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { effectsOf, strike } from "../../src/sim/trades";
import { islandById } from "../../src/sim/world";
import {
  anchorAt,
  anchorBy,
  anchorHome,
  calmWind,
  gameAt,
  noPowers,
  ofType,
  openSea,
  run,
  siteOf,
} from "../helpers/game";

// Other boats have tests of their own. Here they would only be slow company.
vi.mock("../../src/content/boats", async (original) => {
  const real = await original<typeof import("../../src/content/boats")>();
  const boats = { hub: 0, inner: 0, middle: 0, rim: 0 };
  return { ...real, TRAFFIC: { ...real.TRAFFIC, boats } };
});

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
  hazards: false,
  thrust: true,
  mends: true,
  anchor: true,
  unease: false,
  pirates: false,
  needs: false,
  rigHurt: false,
  aim: true,
  dodge: false,
  rail: true,
  repair: true,
  fells: false,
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

  it.each(TRADE_IDS)("%s is worded to fit in a sentence, which adds its own full stop", (id) => {
    const { gift, cost } = TRADES[id];
    for (const words of [gift, cost]) expect(words).not.toMatch(/[.!?]$/);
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

  /** What a game is like with these strange trades, for each thing a trade can change. */
  const having = (game: Game, ...ids: (typeof TRADE_IDS)[number][]) => {
    game.trades = ids.map((id) => ({ id, until: null, to: null }));
    return game;
  };
  const sailing = (heading: number) => {
    const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, heading)));
    game.ship.sail = 2;
    return game;
  };

  it("make it slower to turn", () => {
    const turn = (game: Game) => {
      game.ship.speed = HULLS.skiff.speed;
      run(game, S, [{ type: "rudder", to: 1 }]);
      return game.ship.turn;
    };
    expect(turn(having(sailing(0), "gull")) / turn(sailing(0))).toBeCloseTo(0.8, 1);
  });

  it("let it sail closer to the wind", () => {
    const game = sailing(0);
    const from = windAt(game.world.wind, game.ship, 0).to + Math.PI;
    const speed = (g: Game) => {
      // Between 35 and 45 degrees off, where only the engine can sail.
      g.ship.heading = from + (40 * Math.PI) / 180;
      run(g, S * 2);
      return g.ship.speed;
    };
    expect(speed(sailing(0))).toBe(0);
    expect(speed(having(sailing(0), "engine"))).toBeGreaterThan(5);
  });

  it("halve the pull of the current", () => {
    const drift = (...ids: (typeof TRADE_IDS)[number][]) => {
      const game = having(openSea(gameAt({ x: DISC.radius * 0.8, y: 0 })), ...ids);
      run(game, S * 3);
      return game.ship.x - DISC.radius * 0.8;
    };
    expect(drift()).toBeGreaterThan(5);
    expect(drift("opinion") / drift()).toBeCloseTo(0.5, 1);
  });

  it("show islands from farther off", () => {
    const seen = (...ids: (typeof TRADE_IDS)[number][]) => {
      const game = having(gameAt({ x: 0, y: 0 }), ...ids);
      const [island] = game.world.islands.filter((i) => i.id !== game.home);
      if (!island) throw new Error("no island");
      game.world.islands = [island, islandById(game.world, game.home)];
      noPowers(game);
      game.world.ports = [];
      Object.assign(island, { x: SIGHT.island * 1.25 + island.reach, y: 0, seen: false });
      run(game, S);
      return island.seen;
    };
    expect([seen(), seen("gull")]).toEqual([false, true]);
  });

  it("change how fast the crew works, as hunger does", () => {
    const seconds = (change: (g: Game) => void) => {
      const game = newGame("pace");
      const site = siteOf(game, "fibre");
      anchorAt(game, site);
      change(game);
      run(game, 1, [{ type: "work", on: true }]);
      while (game.ship.hold.fibre === 0) run(game, 1);
      return game.tick / S;
    };
    const plain = seconds(() => {});
    expect(plain / seconds((g) => having(g, "debt"))).toBeCloseTo(0.75, 1);
    const hungry = seconds((g) => {
      g.ship.hold.provisions = 0;
      Object.assign(g.ship, { hungry: true, meal: 1 });
    });
    expect(plain / hungry).toBeCloseTo(CREW.hungry, 1);
  });

  it("feed a passenger as well", () => {
    const eaten = (...ids: (typeof TRADE_IDS)[number][]) => {
      const game = having(openSea(gameAt({ x: 0, y: 3000 })), ...ids);
      game.ship.hold.provisions = 30;
      run(game, DAY * 3);
      return 30 - game.ship.hold.provisions;
    };
    expect(Math.abs(eaten("passenger") - 2 * eaten())).toBeLessThanOrEqual(1);
  });

  it("night ballast is light by day and heavy by night", () => {
    const game = newGame("ballast");
    game.ship.hold.ore = 6;
    const plain = loadOf(game.ship, effectsOf(game), isNight(game));
    game.trades = [{ id: "ballast", until: null, to: null }];
    expect(loadOf(game.ship, effectsOf(game), isNight(game))).toBeCloseTo(plain / 2);
    game.tick = Math.round(DAY * 0.8);
    expect(loadOf(game.ship, effectsOf(game), isNight(game))).toBeCloseTo(plain * 2);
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
      // A skiff's are all in its own cluster, however near that is.
      game.ship.kind = "sloop";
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
      game.ship.anchored = false;
      expect(ofType(run(game, 1), "trade-over")).toEqual([]);
      anchorBy(game, island);
      expect(run(game, 1)).toContainEqual({ type: "trade-over", trade: "passenger" });
      expect(game.trades).toEqual([]);
    }
  });

  it("a delivery is never to home, even with nowhere better to go", () => {
    const game = newGame("nowhere");
    const home = islandById(game.world, game.home);
    const other = game.world.islands.find((i) => i.region > 0 && i.id !== home.id);
    if (!other) throw new Error("no island");
    game.world.islands = [home, other];
    game.world.ports = [];
    // Home is a fair distance off, and the other much too near.
    Object.assign(game.ship, { x: other.x + 500, y: other.y });
    Object.assign(home, { x: other.x + 5000, y: other.y });
    game.trades = [
      { id: "gull", until: 1e9, to: null },
      { id: "debt", until: null, to: null },
    ];
    strike(game, "inner");
    expect(game.trades.at(-1)).toMatchObject({ id: "passenger", to: other.id });
  });

  it("settling twice, faster than the screen can keep up, pays once", () => {
    const game = newGame("double");
    game.trades = [{ id: "debt", until: null, to: null }];
    game.stores.ore = 20;
    const twice = run(game, 1, [
      { type: "settle", trade: "debt" },
      { type: "settle", trade: "debt" },
    ]);
    expect(ofType(twice, "trade-over")).toHaveLength(1);
    expect(game.stores.ore).toBe(14);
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
