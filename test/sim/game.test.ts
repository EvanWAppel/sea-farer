import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { TALES } from "../../src/content/tales";
import { DISC, SITES, TICKS_PER_SECOND } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { type Command, dayOf, newGame, obey, step } from "../../src/sim/game";
import { dist, wrap } from "../../src/sim/geometry";
import { inPort } from "../../src/sim/port";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { ticksIn } from "../../src/sim/state";
import { barToChoose } from "../../src/sim/tales";
import { freshMemory } from "../../src/sim/ur-people";
import { coastRadius, islandById } from "../../src/sim/world";
import { anchorAt, gameAt, openSea, run, siteOf } from "../helpers/game";

/** A fixed, busy set of orders. */
const orders = (tick: number): Command[] => {
  if (tick === 0) return [{ type: "sail", set: 2 }];
  if (tick % 200 === 50) return [{ type: "rudder", to: 1 }];
  if (tick % 200 === 90) return [{ type: "rudder", to: 0 }];
  if (tick % 700 === 600) return [{ type: "rudder", to: -1 }];
  return [];
};

describe("a new game", () => {
  it("starts at anchor beside home, afloat", () => {
    for (let i = 0; i < 30; i++) {
      const g = newGame(`start-${i}`);
      const home = g.world.islands.find((x) => x.id === g.home);
      if (!home) throw new Error("no home");
      expect(g.ship.anchored).toBe(true);
      const bearing = Math.atan2(g.ship.y - home.y, g.ship.x - home.x);
      expect(dist(g.ship, home)).toBeGreaterThan(coastRadius(home, bearing));
      expect(dist(g.ship, home)).toBeLessThan(home.reach + 200);
      expect(g.region).toBe(home.region);
      expect(run(g, 60)).toEqual([]);
    }
  });

  it("points out to sea with the wind behind, so making sail is all it takes to leave", () => {
    for (let i = 0; i < 60; i++) {
      const g = newGame(`leave-${i}`);
      const events = run(g, TICKS_PER_SECOND * 15, [{ type: "sail", set: 1 }]);
      expect(events.filter((e) => e.type === "aground")).toEqual([]);
      expect(g.ship.speed).toBeGreaterThan(25);
    }
  });

  it("can be saved and reopened whatever the planet is called", () => {
    for (const seed of ["", "🌊🌊", "x".repeat(5000)]) {
      const g = newGame(seed);
      expect(parseSave(writeSave(g))).toEqual(g);
    }
  });

  it("counts days from one", () => {
    const g = newGame("days");
    expect(dayOf(g)).toBe(1);
    g.tick = TICKS_PER_SECOND * 240;
    expect(dayOf(g)).toBe(2);
  });
});

describe("the rim", () => {
  it("can be reached from home, and takes the ship", () => {
    const g = newGame("over-the-edge");
    g.nextEvent = 1e6;
    // Anything smaller would founder in the ocean on the way.
    Object.assign(g.ship, { kind: "frigate", hands: HULLS.frigate.minHands });
    step(g, [{ type: "sail", set: 2 }]);
    let lost = false;
    let steps = 0;
    while (!lost && steps++ < TICKS_PER_SECOND * 900) {
      // Outward, but never closer to the wind than the sails can stand.
      const outward = Math.atan2(g.ship.y, g.ship.x);
      const from = windAt(g.world.wind, g.ship, g.tick / TICKS_PER_SECOND).to + Math.PI;
      const near = wrap(outward - from);
      const course = Math.abs(near) < 1 ? from + (near < 0 ? -1 : 1) : outward;
      const off = wrap(course - g.ship.heading);
      const to = off > 0.1 ? 1 : off < -0.1 ? -1 : 0;
      lost = step(g, [{ type: "rudder", to }]).some((e) => e.type === "lost-over-rim");
    }
    expect(lost).toBe(true);
    expect(g.losses).toBe(1);
    expect(inPort(g)).toBe(true);
    expect(g.ship).toMatchObject({ anchored: true, sail: 0, speed: 0 });
  });

  it("has a line past which a sailboat cannot get back", () => {
    const getsBack = (fraction: number) => {
      const g = openSea(gameAt({ x: DISC.radius * fraction, y: 0 }, Math.PI));
      g.world.wind = { heading: Math.PI, phases: [0, 0, 0, 0] }; // home on a following wind
      const events = run(g, TICKS_PER_SECOND * 90, [{ type: "sail", set: 2 }]);
      return !events.some((e) => e.type === "lost-over-rim");
    };
    expect(getsBack(0.8)).toBe(true);
    expect(getsBack(0.99)).toBe(false);
  });
});

describe("regions", () => {
  it("announces crossing a border once", () => {
    const g = openSea(gameAt({ x: 0, y: 0 }));
    run(g, 1);
    const inner = g.world.regions.find((r) => r.ring === "inner");
    if (!inner) throw new Error("no region");
    Object.assign(g.ship, { x: inner.x, y: inner.y });
    expect(run(g, 30)).toEqual([{ type: "entered-region", region: inner.id }]);
  });
});

describe("replay and saves", () => {
  it("remembers which way round an island the pilot is going and rejects invalid sides", () => {
    const game = newGame("rounding");
    game.ship.rounding = { island: game.home, side: -1 };
    expect(parseSave(writeSave(game)).ship.rounding).toEqual(game.ship.rounding);
    Object.assign(game.ship.rounding, { side: 0 });
    expect(() => parseSave(writeSave(game))).toThrow(/damaged/);
  });
  it("opens a version 23 rounding without a bearing and checks new bearings", () => {
    const game = newGame("turn");
    game.ship.rounding = { island: game.home, side: 1 };
    const file = JSON.parse(writeSave(game));
    file.version = 23;
    expect(parseSave(JSON.stringify(file)).ship.rounding).toEqual(game.ship.rounding);
    Object.assign(game.ship.rounding, { bearing: 1 });
    expect(parseSave(writeSave(game)).ship.rounding).toEqual(game.ship.rounding);
    Object.assign(game.ship.rounding, { bearing: 4 });
    expect(() => parseSave(writeSave(game))).toThrow(/ship orders/);
  });
  // Recorded after refilling the sky (D-138) and moving six names on the rim (D-139). Take the first affordable choice.
  it.each([
    ["trade-winds", "5b162e07373aa00c80e5acc01b455d05c5efcd39ee06a20b35541e2d545001b6"],
    // 296 ticks in a crossing. D-137 now charges for the way made.
    ["spring-tide", "cf9c0c87d94947ab15fb5c044e56b7193d98fd8a8b54ae3229e43323b551f2a0"],
  ])("plays three days on the new disc unchanged on %s", (seed, expected) => {
    const game = newGame(seed);
    const guards = Object.fromEntries(
      game.world.regions
        .filter((r) => r.ring === "inner")
        .map((r) => [
          r.id,
          game.powers.find((p) =>
            game.world.islands.some((i) => i.region === r.id && p.seat === i.id),
          )?.id ?? "nobles",
        ]),
    );
    const ticks = ticksIn(3);
    for (let i = 0; i < ticks; i++)
      step(
        game,
        game.tale
          ? [
              {
                type: "choose",
                choice: TALES[game.tale.id].choices.findIndex((c) => !barToChoose(game, c)),
              },
            ]
          : orders(i),
      );
    expect(game.tick).toBe(ticks);
    // D-153 adds fields only to holdings, and neither voyage claims an island.
    expect(game.holdings).toEqual([]);
    // D-140 adds the empty history. Everything in format 24 must still replay byte for byte.
    const { claims, memory, gender, neon, seas, deep, inner, ...before } = game;
    // D-179. Neither skiff has met a seller or a blockade.
    expect(inner).toEqual({ guards, open: [], broken: [], sellers: [], launched: false });
    // D-178. Both skiffs weighed anchor at home, though neither made for the deep.
    expect(deep).toEqual({ legacy: false, order: [], sent: false, lost: false, shore: game.home });
    // D-156. Generated voyages have no authored sea history.
    expect(seas).toEqual({});
    // D-152 gives the signs their own luck. Nobody reads one in a headless replay.
    expect(neon).toEqual(
      seed === "trade-winds"
        ? { rng: { s: 774083626 }, islands: [0, 41, 93, 152], asked: false }
        : {
            rng: { s: 678059499 },
            islands: [8, 37, 40, 45, 46, 55, 81, 88, 99, 111, 115, 121, 132, 147],
            asked: false,
          },
    );
    // D-149. No beach choice was made in this replay.
    expect(gender).toBe("neither");
    // D-146 adds what people remember. Bernard is waiting for a word.
    expect(memory).toEqual({ ...freshMemory(), evening: true });
    expect(claims).toEqual({
      problems: [],
      things: [],
      forced: [],
      conflicts: [],
      burned: [],
      altar: null,
      rites: null,
      reply: null,
    });
    // D-151 only remembers a departure while in a gap. Neither voyage ends in one.
    expect(game.ship.departure).toBeUndefined();
    for (const captain of game.captains) expect(captain.putBack).toBeUndefined();
    // D-144 adds only empty bitumen entries to these two voyages.
    const inventories = [
      game.stores,
      game.ship.hold,
      ...game.world.ports.flatMap((p) => [p.stock, p.usual]),
      ...game.boats.map((b) => b.ship.hold),
    ];
    for (const goods of inventories) {
      expect(goods.bitumen).toBe(0);
      expect(goods.longBox).toBe(0); // D-180. Neither voyage buys from Bev.
    }
    // D-162. Compare the rest of the generated disc under the old chart name.
    const market = before.world.regions.find((r) => r.name === "The Bleeding Edge");
    expect(market?.difficulty).toBe(3);
    if (market) market.name = "The Audible Edge";
    const old = JSON.stringify(before, (key, value) =>
      key === "departure" ||
      key === "putBack" ||
      ((key === "bitumen" || key === "longBox") && value === 0)
        ? undefined
        : value,
    );
    expect(createHash("sha256").update(old).digest("hex")).toBe(expected);
  });

  it("the same seed and orders give exactly the same game", () => {
    const a = newGame("replay");
    const b = newGame("replay");
    for (let i = 0; i < 3000; i++) expect(step(a, orders(i))).toEqual(step(b, orders(i)));
    expect(a).toEqual(b);
  });

  it("a game saved, closed and resumed carries on exactly as it would have", () => {
    const a = newGame("resume");
    for (let i = 0; i < 1000; i++) step(a, orders(i));
    const b = parseSave(writeSave(a));
    expect(b).toEqual(a);
    for (let i = 1000; i < 2500; i++) {
      step(a, orders(i));
      step(b, orders(i));
    }
    expect(b).toEqual(a);
  });

  it("counts an order the moment it is given, before time moves", () => {
    const g = newGame("orders");
    obey(g, { type: "sail", set: 1 });
    expect(parseSave(writeSave(g)).ship.sail).toBe(1);
    expect(g.tick).toBe(0);
  });

  it("rejects files that aren't saves, with a reason", () => {
    const good = JSON.parse(writeSave(newGame("bad")));
    const broken = (change: (s: typeof good) => void) => {
      const copy = structuredClone(good);
      change(copy);
      return () => parseSave(JSON.stringify(copy));
    };
    expect(() => parseSave("not json")).toThrow(/isn't a Sea Farer save/);
    expect(() => parseSave("null")).toThrow(/isn't a Sea Farer save/);
    expect(() => parseSave('{"a":1}')).toThrow(/isn't a Sea Farer save/);
    expect(broken((s) => (s.version = SAVE_VERSION + 1))).toThrow(/newer version/);
    expect(broken((s) => (s.game.ship.x = null))).toThrow(/damaged/);
    expect(broken((s) => (s.game.ship.sail = 7))).toThrow(/damaged/);
    expect(broken((s) => (s.game.world.islands[0].coast = []))).toThrow(/damaged/);
    expect(broken((s) => (s.game.home = 9999))).toThrow(/damaged/);
    expect(broken((s) => delete s.game.world.wind)).toThrow(/damaged/);
  });

  it("rejects numbers that are possible but absurd, which would hang or break the game", () => {
    const good = JSON.parse(writeSave(newGame("absurd")));
    const cases: ((s: typeof good) => void)[] = [
      (s) => Object.assign(s.game.ship, { x: 2.5e18, anchored: false }),
      (s) => (s.game.ship.speed = 1e300),
      (s) => (s.game.ship.turn = -1e300),
      (s) => (s.game.ship.heading = 1e300),
      (s) => (s.game.tick = 2 ** 53),
      (s) => (s.game.tick = 2 ** 53 - 1),
      (s) => (s.game.world.regions[3].x = 1.7e308),
      (s) => (s.game.world.islands.find((i: { id: number }) => i.id === s.game.home).x = 30_000),
      (s) => (s.game.world.wind.phases[0] = 1e300),
    ];
    for (const change of cases) {
      const copy = structuredClone(good);
      change(copy);
      expect(() => parseSave(JSON.stringify(copy)), String(change)).toThrow(/damaged/);
    }
  });
});

describe("a saved new game", () => {
  const text = writeSave(newGame("home"));

  it("keeps the same planet, with somewhere to work and food aboard", () => {
    const before = JSON.parse(text).game;
    const game = parseSave(text);
    expect(game.tick).toBe(before.tick);
    expect(game.ship).toEqual(before.ship);
    expect(game.world).toEqual(before.world);
    expect(game.ship.hold.provisions).toBeGreaterThan(0);
    expect(islandById(game.world, game.home).seen).toBe(true);
    expect(parseSave(writeSave(game))).toEqual(game);
    expect(() => run(game, 2000, [{ type: "sail", set: 2 }])).not.toThrow();
  });

  it("has the basics at home even with no other island in its region", () => {
    const game = newGame("alone");
    const { home, world } = game;
    const here = islandById(world, home).region;
    const other = world.regions.find((r) => r.ring === "inner" && r.id !== here);
    if (!other) throw Error("Missing neighbouring sea");
    for (const island of world.islands)
      if (island.region === here && island.id !== home) island.region = other.id;
    for (const site of world.sites) if (site.region === here && !site.home) site.region = other.id;
    const { sites, islands } = parseSave(writeSave(game)).world;
    expect(islands.filter((i) => i.region === here)).toHaveLength(1);
    const own = sites.filter((s) => s.home);
    expect(own.map((s) => s.kind).toSorted()).toEqual(
      [...SITES.homeLand, SITES.homeSea].toSorted(),
    );
    expect(own.filter((s) => s.island === home)).toHaveLength(SITES.homeLand.length);
    expect(sites.filter((s) => s.island === home)).toHaveLength(SITES.homeLand.length);
  });

  it("is still refused when damaged, with a reason and not a crash", () => {
    const cases: ((g: { [k: string]: unknown }) => void)[] = [
      (g) => (g.world = null),
      (g) => (g.ship = 4),
      (g) => ((g.world as { islands: unknown }).islands = [null, 7]),
      (g) => ((g.world as { regions: unknown }).regions = "all of them"),
      (g) => (g.home = 999),
    ];
    for (const change of cases) {
      const file = JSON.parse(text);
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), String(change)).toThrow(/damaged/);
    }
  });
});

describe("saves of a busy game", () => {
  const busy = () => {
    const game = newGame("busy");
    game.stores.timber = 12;
    run(game, 1, [{ type: "craft", recipe: "planks" }]);
    const site = siteOf(game, "timber");
    anchorAt(game, site);
    run(game, 200, [{ type: "work", on: true }]);
    // One that ends by waiting, one by paying, and one by delivery.
    game.trades = [
      { id: "gull", until: game.tick + 20_000, to: null },
      { id: "debt", until: null, to: null },
      { id: "passenger", until: null, to: game.world.islands.at(-1)?.id ?? null },
    ];
    game.ship.gear = ["muskets"];
    return game;
  };

  it("carry on exactly as they would have", () => {
    const a = busy();
    const b = parseSave(writeSave(a));
    expect(b).toEqual(a);
    expect(a.work && a.jobs.length > 0 && a.trades.length === 3).toBeTruthy();
    expect(run(a, 6000)).toEqual(run(b, 6000));
    expect(b).toEqual(a);
  });

  it("are checked in every new part", () => {
    const good = JSON.parse(writeSave(busy()));
    const cases: ((g: typeof good.game) => void)[] = [
      (g) => (g.ship.hull = 0),
      (g) => (g.ship.hull = 1e9),
      (g) => (g.ship.hands = 400),
      (g) => (g.ship.hands = 0),
      (g) => (g.ship.meal = -4),
      (g) => (g.ship.hold.ore = -1),
      (g) => (g.ship.hold.ore = 0.5),
      (g) => delete g.stores.glow,
      (g) => (g.stores.cheese = 3),
      (g) => (g.ship.gear = ["muskets", "muskets"]),
      (g) => (g.ship.gear = ["constructor"]),
      (g) => (g.jobs[0].recipe = "toString"),
      (g) => (g.jobs[0].ticks = "soon"),
      (g) => (g.jobs[0].ticks = -1),
      (g) => (g.jobs = g.jobs[0]),
      (g) => (g.jobs[0].left = 2),
      (g) => g.jobs.push({ level: 3, ticks: 5 }),
      (g) => g.jobs.push({ level: 2, ticks: 5 }, { level: 2, ticks: 5 }),
      (g) => g.jobs.push({ hull: "raft", called: "Nope", ticks: 5 }),
      (g) => g.jobs.push({ hull: "skiff", ticks: 5 }),
      (g) => (g.xp = -1),
      (g) => (g.xp = "plenty"),
      (g) => delete g.xp,
      (g) => (g.work.site = 99_999),
      (g) => (g.trades[0].id = "__proto__"),
      (g) => (g.trades[1] = g.trades[0]),
      (g) => (g.trades[0].to = 99_999),
      (g) => (g.world.sites[3].kind = "cheese"),
      (g) => (g.world.sites[3].stock = 1e9),
      (g) => (g.world.sites[3].region = 0),
      (g) => (g.world.sites[3].island = 99_999),
      (g) => (g.world.islands[2].seen = "yes"),
      (g) => (g.world.sites[3].x = 1e5),
      (g) => (g.world.sites[3].unease = 1.5),
      (g) => (g.world.sites[3].shutUntil = -5),
      (g) => (g.world.sites[3].shutUntil = 1e12),
      (g) => (g.jobs[0].ticks = 1e12),
      (g) => (g.work.progress = 7),
      (g) => (g.ship.anchored = false),
      (g) => (g.work.site = (g.work.site + 40) % g.world.sites.length),
      (g) => (g.ship.hold.ore = 1000),
      // The gull waits, the debt is paid, the passenger is delivered. No mixing.
      (g) => (g.trades[0].until = null),
      (g) => (g.trades[0].until = "later"),
      (g) => (g.trades[0].until = 1e12),
      (g) => (g.trades[0].to = 5),
      (g) => (g.trades[1].until = 5),
      (g) => (g.trades[2].to = null),
      (g) => (g.trades[2].to = g.home),
    ];
    for (const change of cases) {
      const copy = structuredClone(good);
      change(copy.game);
      expect(() => parseSave(JSON.stringify(copy)), String(change)).toThrow(/damaged/);
    }
  });
});
