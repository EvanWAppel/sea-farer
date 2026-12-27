import { describe, expect, it } from "vitest";
import { GOODS } from "../../src/content/goods";
import { SITE_KINDS } from "../../src/content/sites";
import {
  DAY_SECONDS,
  DISC,
  LANDING,
  SITES,
  SKIFF,
  TICKS_PER_SECOND,
  UNEASE,
} from "../../src/content/tuning";
import { roomFor, weightOf } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { moodOf, type Site, siteInReach } from "../../src/sim/sites";
import { coastRadius, generateWorld, islandById, regionAt } from "../../src/sim/world";
import { anchorAt, gameAt, ofType, run, siteOf } from "../helpers/game";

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
    game.ship.hold.planks = SKIFF.hold - weightOf(game.ship.hold) - 7;
    const events = run(game, S * 30);
    expect(ofType(events, "hold-full")).toHaveLength(1);
    expect(game.ship.hold.ore).toBe(2);
    expect(roomFor(game, "ore")).toBe(0);
    expect(weightOf(game.ship.hold)).toBeLessThanOrEqual(SKIFF.hold);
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

  it("calms down when left alone, but not at once", () => {
    const { game, site } = working("timber");
    site.unease = 0.9;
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
