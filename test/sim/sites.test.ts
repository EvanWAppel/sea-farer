import { describe, expect, it, vi } from "vitest";
import { GOOD_IDS, GOODS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { SITE_KINDS } from "../../src/content/sites";
import {
  DAY_SECONDS,
  DISC,
  LANDING,
  SITES,
  TICKS_PER_SECOND,
  UNEASE,
} from "../../src/content/tuning";
import { capacity, noGoods, roomFor, weightOf } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { moodOf, type Site, siteInReach } from "../../src/sim/sites";
import { coastRadius, generateWorld, islandById, regionAt } from "../../src/sim/world";
import { anchorAt, gameAt, noPowers, ofType, run, siteOf } from "../helpers/game";

// Other boats have tests of their own. Here they would only be slow company.
vi.mock("../../src/content/boats", async (original) => {
  const real = await original<typeof import("../../src/content/boats")>();
  const boats = { hub: 0, inner: 0, middle: 0, rim: 0 };
  return { ...real, TRAFFIC: { ...real.TRAFFIC, boats } };
});

const S = TICKS_PER_SECOND;
const DAY = DAY_SECONDS * S;
const SEEDS = Array.from({ length: 30 }, (_, i) => `site-${i}`);

/** At anchor by a site of this kind and already at work. */
function working(kind: Site["kind"], seed = "test"): { game: Game; site: Site } {
  const game = newGame(seed);
  const site = siteOf(game, kind);
  anchorAt(game, site);
  run(game, 1, [{ type: "work", on: true }]);
  return { game, site };
}

describe("where sites are", () => {
  it.each(SEEDS)("is sensible: %s", (seed) => {
    const world = generateWorld(seed);
    const { sites } = world;
    expect(sites.length).toBeGreaterThan(170);
    sites.forEach((site, i) => {
      expect(site.id).toBe(i);
      expect(site.stock).toBe(site.max);
      expect(site.known).toBe(false);
      if (site.island !== null) {
        const island = islandById(world, site.island);
        const angle = Math.atan2(site.y - island.y, site.x - island.x);
        expect(dist(site, island)).toBeCloseTo(coastRadius(island, angle));
        expect(island.id).not.toBe(world.home);
        expect(island.region).not.toBe(0);
      } else {
        expect(regionAt(world, site).id).toBe(site.region);
        expect(Math.hypot(site.x, site.y)).toBeLessThan(DISC.radius * DISC.landLimit);
        const gap = Math.min(...world.islands.map((o) => dist(o, site) - o.reach));
        expect(gap).toBeGreaterThanOrEqual(SITES.offshore);
      }
    });
    const homeRegion = islandById(world, world.home).region;
    const near = sites.filter((s) => s.island !== null && s.region === homeRegion);
    const kinds = new Set(near.map((s) => s.kind));
    for (const kind of SITES.starters) expect(kinds).toContain(kind);
  });

  it("puts lit water mostly toward the rim", () => {
    const { sites, regions } = generateWorld("glow");
    const rings = sites.filter((s) => s.kind === "glow").map((s) => regions[s.region]?.ring);
    expect(rings).not.toContain("inner");
    expect(rings.filter((r) => r === "rim").length).toBeGreaterThan(rings.length / 2);
  });
});

describe("working a site", () => {
  it("fills the hold with what is there, and empties the site", () => {
    const { game, site } = working("timber");
    const had = game.ship.hold.timber;
    run(game, S * 16);
    const got = game.ship.hold.timber - had;
    expect(got).toBeGreaterThanOrEqual(4);
    expect(Math.abs(site.stock - (site.max - got))).toBeLessThan(0.3); // it regrows a little
  });

  it("starts by itself on anchoring, and ends on leaving", () => {
    const game = newGame("test");
    const site = siteOf(game, "ore");
    anchorAt(game, site);
    game.ship.anchored = false;
    run(game, 1, [{ type: "anchor", down: true }]);
    expect(game.work?.site).toBe(site.id);
    run(game, 1, [{ type: "sail", set: 1 }]);
    expect(game.work).toBeNull();
  });

  it("only happens at anchor and in reach", () => {
    const game = gameAt({ x: 0, y: 3000 });
    game.world.sites = [];
    game.ship.anchored = true;
    expect(run(game, 1, [{ type: "work", on: true }])).toContainEqual({
      type: "refused",
      why: "no-site",
    });
    expect(game.work).toBeNull();
    expect(siteInReach(game)).toBeNull();
  });

  it("goes faster with more hands", () => {
    const gathered = (hands: number) => {
      const { game } = working("fibre");
      game.ship.hands = hands;
      run(game, S * 18);
      return game.ship.hold.fibre;
    };
    expect(gathered(5)).toBeGreaterThan(gathered(3) * 1.4);
  });

  it("stops when the hold is full, without going over", () => {
    const { game } = working("ore");
    game.ship.hold.planks = HULLS.skiff.hold - weightOf(game.ship.hold) - 7;
    const events = run(game, S * 30);
    expect(ofType(events, "hold-full")).toHaveLength(1);
    expect(game.ship.hold.ore).toBe(2);
    expect(roomFor(game, "ore")).toBe(0);
    expect(weightOf(game.ship.hold)).toBeLessThanOrEqual(HULLS.skiff.hold);
    expect(game.work).toBeNull();
  });

  it("stops when the site is empty, which recovers over days", () => {
    const { game, site } = working("fibre");
    site.stock = 2;
    const events = run(game, S * 12);
    expect(ofType(events, "site-empty")).toHaveLength(1);
    expect(game.ship.hold.fibre).toBe(2);
    game.ship.anchored = true;
    run(game, DAY * 2);
    expect(site.stock).toBeGreaterThan(site.max * 0.2);
    run(game, DAY * 7);
    expect(site.stock).toBe(site.max);
  });

  it("every kind gives a real good", () => {
    for (const { good } of Object.values(SITE_KINDS)) expect(GOODS[good]).toBeDefined();
  });
});

describe("pushing your luck", () => {
  /** Work one site until it turns, keeping the hold clear. */
  const outstay = (seed: string) => {
    const { game, site } = working("timber", seed);
    site.stock = site.max = 1000;
    const events = [];
    for (let i = 0; i < S * 120 && game.work; i++) {
      game.ship.hold.timber = 0;
      events.push(...run(game, 1));
    }
    return { game, site, events };
  };

  it("goes quiet, noticed, uneasy, then a strange trade, in that order and never without warning", () => {
    for (let i = 0; i < 25; i++) {
      const { game, site, events } = outstay(`luck-${i}`);
      const told = events.filter((e) => e.type === "site-mood" || e.type === "trade");
      expect(told.map((e) => (e.type === "site-mood" ? e.mood : "trade"))).toEqual([1, 2, "trade"]);
      expect(game.trades).toHaveLength(1);
      expect(game.work).toBeNull();
      expect(site.shutUntil).toBeGreaterThan(game.tick);
    }
  });

  it("always leaves time to act on the last warning", () => {
    let soonest = Number.POSITIVE_INFINITY;
    const start = working("timber", "warn");
    // Just this site and its island, and nearly at the last warning: nothing else matters here.
    const { world, home } = start.game;
    world.islands = world.islands.filter((i) => i.id === start.site.island || i.id === home);
    noPowers(start.game);
    world.ports = [];
    world.sites = [Object.assign(start.site, { id: 0, stock: 1000, max: 1000, unease: 0.5 })];
    start.game.work = { site: 0, progress: 0 };
    for (let i = 0; i < 200; i++) {
      const game = structuredClone(start.game);
      game.rng.s = i * 7919;
      let warned = 0;
      while (game.work) {
        game.ship.hold.timber = 0;
        if (run(game, 1).some((e) => e.type === "site-mood" && e.mood === 2)) warned = game.tick;
      }
      expect(warned).toBeGreaterThan(0);
      soonest = Math.min(soonest, (game.tick - warned) / S);
    }
    // Two loads at least, with a full starting crew.
    expect(soonest).toBeGreaterThan(5.5);
  });

  it("turns up rare finds only after the site has noticed", () => {
    let finds = 0;
    for (let i = 0; i < 25; i++) {
      const { events } = outstay(`find-${i}`);
      const noticed = events.findIndex((e) => e.type === "site-mood");
      events.forEach((e, at) => {
        if (e.type !== "find") return;
        finds++;
        expect(at).toBeGreaterThan(noticed);
        expect(e.good).toBe("salvage");
      });
    }
    expect(finds).toBeGreaterThan(25);
  });

  it("can't be worked while shut, then opens again calm", () => {
    const { game, site } = outstay("shut");
    expect(run(game, 1, [{ type: "work", on: true }])).toContainEqual({
      type: "refused",
      why: "site-shut",
    });
    run(game, DAY * UNEASE.shut + S);
    expect(site.shutUntil).toBeNull();
    expect(moodOf(site)).toBe(0);
    run(game, 1, [{ type: "work", on: true }]);
    expect(game.work?.site).toBe(site.id);
  });

  it("keeps its best finds for loads that risk something", () => {
    const { game, site } = working("timber");
    const TRIES = 400;
    /** How often one load from here turns something up, and how often it brings trouble. */
    const load = (unease: number) => {
      let [finds, strikes] = [0, 0];
      for (let i = 0; i < TRIES; i++) {
        Object.assign(site, { stock: 1000, max: 1000, unease, shutUntil: null });
        Object.assign(game, { rng: { s: i * 7919 }, work: { site: site.id, progress: 0.999 } });
        Object.assign(game, { trades: [] });
        game.ship.hold = noGoods();
        const events = run(game, 1);
        finds += ofType(events, "find").length;
        strikes += ofType(events, "site-shut").length;
      }
      return { finds: finds / TRIES, strikes: strikes / TRIES };
    };
    const one = 1 / UNEASE.patience.inner;
    // The load that brings the last warning, and the safe one after it.
    for (const unease of [UNEASE.uneasy - 0.01, UNEASE.uneasy + one - 0.01]) {
      const safe = load(unease);
      expect(safe.strikes).toBe(0);
      expect(safe.finds).toBeCloseTo(UNEASE.finds[1], 1);
    }
    const risky = load(UNEASE.uneasy + one + 0.01);
    expect(risky.strikes).toBeCloseTo(UNEASE.strikes, 1);
    expect(risky.finds).toBeCloseTo(UNEASE.finds[2], 1);
  });

  it("puts up with exactly as much as it says, then always strikes", () => {
    for (const ring of ["inner", "middle", "rim"] as const) {
      const game = newGame("patience");
      const { regions } = game.world;
      const site = game.world.sites.find((s) => regions[s.region]?.ring === ring);
      if (!site) throw new Error(`no ${ring} site`);
      anchorAt(game, site);
      Object.assign(site, { stock: 1000, max: 1000 });
      let most = 0;
      for (let i = 0; i < 60; i++) {
        Object.assign(site, { unease: 0, shutUntil: null });
        Object.assign(game, { trades: [], rng: { s: i * 7919 } });
        run(game, 1, [{ type: "work", on: true }]);
        let loads = 0;
        while (game.work) {
          for (const good of GOOD_IDS) game.ship.hold[good] = 0;
          // Only finished loads count here, so skip the waiting between them.
          game.work.progress = 0.9999;
          run(game, 1);
          loads += game.ship.hold[SITE_KINDS[site.kind].good] > 0 ? 1 : 0;
        }
        most = Math.max(most, loads);
      }
      expect(most, ring).toBe(UNEASE.patience[ring]);
    }
  });

  it("still shuts, with nothing new aboard, when you have all the trouble you can hold", () => {
    const { game, site } = working("timber");
    game.trades = [
      { id: "gull", until: 1e9, to: null },
      { id: "log", until: 1e9, to: null },
      { id: "debt", until: null, to: null },
    ];
    Object.assign(site, { stock: 1000, max: 1000, unease: 0.9 });
    const events = run(game, S * 30);
    expect(ofType(events, "trade")).toEqual([]);
    expect(ofType(events, "site-shut")).toHaveLength(1);
    expect(game.trades).toHaveLength(3);
  });

  it("never finds more than there is room for", () => {
    const { game, site } = working("timber");
    Object.assign(site, { stock: 1000, max: 1000 });
    let full = 0;
    for (let i = 0; i < 60; i++) {
      Object.assign(site, { unease: 0.5, shutUntil: null });
      Object.assign(game, { trades: [], rng: { s: i * 7919 } });
      // Room for one more timber, and then for nothing.
      game.ship.hold = noGoods({ timber: HULLS.skiff.hold / GOODS.timber.weight - 1 });
      run(game, 1, [{ type: "work", on: true }]);
      while (game.work) run(game, 1);
      expect(weightOf(game.ship.hold)).toBeLessThanOrEqual(capacity(game));
      if (roomFor(game, "salvage") === 0) full++;
    }
    expect(full).toBeGreaterThan(50);
  });

  it("doesn't calm down while you wait beside it, working or not", () => {
    const { game, site } = working("timber");
    site.unease = 0.7;
    run(game, DAY, [{ type: "work", on: false }]);
    expect(site.unease).toBe(0.7);
  });

  it("offers the open one of two places in reach", () => {
    const { game, site } = working("timber");
    const other = game.world.sites.find((s) => s.island === null);
    if (!other) throw new Error("no site at sea");
    Object.assign(other, { x: game.ship.x + 150, y: game.ship.y });
    expect(siteInReach(game)).toBe(site);
    site.shutUntil = 1e9;
    expect(siteInReach(game)).toBe(other);
    other.shutUntil = 1e9;
    expect(siteInReach(game)).toBe(site);
  });

  it("calms down when left alone, but not at once", () => {
    const { game, site } = working("timber");
    site.unease = 0.9;
    game.ship.hold.provisions = 30;
    Object.assign(game.ship, { x: 0, y: 0 });
    run(game, DAY * 0.2, [{ type: "work", on: false }]);
    expect(moodOf(site)).toBe(2);
    run(game, DAY * 2);
    expect(site.unease).toBe(0);
  });
});

describe("the landing distance", () => {
  it("reaches a site from beside its stretch of coast", () => {
    expect(SITES.reach).toBeLessThanOrEqual(LANDING);
    const game = newGame("reach");
    for (const site of game.world.sites) {
      anchorAt(game, site);
      expect(siteInReach(game)).not.toBeNull();
    }
  });
});
