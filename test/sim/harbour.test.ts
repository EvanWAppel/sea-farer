import { describe, expect, it } from "vitest";
import { GOOD_IDS, GOODS, type Good } from "../../src/content/goods";
import {
  HARBOUR_BARS,
  HARBOUR_LEVELS,
  HARBOUR_MARKET,
  HARBOUR_WORDS,
} from "../../src/content/harbour";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { PORTS } from "../../src/content/ports";
import { REFUSED } from "../../src/content/text";
import { SITES } from "../../src/content/tuning";
import { noGoods, roomFor } from "../../src/sim/cargo";
import { findFault } from "../../src/sim/faults";
import { type Command, type Game, newGame, obey } from "../../src/sim/game";
import { barToImprove, improving, levelOf, nextLevel } from "../../src/sim/harbour";
import { claimsHere, depotOn } from "../../src/sim/holdings";
import { dealsIn, homeMarket, marketHere, passPorts, priceOf, quote } from "../../src/sim/market";
import { portHere } from "../../src/sim/port";
import { parseSave, writeSave } from "../../src/sim/save";
import { passSites } from "../../src/sim/sites";
import { ticksIn } from "../../src/sim/state";
import { gameAtHome } from "../helpers/fleet";
import { anchorHome, homeSite, ofType, run } from "../helpers/game";
import {
  emptyHold,
  expectRefusal,
  levelAt,
  raiseHome,
  setHome,
  usualStock,
} from "../helpers/harbour";
import { bringAlongside, gameAtHolding } from "../helpers/holdings";
import { gameInPort, plainPort } from "../helpers/ports";
import { finishWork, seasoned } from "../helpers/queue";

const improve: Command = { type: "improve" };
const TOP = HARBOUR_LEVELS.length;
/** Every level there is to climb to. */
const STEPS = HARBOUR_LEVELS.map((_, i) => i + 1).slice(1);
/** What home's market deals in: everything but what has to be fetched from further out. */
const DEALT = GOOD_IDS.filter(
  (good) => !(HARBOUR_MARKET.without as readonly Good[]).includes(good),
);
const plenty = () =>
  noGoods(Object.fromEntries(GOOD_IDS.map((good) => [good, 500])) as Record<string, number>);

/** A game as it is written once it has been saved and opened. The same text, if nothing was lost. */
const resaved = (game: Game) => writeSave(parseSave(writeSave(game)));

describe("the levels of the home harbour", () => {
  it("are five, from a landing to a great port, each dearer and slower than the last", () => {
    expect(HARBOUR_LEVELS.map((l) => l.id)).toEqual([
      "landing",
      "jetty",
      "harbour",
      "port",
      "great",
    ]);
    const [first, ...rest] = HARBOUR_LEVELS;
    expect(first).toMatchObject({ needs: {}, days: 0, sites: 1, market: false, benches: 1 });
    rest.forEach((level, i) => {
      const before = levelAt(i + 1);
      expect(level.days).toBeGreaterThan(before.days);
      expect(level.sites).toBeGreaterThan(before.sites);
      expect(level.benches).toBeGreaterThanOrEqual(before.benches);
      const cost = (needs: Record<string, number>) =>
        Object.values(needs).reduce((sum, n) => sum + n, 0);
      expect(cost(level.needs)).toBeGreaterThan(cost(before.needs));
      for (const n of Object.values(level.needs)) expect(n).toBeGreaterThan(0);
    });
  });

  it("bring a market at the third, more benches after it, and a yard only at the last", () => {
    expect(HARBOUR_LEVELS.map((l) => l.market)).toEqual([false, false, true, true, true]);
    expect(HARBOUR_LEVELS.map((l) => l.benches)).toEqual([1, 1, 1, 2, 3]);
    expect(HARBOUR_LEVELS.map((l) => l.yard)).toEqual([false, false, false, false, true]);
  });

  it("each have a name, something said about them, and words for every refusal", () => {
    for (const { name, about } of HARBOUR_LEVELS) {
      expect(name.length).toBeGreaterThan(3);
      expect(about.length).toBeGreaterThan(20);
      expect(HARBOUR_WORDS.improved(name)).toContain(name.toLowerCase());
    }
    expect(new Set(HARBOUR_LEVELS.map((l) => l.name)).size).toBe(TOP);
    const { improve: bars } = HARBOUR_BARS;
    expect(Object.keys(bars).sort()).toEqual([
      "improving",
      "level",
      "not-home",
      "queue-full",
      "short",
      "top-level",
    ]);
    // Said as they are, too, by anything that doesn't know which order was refused.
    for (const why of ["improving", "not-home", "top-level", "queue-full"] as const)
      expect(REFUSED[why]).toBe(bars[why]);
    // Home is built, not made.
    expect(bars.level).not.toBe(REFUSED.level);
  });
});

describe("improving home", () => {
  it("starts from a landing, with nothing under way", () => {
    const game = newGame("home");
    expect(game.harbour).toEqual({ level: 1, market: null });
    expect(game.jobs).toEqual([]);
    expect(levelOf(game).id).toBe("landing");
    expect(nextLevel(game)?.id).toBe("jetty");
  });

  it.each(STEPS)("to level %i is paid for from the stores, then the hold, and takes days", (to) => {
    const game = gameAtHome();
    setHome(game, to - 1);
    game.tick = 500;
    emptyHold(game);
    const { needs, days } = levelAt(to);
    game.stores = noGoods({ ...needs, planks: 3 });
    game.ship.hold.planks = (needs.planks ?? 0) - 3 + 1;
    const { market } = structuredClone(game.harbour);
    expect(barToImprove(game)).toBeNull();
    expect(obey(game, improve)).toEqual([]);
    expect(game.stores).toEqual(noGoods());
    expect(game.ship.hold).toEqual(noGoods({ planks: 1 }));
    // It is no bigger until the work is done, which is on home's queue (T-W04).
    expect(game.harbour).toEqual({ level: to - 1, market });
    expect(game.jobs).toEqual([{ level: to, ticks: ticksIn(days) }]);
    expect(findFault(game)).toBeNull();
  });

  it("is done at anchor at home and nowhere else", () => {
    const game = gameAtHome();
    game.stores = plenty();
    game.ship.hold = noGoods(levelAt(2).needs);
    game.ship.anchored = false;
    expectRefusal(game, improve, "not-home");
    expect(barToImprove(game)).toBe("not-home");

    const { game: inPort } = gameInPort();
    inPort.stores = plenty();
    inPort.ship.hold = noGoods(levelAt(2).needs);
    expectRefusal(inPort, improve, "not-home");

    const { game: away, holding } = gameAtHolding({ buildings: ["harbour", "workshop", "yard"] });
    away.stores = plenty();
    holding.stores = plenty();
    expectRefusal(away, improve, "not-home");
  });

  it("wants all of the goods, goes one step at a time, and stops at the top", () => {
    const game = gameAtHome();
    emptyHold(game);
    expectRefusal(game, improve, "short");
    const { needs } = levelAt(2);
    game.stores = noGoods({ ...needs, canvas: (needs.canvas ?? 0) - 1 });
    expectRefusal(game, improve, "short");
    expect(barToImprove(game)).toBe("short");

    game.stores = plenty();
    expect(obey(game, improve)).toEqual([]);
    expectRefusal(game, improve, "improving");
    expect(barToImprove(game)).toBe("improving");
    // What is being built is the next one still.
    expect(nextLevel(game)?.id).toBe("jetty");

    setHome(game, TOP);
    expectRefusal(game, improve, "top-level");
    expect(nextLevel(game)).toBeNull();
  });

  it("says it is being built already before it says there isn't enough, when both are so", () => {
    const game = gameAtHome();
    emptyHold(game);
    game.stores = noGoods(levelAt(2).needs);
    expect(obey(game, improve)).toEqual([]);
    // Nothing is left to build the level after with, and nobody is asking for that yet.
    expect(game.stores).toEqual(noGoods());
    expect(barToImprove(game)).toBe("improving");
    expectRefusal(game, improve, "improving");
    // Once it is done, what stands in the way is the goods.
    finishWork(game);
    anchorHome(game);
    expect(game.harbour.level).toBe(2);
    expect(improving(game)).toBeNull();
    expect(barToImprove(game)).toBe("short");
  });

  it("is finished when the days are up, wherever the ship is, and says so once", () => {
    const game = gameAtHome();
    game.stores = plenty();
    obey(game, improve);
    const step = improving(game);
    expect(game.jobs).toEqual([{ level: 2, ticks: ticksIn(levelAt(2).days) }]);
    if (!step) throw new Error("nothing is going up");
    // Off somewhere else entirely.
    Object.assign(game.ship, { x: game.ship.x + 3000, anchored: false });
    game.boats = [];
    step.ticks = 20;
    expect(ofType(run(game, 19), "improved")).toEqual([]);
    expect(game.harbour.level).toBe(1);
    expect(ofType(run(game, 30), "improved")).toEqual([{ type: "improved", level: 2 }]);
    expect(game.harbour).toEqual({ level: 2, market: null });
    expect(game.jobs).toEqual([]);
    expect(ofType(run(game, 60), "improved")).toEqual([]);
    expect(game.harbour.level).toBe(2);
  });

  it("goes all the way from a landing to a great port, sound and saved at every step", () => {
    const game = gameAtHome();
    for (const to of STEPS) {
      expect(ofType(raiseHome(game, to), "improved")).toEqual([{ type: "improved", level: to }]);
      expect(game.harbour.level).toBe(to);
      expect(improving(game)).toBeNull();
      expect(levelOf(game)).toBe(levelAt(to));
      expect(findFault(game)).toBeNull();
      expect(resaved(game)).toBe(writeSave(game));
    }
    expect(levelOf(game).id).toBe("great");
  });

  it("is saved half done, and finished by whoever opens the save", () => {
    const game = gameAtHome();
    game.stores = plenty();
    obey(game, improve);
    run(game, 100);
    const opened = parseSave(writeSave(game));
    expect(opened.harbour).toEqual(game.harbour);
    expect(writeSave(opened)).toBe(writeSave(game));
    expect(opened.jobs).toEqual(game.jobs);
    expect(ofType(finishWork(opened), "improved")).toHaveLength(1);
    expect(opened.harbour.level).toBe(2);
  });
});

describe("home's own sites, as home grows", () => {
  it("hold more at every level, by its number, and keep the share they had", () => {
    const game = gameAtHome();
    const own = game.world.sites.filter((s) => s.home);
    const others = () => game.world.sites.filter((s) => !s.home).map((s) => [s.stock, s.max]);
    const untouched = others();
    const first = own.map((s) => s.max);
    const shares = [0, 0.25, 0.5, 0.8, 1];
    expect(own).toHaveLength(shares.length);
    for (const to of STEPS) {
      own.forEach((site, i) => {
        site.stock = site.max * (shares[i] as number);
      });
      raiseHome(game, to);
      own.forEach((site, i) => {
        // Whole numbers, so that the level before can always be told from them.
        expect(site.max).toBe(Math.round((first[i] as number) * levelAt(to).sites));
        // A moment's growth apart.
        expect(site.stock / site.max).toBeCloseTo(shares[i] as number, 2);
        expect(site.stock).toBeLessThanOrEqual(site.max);
      });
      expect(others()).toEqual(untouched);
    }
    expect(own.every((s, i) => s.max > 2 * (first[i] as number))).toBe(true);
  });

  it("grow back faster by as much: the same days from bare to full, of more", () => {
    const regrown = (level: number) => {
      const game = gameAtHome();
      const site = homeSite(game, "timber");
      const base = site.max;
      raiseHome(game, level);
      site.stock = 0;
      passSites(game, 1);
      expect(site.stock).toBeCloseTo(site.max / SITES.recovers);
      return site.stock / (base / SITES.recovers);
    };
    expect(regrown(1)).toBeCloseTo(1);
    for (const to of STEPS) expect(regrown(to)).toBeCloseTo(levelAt(to).sites, 1);
  });

  it("stay as safe as they were", () => {
    const game = gameAtHome();
    raiseHome(game, TOP);
    for (const site of game.world.sites.filter((s) => s.home))
      expect(site).toMatchObject({ home: true, known: true, unease: 0, shutUntil: null });
  });
});

describe("the market at home", () => {
  const buy: Command = { type: "buy", good: "timber", amount: 5 };
  const sell: Command = { type: "sell", good: "ore", amount: 4 };

  it.each([1, 2])("isn't there at level %i: nothing is bought or sold at home", (level) => {
    const game = gameAtHome();
    raiseHome(game, level);
    Object.assign(game, { coin: 1000 });
    game.ship.hold.ore = 4;
    expect(game.harbour.market).toBeNull();
    expect([homeMarket(game), marketHere(game)]).toEqual([null, null]);
    expectRefusal(game, buy, "not-in-port");
    expectRefusal(game, sell, "not-in-port");
  });

  it("opens when home is a harbour, with what an ordinary port keeps, at its prices", () => {
    const game = gameAtHome();
    raiseHome(game, 3);
    expect(game.harbour.market).toEqual(usualStock());
    const market = homeMarket(game);
    if (!market) throw new Error("no market at home");
    expect(marketHere(game)).toEqual(market);
    // The stock is the real thing, not a copy.
    expect(market.stock).toBe(game.harbour.market);
    expect(market).toMatchObject({ makes: [], lacks: [], usual: usualStock() });
    const port = plainPort();
    for (const good of DEALT) expect(priceOf(market, good)).toEqual(priceOf(port, good));
  });

  it("has no salvage, no glow, oil, bitumen and long boxes, and wants none: those are found away from home", () => {
    expect(HARBOUR_MARKET.without).toEqual(["salvage", "glow", "oil", "bitumen", "longBox"]);
    expect(DEALT).toHaveLength(GOOD_IDS.length - 5);
    for (const level of [3, 4, 5]) {
      const game = gameAtHome();
      raiseHome(game, level);
      const market = homeMarket(game);
      if (!market) throw new Error("no market at home");
      expect(Object.keys(market.stock).sort()).toEqual([...DEALT].sort());
      expect(Object.keys(market.usual).sort()).toEqual([...DEALT].sort());
      for (const good of DEALT) {
        expect(dealsIn(market, good)).toBe(true);
        const { buy, sell } = priceOf(market, good);
        expect(buy).toBeGreaterThan(0);
        expect(Number.isFinite(buy) && Number.isFinite(sell)).toBe(true);
      }
      emptyHold(game);
      Object.assign(game, { coin: 100_000 });
      for (const good of HARBOUR_MARKET.without) {
        expect(dealsIn(market, good)).toBe(false);
        // No price is worked out from stock it doesn't keep: nothing divided by nothing.
        const { buy, sell } = priceOf(market, good);
        expect(Number.isNaN(buy) || Number.isNaN(sell)).toBe(false);
        expect(sell).toBe(0);
        expect([quote(market, good, "buy", 5), quote(market, good, "sell", 5)]).toEqual([0, 0]);
        // There is none to buy, whatever is offered, and nothing is given for any.
        expectRefusal(game, { type: "buy", good, amount: 1 }, "short");
        expectRefusal(game, { type: "sell", good, amount: 1 }, "short");
        game.ship.hold[good] = 6;
        expectRefusal(game, { type: "sell", good, amount: 6 }, "not-now");
        game.ship.hold[good] = 0;
      }
      expect(findFault(game)).toBeNull();
      expect(resaved(game)).toBe(writeSave(game));
    }
  });

  it("can't be what takes home to its last two levels: those need what it doesn't sell", () => {
    const wanted = (level: number) => Object.keys(levelAt(level).needs);
    expect(wanted(4)).toContain("salvage");
    expect(wanted(5)).toEqual(expect.arrayContaining(["salvage", "glow"]));
    // Everything the levels before them need is sold at home, or gathered and made there.
    for (const level of [2, 3])
      for (const good of wanted(level)) expect(HARBOUR_MARKET.without).not.toContain(good);
  });

  it("never comes by any, however long it is left", () => {
    const game = gameAtHome();
    setHome(game, 3);
    for (let day = 0; day < PORTS.settles * 2; day++) {
      game.tick += ticksIn(1);
      passPorts(game, 1);
    }
    expect(game.harbour.market).toEqual(usualStock());
    expect(Object.keys(game.harbour.market ?? {}).sort()).toEqual([...DEALT].sort());
    // A free port goes on dealing in both of what the last levels need.
    for (const port of game.world.ports)
      for (const good of ["salvage", "glow"] as const) {
        expect(dealsIn(port, good)).toBe(true);
        expect(port.stock[good]).toBe(port.usual[good]);
        expect(port.usual[good]).toBeGreaterThan(0);
      }
  });

  it("sells no more than there is room for in the hold", () => {
    const game = gameAtHome();
    setHome(game, 3);
    emptyHold(game);
    Object.assign(game, { coin: 100_000 });
    // Whatever is in the stores is no room at all: the market deals with the ship.
    game.stores = noGoods();
    const room = roomFor(game, "timber");
    game.ship.hold.fibre = (room - 2) * GOODS.timber.weight;
    expect(roomFor(game, "timber")).toBe(2);
    expect(obey(game, { ...buy, amount: 5 })).toMatchObject([{ type: "bought", amount: 2 }]);
    expect(game.ship.hold.timber).toBe(2);
    expect(game.harbour.market?.timber).toBe(PORTS.keeps.timber - 2);
    expect(roomFor(game, "timber")).toBe(0);
    expectRefusal(game, buy, "hold-full");
    expect(findFault(game)).toBeNull();
  });

  it.each([3, 4, 5])("is kept at level %i", (level) => {
    const game = gameAtHome();
    raiseHome(game, 3);
    (game.harbour.market as Record<string, number>).ore = 2;
    raiseHome(game, level);
    expect(game.harbour.market).toMatchObject({ ore: 2 });
  });

  it("sells to the hold and buys from it, as a port does", () => {
    const game = gameAtHome();
    raiseHome(game, 3);
    emptyHold(game);
    Object.assign(game, { coin: 1000 });
    game.stores = noGoods({ timber: 50, ore: 50 });
    const port = plainPort();

    const paid = quote(port, "timber", "buy", 5);
    expect(obey(game, buy)).toEqual([{ type: "bought", good: "timber", amount: 5, coin: paid }]);
    expect(game.ship.hold.timber).toBe(5);
    expect(game.coin).toBe(1000 - paid);
    expect(game.harbour.market?.timber).toBe(PORTS.keeps.timber - 5);

    // What is in the stores stays there: the market deals with the ship.
    expectRefusal(game, sell, "short");
    game.ship.hold.ore = 4;
    const got = quote(port, "ore", "sell", 4);
    expect(obey(game, sell)).toEqual([{ type: "sold", good: "ore", amount: 4, coin: got }]);
    expect(game.ship.hold.ore).toBe(0);
    expect(game.coin).toBe(1000 - paid + got);
    expect(game.harbour.market?.ore).toBe(PORTS.keeps.ore + 4);
    expect(game.stores).toEqual(noGoods({ timber: 50, ore: 50 }));
    expect(findFault(game)).toBeNull();

    game.coin = 0;
    expectRefusal(game, buy, "no-coin");
    (game.harbour.market as Record<string, number>).timber = 0;
    expectRefusal(game, { ...buy, amount: 1 }, "short");
  });

  it("settles back to what is usual, as a port's does", () => {
    const game = gameAtHome();
    setHome(game, 3);
    const market = game.harbour.market as Record<string, number>;
    market.ore = PORTS.keeps.ore * 2;
    market.timber = 0;
    for (let t = 0; t < (PORTS.settles + 0.5) * 48; t++) {
      game.tick += ticksIn(1) / 48;
      passPorts(game, 1 / 48);
    }
    expect(game.harbour.market).toEqual(usualStock());
  });

  it("settles at a port's pace and no faster: halfway there in half the days", () => {
    const game = gameAtHome();
    setHome(game, 3);
    const market = game.harbour.market as Record<string, number>;
    const [port] = game.world.ports;
    if (!port) throw new Error("no ports");
    Object.assign(port, { ...plainPort(), island: port.island });
    for (const stock of [market, port.stock]) Object.assign(stock, { timber: 0, ore: 100 });
    for (let t = 0; t < (PORTS.settles / 2) * 48; t++) {
      game.tick += ticksIn(1) / 48;
      passPorts(game, 1 / 48);
    }
    // In half the days it takes all of what is usual to come in, half of it has, and half of it gone.
    expect(market.timber).toBe(Math.floor(PORTS.keeps.timber / 2));
    expect(market.ore).toBe(100 - Math.floor(PORTS.keeps.ore / 2));
    expect([market.timber, market.ore]).toEqual([port.stock.timber, port.stock.ore]);
    expect(market.timber).toBeLessThan(PORTS.keeps.timber);
  });

  it("pleases and offends nobody: no port's goodwill moves, and no power's view", () => {
    const game = gameAtHome();
    setHome(game, 3);
    Object.assign(game, { coin: 1000 });
    game.ship.hold.ore = 4;
    const before = structuredClone({ ports: game.world.ports, powers: game.powers });
    obey(game, buy);
    obey(game, sell);
    expect({ ports: game.world.ports, powers: game.powers }).toEqual(before);
  });

  it("is the one dealt with at home, even with a port in reach as well", () => {
    const { game, port } = gameInPort();
    anchorHome(game);
    bringAlongside(game, port.island, 10);
    Object.assign(game, { coin: 1000 });
    expect(portHere(game)).toBe(port);
    const had = port.stock.timber;
    // Until home has a market, the port is all there is.
    expect(ofType(obey(game, buy), "bought")).toHaveLength(1);
    expect(port.stock.timber).toBe(had - 5);

    setHome(game, 3);
    expect(marketHere(game)?.stock).toBe(game.harbour.market);
    expect(ofType(obey(game, buy), "bought")).toHaveLength(1);
    expect(port.stock.timber).toBe(had - 5);
    expect(game.harbour.market?.timber).toBe(PORTS.keeps.timber - 5);
  });

  it("is only at home: away from it, a port's market is the port's", () => {
    const { game, port } = gameInPort();
    setHome(game, TOP);
    expect(marketHere(game)).toBe(port);
    game.ship.anchored = false;
    expect(marketHere(game)).toBeNull();
  });
});

describe("home, however grand", () => {
  it("is no port of anybody's: nothing to claim, attack, win over or sign on at", () => {
    const game = gameAtHome();
    const ports = game.world.ports.map((p) => p.island);
    raiseHome(game, TOP);
    expect(game.world.ports.map((p) => p.island)).toEqual(ports);
    expect(ports).not.toContain(game.home);
    expect(portHere(game)).toBeNull();
    expect(claimsHere(game)).toEqual([]);
    expect(game.holdings).toEqual([]);
    expect(game.domains.some((d) => d.island === game.home)).toBe(false);
    expectRefusal(game, { type: "claim", how: "agreement" }, "not-now");
    expectRefusal(game, { type: "claim", how: "outpost" }, "not-now");
    expectRefusal(game, { type: "assault" }, "not-now");
    expectRefusal(game, { type: "sign-on" }, "not-in-port");
    expectRefusal(game, { type: "hire-captain", which: 0 }, "not-in-port");
    expectRefusal(game, { type: "build", building: "fort" }, "not-yours");
  });
});

describe("the shipyard at home", () => {
  const big = HULL_IDS.filter((id) => !HULLS[id].home);

  it("builds the big hulls once home is a great port, and not a level sooner", () => {
    expect(big.length).toBeGreaterThan(1);
    for (const level of [1, TOP - 1, TOP]) {
      const home = gameAtHome();
      raiseHome(home, level);
      expect(depotOn(home, home.home)?.yard).toBe(level === TOP);
      for (const hull of big) {
        const game = structuredClone(home);
        game.stores = noGoods(HULLS[hull].needs);
        const order: Command = { type: "build-ship", hull };
        if (level < TOP) {
          expectRefusal(game, order, "no-yard");
          continue;
        }
        expect(obey(game, order)).toEqual([]);
        expect(game.jobs).toMatchObject([{ hull }]);
        expect(game.stores).toEqual(noGoods());
        finishWork(game);
        expect(game.laidUp).toMatchObject([
          { island: game.home, how: "kept", ship: { kind: hull } },
        ]);
      }
    }
  });

  it("is home's alone: an island of yours still wants a yard of its own", () => {
    const { game, holding } = gameAtHolding({ buildings: ["harbour"] });
    seasoned(game);
    setHome(game, TOP);
    holding.stores = noGoods(HULLS.brig.needs);
    expect(depotOn(game, holding.island)?.yard).toBe(false);
    expectRefusal(game, { type: "build-ship", hull: "brig" }, "no-yard");
    holding.buildings.push("yard");
    expect(depotOn(game, holding.island)?.yard).toBe(true);
    expect(obey(game, { type: "build-ship", hull: "brig" })).toEqual([]);
  });
});
