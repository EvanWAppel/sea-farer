import { describe, expect, it } from "vitest";
import { GOOD_IDS, GOODS, type Good } from "../../src/content/goods";
import { CLAIM } from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { harbourLine, PORT_WORDS, PORTS } from "../../src/content/ports";
import { OPINION } from "../../src/content/powers";
import { SITE_KINDS } from "../../src/content/sites";
import { roomFor } from "../../src/sim/cargo";
import { type Game, newGame, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { type Port, passPorts, priceOf, quote } from "../../src/sim/market";
import { bandOrHub } from "../../src/sim/regions";
import { int, next, pick, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { generateWorld, islandById } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { gameAt, noPowers } from "../helpers/game";
import { gameInPort, plainPort as plain } from "../helpers/ports";
import { give } from "../helpers/powers";

const tradable = GOOD_IDS.filter((g) => g !== "bitumen" && g !== "longBox");
const SEEDS = Array.from({ length: 40 }, (_, i) => `ports-${i}`);
const refused = (why: string) => ({ type: "refused", why });
const buy = (game: Game, good: Good, amount: number) => obey(game, { type: "buy", good, amount });
const sell = (game: Game, good: Good, amount: number) => obey(game, { type: "sell", good, amount });
const load = (good: Good) => Math.floor(HULLS.skiff.hold / GOODS[good].weight);

/** A new game at anchor in an ordinary port, with an empty hold. */
function atMarket(seed?: string): { game: Game; port: Port } {
  const { game, port } = gameInPort(seed);
  Object.assign(port, { ...plain(), island: port.island });
  return { game, port };
}

describe("where the ports are", () => {
  it.each(SEEDS)("is sensible: %s", (seed) => {
    const world = generateWorld(seed);
    const { ports, regions, islands, home } = world;
    expect(new Set(ports.map((p) => p.island)).size).toBe(ports.length);
    expect(ports.some((p) => p.island === home)).toBe(false);
    for (const region of regions) {
      const here = ports.filter((p) => islandById(world, p.island).region === region.id);
      if (region.ring === "hub") {
        expect(here).toEqual([]);
        continue;
      }
      const [fewest, most] = PORTS.harbours[bandOrHub(region) as "easy" | "middling" | "hard"];
      expect(here.length).toBeGreaterThanOrEqual(fewest);
      expect(here.length).toBeLessThanOrEqual(most);
      // On the larger islands.
      const sizes = islands
        .filter((i) => i.region === region.id && i.id !== home)
        .map((i) => i.reach)
        .sort((a, b) => b - a);
      for (const p of here)
        expect(islandById(world, p.island).reach).toBeGreaterThanOrEqual(
          sizes[Math.min(sizes.length, PORTS.largest) - 1] as number,
        );
    }
    for (const { makes, lacks, stock, usual } of ports) {
      for (const list of [makes, lacks]) {
        expect(list.length).toBeGreaterThanOrEqual(1);
        expect(list.length).toBeLessThanOrEqual(2);
      }
      expect(new Set([...makes, ...lacks]).size).toBe(makes.length + lacks.length);
      expect(stock).toEqual(usual);
      expect(
        usual.longBox === 0 &&
          stock.longBox === 0 &&
          usual.bitumen === 0 &&
          stock.bitumen === 0 &&
          tradable.every((g) => Number.isInteger(usual[g]) && usual[g] >= (g === "oil" ? 0 : 1)),
      ).toBe(true);
    }
  });

  it.each(SEEDS)("the first one you reach wants something from home's own waters: %s", (seed) => {
    const world = generateWorld(seed);
    const home = islandById(world, world.home);
    const near = (p: Port) => dist(islandById(world, p.island), home);
    const nearest = world.ports.toSorted((a, b) => near(a) - near(b))[0] as Port;
    const given: Good[] = world.sites
      .filter((s) => s.region === home.region && s.island !== null)
      .map((s) => SITE_KINDS[s.kind].good);
    expect(nearest.lacks.some((g) => given.includes(g))).toBe(true);
  });

  it("raw goods are made near the hub, salvage and glow near the rim", () => {
    const made = { easy: [] as Good[], middling: [] as Good[], hard: [] as Good[] };
    for (const seed of SEEDS) {
      const world = generateWorld(seed);
      for (const p of world.ports) {
        const ring = bandOrHub(seaOf(world.regions, islandById(world, p.island).region));
        if (ring && ring !== "hub") made[ring].push(...p.makes);
      }
    }
    const share = (goods: Good[], of: Good[]) =>
      goods.filter((g) => of.includes(g)).length / goods.length;
    expect(share(made.easy, ["timber", "fibre", "ore", "provisions"])).toBeGreaterThan(0.6);
    expect(share(made.easy, ["salvage", "glow"])).toBe(0);
    expect(share(made.hard, ["salvage", "glow"])).toBeGreaterThan(0.6);
  });

  it("leaves the land of a planet in play where it was, whatever a new one of its name is like", () => {
    const game = newGame("in play");
    game.seed = "different land";
    const { world } = parseSave(writeSave(game));
    expect(world).toEqual(game.world);
    expect(generateWorld(game.seed).islands).not.toEqual(game.world.islands);
  });
});

describe("prices", () => {
  it("are low for what a port makes, high for what it lacks, whole, and always a loss to turn round", () => {
    for (const good of tradable) {
      const [makes, usual, lacks] = [plain([good]), plain(), plain([], [good])].map((p) =>
        priceOf(p, good),
      ) as [ReturnType<typeof priceOf>, ReturnType<typeof priceOf>, ReturnType<typeof priceOf>];
      expect(makes.buy).toBeLessThan(usual.buy);
      expect(usual.sell).toBeLessThan(lacks.sell);
      expect(lacks.sell).toBeGreaterThan(makes.buy);
      for (const stock of [0, 1, 5, 20, 100, 5000]) {
        const port = plain([good]);
        port.stock[good] = stock;
        const { buy, sell } = priceOf(port, good);
        expect([buy, sell].every(Number.isInteger)).toBe(true);
        expect(sell).toBeGreaterThanOrEqual(0);
        expect(buy).toBeGreaterThan(sell);
      }
    }
  });

  it("rise as the stock runs out and fall as it piles up", () => {
    const { game, port } = atMarket();
    game.coin = 10_000;
    const before = priceOf(port, "metal").buy;
    buy(game, "metal", port.stock.metal);
    const bare = priceOf(port, "metal").buy;
    expect(bare).toBeGreaterThan(before);
    game.ship.hold.metal = 40;
    sell(game, "metal", 40);
    expect(priceOf(port, "metal").buy).toBeLessThan(before);
  });

  it("a quote is what it then costs, moves nothing, and grows by more than the first price", () => {
    const { game, port } = atMarket();
    game.coin = 10_000;
    const was = structuredClone(port);
    const cost = quote(port, "planks", "buy", 10);
    expect(port).toEqual(was);
    expect(quote(port, "planks", "buy", 1)).toBe(priceOf(port, "planks").buy);
    expect(cost).toBeGreaterThan(priceOf(port, "planks").buy * 10);
    expect(buy(game, "planks", 10)).toEqual([
      { type: "bought", good: "planks", amount: 10, coin: cost },
    ]);
    expect(game.coin).toBe(10_000 - cost);

    const back = quote(port, "planks", "sell", 10);
    expect(back).toBeLessThan(cost);
    expect(sell(game, "planks", 10)).toEqual([
      { type: "sold", good: "planks", amount: 10, coin: back },
    ]);
    expect(game.coin).toBe(10_000 - cost + back);
    expect(port.stock).toEqual(was.stock);
  });

  it("a quote for more than there is covers what there is", () => {
    const port = plain();
    expect(quote(port, "ore", "buy", 1e9)).toBe(quote(port, "ore", "buy", port.stock.ore));
    expect(quote(port, "ore", "sell", 1e9)).toBeLessThan(1000);
    expect(quote(port, "ore", "buy", 0)).toBe(0);
  });
});

describe("buying and selling", () => {
  it("moves goods and coin one way each", () => {
    const { game, port } = atMarket();
    game.coin = 1000;
    const had = port.stock.ore;
    buy(game, "ore", 3);
    expect([game.ship.hold.ore, port.stock.ore]).toEqual([3, had - 3]);
    sell(game, "ore", 2);
    expect([game.ship.hold.ore, port.stock.ore]).toEqual([1, had - 1]);
  });

  it("stops at the coin, the stock and the room, whichever is first", () => {
    const poor = atMarket();
    poor.game.coin = quote(poor.port, "ore", "buy", 3) + 1;
    expect(buy(poor.game, "ore", 99)).toMatchObject([{ type: "bought", amount: 3 }]);
    expect(poor.game.coin).toBe(1);

    const rich = atMarket();
    rich.game.coin = 1e6;
    rich.port.stock.ore = 5;
    expect(buy(rich.game, "ore", 99)).toMatchObject([{ type: "bought", amount: 5 }]);
    rich.port.stock.ore = 500;
    const room = roomFor(rich.game, "ore");
    expect(buy(rich.game, "ore", 99)).toMatchObject([{ type: "bought", amount: room }]);
    expect(roomFor(rich.game, "ore")).toBe(0);

    rich.port.stock.ore = rich.port.usual.ore;
    rich.game.ship.hold.ore = 4;
    expect(sell(rich.game, "ore", 99)).toMatchObject([{ type: "sold", amount: 4 }]);
    expect(rich.game.ship.hold.ore).toBe(0);
  });

  it("says why not, and changes nothing", () => {
    const { game, port } = atMarket();
    const same = (act: () => unknown, why: string) => {
      const before = structuredClone(game);
      expect(act()).toEqual([refused(why)]);
      expect(game).toEqual(before);
    };
    game.coin = 0;
    same(() => buy(game, "timber", 1), "no-coin");
    game.coin = 1000;
    same(() => sell(game, "timber", 1), "short");
    port.stock.timber = 0;
    same(() => buy(game, "timber", 1), "short");
    port.stock.timber = 9;
    game.ship.hold.ore = 13;
    same(() => buy(game, "timber", 1), "hold-full");
    // Nobody will give anything for one more.
    port.stock.ore = 9999;
    same(() => sell(game, "ore", 1), "not-now");

    game.ship.anchored = false;
    same(() => sell(game, "ore", 1), "not-in-port");
    same(() => buy(game, "timber", 1), "not-in-port");
    const home = newGame("harbour");
    expect(buy(home, "timber", 1)).toEqual([refused("not-in-port")]);
    expect(buy(gameAt({ x: 0, y: 3000 }), "timber", 1)).toEqual([refused("not-in-port")]);
  });

  it("never makes money at one port, in any order, however long you wait between", () => {
    for (let round = 0; round < 60; round++) {
      const rng = seedRng(`haggle-${round}`);
      const { game, port } = atMarket(`haggle-${round % 5}`);
      port.makes = [pick(rng, ["timber", "glow"] as const)];
      port.lacks = [pick(rng, ["fibre", "ore"] as const)];
      const start = int(rng, 5, 2000);
      game.coin = start;
      for (let i = 0; i < 80; i++) {
        const good = pick(rng, GOOD_IDS);
        if (next(rng) < 0.2) {
          game.tick += ticksIn(1);
          passPorts(game, 1);
        } else if (next(rng) < 0.5) buy(game, good, int(rng, 1, 30));
        else sell(game, good, int(rng, 1, 30));
      }
      for (const good of GOOD_IDS) sell(game, good, 1000);
      expect(game.coin).toBeLessThanOrEqual(start);
    }
  });
});

it("never trades bitumen in an ordinary market", () => {
  const { game, port } = atMarket();
  game.ship.hold.bitumen = 3;
  expect(priceOf(port, "bitumen")).toEqual({ buy: Infinity, sell: 0 });
  expect(buy(game, "bitumen", 1)).toEqual([refused("short")]);
  expect(sell(game, "bitumen", 1)).toEqual([refused("not-now")]);
});

describe("oil", () => {
  it("is dealt in by some ports, by their ring, and by none near the hub", () => {
    const share = { easy: [0, 0], middling: [0, 0], hard: [0, 0] };
    for (const seed of SEEDS) {
      const world = generateWorld(seed);
      for (const { island, usual, stock } of world.ports) {
        const ring = bandOrHub(seaOf(world.regions, islandById(world, island).region));
        if (!ring || ring === "hub") throw new Error("a port at the hub");
        expect(stock.oil).toBe(usual.oil);
        expect([0, PORTS.keeps.oil]).toContain(usual.oil);
        const [all = 0, some = 0] = share[ring];
        share[ring] = [all + 1, some + (usual.oil > 0 ? 1 : 0)];
      }
    }
    for (const ring of ["easy", "middling", "hard"] as const) {
      const [all = 0, some = 0] = share[ring];
      expect(Math.abs(some / all - PORTS.oil[ring])).toBeLessThan(0.1);
    }
  });

  it("can't be bought, sold or waited for anywhere else", () => {
    const { game, port } = atMarket();
    game.coin = 1e6;
    game.ship.hold.oil = 2;
    port.usual.oil = 0;
    // Not even with some lying about.
    for (const oil of [0, 3]) {
      port.stock.oil = oil;
      expect(buy(game, "oil", 1)).toEqual([refused("short")]);
      expect(sell(game, "oil", 1)).toEqual([refused("not-now")]);
    }
    port.stock.oil = 0;
    game.tick += ticksIn(30);
    passPorts(game, 30);
    expect(port.stock.oil).toBe(0);
  });
});

describe("whoever holds the port", () => {
  it("thinks as the port does of a trade there, a little, and nobody else does", () => {
    const { game, port } = atMarket();
    noPowers(game);
    Object.assign(port, { ...plain(["timber"], ["ore"]), island: port.island });
    give(game, "salvage", port.island);
    Object.assign(game.ship.hold, { ore: 4, timber: 4 });
    const views = () => game.powers.map((p) => p.view);
    const by = (act: () => unknown) => {
      const before = views();
      act();
      return views().map((v, i) => v - (before[i] as number));
    };
    const only = (n: number) => game.powers.map((p) => (p.id === "salvage" ? n : 0));
    const [good, bad] = [quote(port, "ore", "sell", 4), quote(port, "timber", "sell", 4)];
    expect(good).toBeGreaterThan(0);
    const near = (got: number[], n: number) =>
      got.forEach((v, i) => void expect(v).toBeCloseTo(only(n)[i] as number, 9));
    near(
      by(() => sell(game, "ore", 4)),
      good * OPINION.trade,
    );
    near(
      by(() => sell(game, "timber", 4)),
      -bad * OPINION.trade,
    );
  });
});

describe("goodwill", () => {
  const near = (port: Port, by: number) => expect(port.goodwill).toBeCloseTo(50 + by, 9);
  /** An ordinary port, except that it makes or lacks this, halfway to loving you. */
  const market = (makes: Good[], lacks: Good[]) => {
    const { game, port } = atMarket();
    Object.assign(port, { ...plain(makes, lacks), island: port.island, goodwill: 50 });
    game.coin = 1e6;
    return { game, port };
  };

  it("grows with every coin spent on what a port makes, or paid for what it doesn't", () => {
    const { game, port } = market(["timber"], ["ore"]);
    const spent = quote(port, "timber", "buy", 9);
    buy(game, "timber", 9);
    near(port, spent * CLAIM.trade);
    game.ship.hold.canvas = 9;
    const made = quote(port, "canvas", "sell", 9);
    sell(game, "canvas", 9);
    near(port, (spent + made) * CLAIM.trade);
  });

  it("shrinks as fast the other way round", () => {
    const { game, port } = market(["timber"], []);
    game.ship.hold.timber = 9;
    const made = quote(port, "timber", "sell", 9);
    sell(game, "timber", 9);
    near(port, -made * CLAIM.trade);
    const spent = quote(port, "canvas", "buy", 5);
    buy(game, "canvas", 5);
    near(port, -(made + spent) * CLAIM.trade);
  });

  it("grows by more for bringing what a port lacks, and less for taking it", () => {
    const { game, port } = market([], ["ore"]);
    game.ship.hold.ore = 9;
    const made = quote(port, "ore", "sell", 9);
    sell(game, "ore", 9);
    near(port, made * (CLAIM.trade + CLAIM.wanted));
    port.goodwill = 50;
    const spent = quote(port, "ore", "buy", 4);
    buy(game, "ore", 4);
    near(port, -spent * (CLAIM.trade + CLAIM.wanted));
  });

  it("stays from -100 to 100, and a refusal doesn't touch it", () => {
    const { game, port } = market([], ["glow"]);
    port.goodwill = 99.9;
    game.ship.hold.glow = 9;
    sell(game, "glow", 9);
    expect(port.goodwill).toBe(100);
    port.goodwill = -99.9;
    buy(game, "glow", 9);
    expect(port.goodwill).toBe(-100);
    game.coin = 0;
    port.goodwill = 40;
    buy(game, "glow", 1);
    expect(port.goodwill).toBe(40);
  });

  it("can't be had cheaply by trading the same crate back and forth", () => {
    const { game, port } = atMarket();
    const { island } = port;
    for (const good of GOOD_IDS)
      for (const [makes, lacks] of [
        [[], []],
        [[good], []],
        [[], [good]],
      ] as [Good[], Good[]][])
        for (let stock = 1; stock <= 60; stock++)
          for (const n of [1, 3, 10]) {
            Object.assign(port, plain(makes, lacks), { island });
            port.stock[good] = Math.max(stock, n);
            port.goodwill = 50;
            game.coin = 1e6;
            game.ship.hold[good] = 0;
            buy(game, good, n);
            sell(game, good, n);
            // No more than the coin it cost would have bought in honest trade.
            const honest = (1e6 - game.coin) * CLAIM.trade;
            const gained = port.goodwill - 50;
            expect(gained, `${n} ${good} of ${stock}`).toBeLessThan(honest + 1e-9);
          }
  });

  it("comes to an agreement in four to six good trades", () => {
    // A good trade: most of a skiff-load of something they lack, once they have used up the last.
    const trades = tradable
      .map((good) => {
        const { game, port } = market([], [good]);
        port.goodwill = CLAIM.starts;
        let count = 0;
        while (port.goodwill < CLAIM.goodwill && count < 50) {
          port.stock = { ...port.usual };
          const n = Math.min(Math.round(load(good) * 0.8), PORTS.keeps[good]);
          game.ship.hold[good] = n;
          sell(game, good, n);
          count++;
        }
        return count;
      })
      .toSorted((a, b) => a - b);
    const middle = trades[Math.floor(trades.length / 2)];
    expect(middle).toBeGreaterThanOrEqual(4);
    expect(middle).toBeLessThanOrEqual(6);
  });
});

describe("a trade run", () => {
  /** Buy where it is made and sell where it is lacked. `gain` is what the last unit added. */
  const voyage = (good: Good, amount: number) => {
    const from = plain([good]);
    const to = plain([], [good]);
    const cost = quote(from, good, "buy", amount);
    const pay = quote(to, good, "sell", amount);
    const last = (port: Port, way: "buy" | "sell") =>
      quote(port, good, way, amount) - quote(port, good, way, amount - 1);
    return { ratio: pay / cost, gain: last(to, "sell") - last(from, "buy") };
  };

  it.each(tradable)("roughly doubles the cost of a load: %s", (good) => {
    const { ratio } = voyage(good, Math.min(load(good), PORTS.keeps[good]));
    expect(ratio).toBeGreaterThan(1.55);
    expect(ratio).toBeLessThan(2.6);
  });

  it.each(tradable)("stops paying soon after one load: %s", (good) => {
    expect(voyage(good, Math.round(PORTS.keeps[good] / 2)).gain).toBeGreaterThan(0);
    expect(voyage(good, Math.round(PORTS.keeps[good] * 1.3)).gain).toBeLessThanOrEqual(0);
  });
});

describe("time", () => {
  it("brings stocks back to usual in about six days, from either side, and no further", () => {
    const { game, port } = atMarket();
    const wait = (days: number) => {
      for (let t = 0; t < days * 480; t++) {
        game.tick += 15;
        passPorts(game, 1 / 480);
      }
    };
    port.stock.ore = port.usual.ore + PORTS.keeps.ore;
    port.stock.timber = Math.max(0, port.usual.timber - PORTS.keeps.timber);
    const gap = () => Math.abs(port.stock.ore - port.usual.ore);
    wait(3);
    expect(gap()).toBeGreaterThan(PORTS.keeps.ore * 0.35);
    expect(gap()).toBeLessThan(PORTS.keeps.ore * 0.65);
    wait(3.2);
    expect(port.stock).toEqual(port.usual);
    wait(2);
    expect(port.stock).toEqual(port.usual);
  });

  it("comes to the same in one long wait as in many short ones, and goes by itself at sea", () => {
    const a = atMarket();
    const b = atMarket();
    for (const { port } of [a, b]) port.stock.fibre += 30;
    a.game.tick += ticksIn(2);
    passPorts(a.game, 2);
    for (let i = 0; i < 960; i++) {
      b.game.tick += 15;
      passPorts(b.game, 1 / 480);
    }
    expect(a.port.stock).toEqual(b.port.stock);
    expect(a.port.stock.fibre).toBeLessThan(a.port.usual.fibre + 30);
    a.game.tick += ticksIn(60);
    passPorts(a.game, 60);
    expect(a.port.stock).toEqual(a.port.usual);
  });
});

describe("harbour words", () => {
  it("has a steady line for every harbour, and several for each band", () => {
    for (const band of ["easy", "middling", "hard"] as const) {
      const lines = new Set(Array.from({ length: 200 }, (_, id) => harbourLine(band, id)));
      expect(lines.size).toBeGreaterThanOrEqual(6);
      expect(lines.size).toBe(PORT_WORDS.harbours[band].length);
      expect(harbourLine(band, 41)).toBe(harbourLine(band, 41));
    }
  });
});
