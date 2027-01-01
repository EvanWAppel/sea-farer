import { describe, expect, it, vi } from "vitest";
import { GOOD_IDS, GOODS } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { SITE_KINDS } from "../../src/content/sites";
import { THEME_IDS, THEMES, type ThemeId } from "../../src/content/themes";
import type { Band } from "../../src/content/tuning";
import {
  DAY_SECONDS,
  DISC,
  ISLANDS,
  LANDING,
  SITES,
  START,
  TICKS_PER_SECOND,
  UNEASE,
} from "../../src/content/tuning";
import { capacity, cargoWeight, noGoods, roomFor } from "../../src/sim/cargo";
import { type Game, newGame } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { atHome } from "../../src/sim/port";
import { bandOrHub } from "../../src/sim/regions";
import {
  isRich,
  layFuel,
  makeSites,
  moodOf,
  type Site,
  siteInReach,
  sitesFor,
  work,
} from "../../src/sim/sites";
import {
  coastRadius,
  generateWorld,
  type Island,
  islandById,
  type Region,
  regionAt,
  type World,
} from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import {
  anchorAt,
  freshGame,
  gameAt,
  homeSite,
  noPowers,
  ofType,
  run,
  siteOf,
} from "../helpers/game";

// Other boats have tests of their own. Here they would only be slow company.
vi.mock("../../src/content/boats", async (original) => {
  const real = await original<typeof import("../../src/content/boats")>();
  const boats = { hub: 0, easy: 0, middling: 0, hard: 0 };
  return { ...real, TRAFFIC: { ...real.TRAFFIC, boats } };
});

const S = TICKS_PER_SECOND;
const DAY = DAY_SECONDS * S;
const SEEDS = Array.from({ length: 30 }, (_, i) => `site-${i}`);
/** Each planet once, however many tests look at it. None of them changes one. */
const planets = new Map<string, World>();
function planet(seed: string): World {
  const world = planets.get(seed) ?? generateWorld(seed);
  planets.set(seed, world);
  return world;
}

/** At anchor by a site of this kind and already at work. */
function working(kind: Site["kind"], seed = "test"): { game: Game; site: Site } {
  const game = seed === "test" ? freshGame(seed) : newGame(seed);
  const site = siteOf(game, kind);
  anchorAt(game, site);
  run(game, 1, [{ type: "work", on: true }]);
  return { game, site };
}

describe("where sites are", () => {
  it.each(SEEDS)("is sensible: %s", (seed) => {
    const world = planet(seed);
    const { sites, islands, regions } = world;
    // Keep the same density of sites as on the old disc (about 220 islands).
    expect(sites.length).toBeGreaterThan((islands.length * 360) / 220);
    sites.forEach((site, i) => {
      expect(site.id).toBe(i);
      expect(site.stock).toBe(site.max);
      expect(regions[site.region]?.ring).not.toBe("hub");
      if (site.island !== null) {
        const island = islandById(world, site.island);
        const angle = Math.atan2(site.y - island.y, site.x - island.x);
        expect(dist(site, island)).toBeCloseTo(coastRadius(island, angle));
        expect(island.region).toBe(site.region);
        expect(site.home).toBe(island.id === world.home);
      } else if (!site.home) {
        expect(regionAt(world, site).id).toBe(site.region);
        expect(Math.hypot(site.x, site.y)).toBeLessThan(DISC.radius - DISC.landLimit);
        const gap = Math.min(...islands.map((o) => dist(o, site) - o.reach));
        expect(gap).toBeGreaterThanOrEqual(SITES.offshore);
      }
    });
    for (const region of regions) {
      const atSea = sites.filter((s) => s.region === region.id && s.island === null && !s.home);
      if (region.ring === "hub") expect(atSea).toHaveLength(0);
      else expect(atSea.length).toBeLessThanOrEqual(SITES.atSea[1]);
    }
  });

  it.each(SEEDS)("gives every island one to four, by its size: %s", (seed) => {
    const world = planet(seed);
    const { sites, islands, regions } = world;
    const on = (island: Island) => sites.filter((s) => s.island === island.id);
    let short = 0;
    for (const island of islands) {
      const most = sitesFor(island);
      expect(most).toBeGreaterThanOrEqual(1);
      expect(most).toBeLessThanOrEqual(4);
      if (regions[island.region]?.ring === "hub") expect(on(island)).toHaveLength(0);
      else if (island.id !== world.home) {
        expect(on(island).length).toBeGreaterThanOrEqual(1);
        expect(on(island).length).toBeLessThanOrEqual(most);
        if (on(island).length < most) short++;
      }
    }
    // A crowded island gets fewer, and that is rare.
    expect(short).toBeLessThan(islands.length / 12);
    // The first island of a region is its big one, and nearly all of those have four.
    const mains = regions
      .filter((r) => r.ring !== "hub")
      .map((r) => islands.find((i) => i.region === r.id) as Island)
      .filter((i) => i.id !== world.home);
    expect(mains.filter((i) => on(i).length === 4).length).toBeGreaterThanOrEqual(mains.length - 3);
    const count = (n: number) => islands.filter((i) => on(i).length === n).length;
    expect(count(1)).toBeGreaterThan(count(2));
    expect(count(2)).toBeGreaterThan(20);
  });

  it("counts an island's sites by how far it reaches", () => {
    const [two, three, four] = SITES.sizes;
    expect(sitesFor({ reach: two - 1 })).toBe(1);
    expect(sitesFor({ reach: two })).toBe(2);
    expect(sitesFor({ reach: three })).toBe(3);
    expect(sitesFor({ reach: four })).toBe(4);
    expect(sitesFor({ reach: 5000 })).toBe(4);
    // Every region's big island is big enough for four.
    expect(four).toBeLessThanOrEqual(ISLANDS.mainSize[0] * 1.12);
  });

  /** The nearest two sites on a planet: any two of home's own, and any other two. */
  function tightest({ sites }: World): { atHome: number; away: number } {
    // One number for each, not an expect for every pair: there are eighty thousand pairs.
    const gaps = { atHome: Number.POSITIVE_INFINITY, away: Number.POSITIVE_INFINITY };
    for (const a of sites)
      for (const b of sites) {
        if (a.id >= b.id) continue;
        const which = a.home && b.home ? "atHome" : "away";
        gaps[which] = Math.min(gaps[which], dist(a, b));
      }
    return gaps;
  }

  it.each([...SEEDS, "scan-61", "scan-68"])("never puts a ship beside two at once: %s", (seed) => {
    const { atHome, away } = tightest(planet(seed));
    expect(SITES.apart).toBeGreaterThan(SITES.reach * 2);
    // Away from home no two are nearer than this, and neither is one of home's to anything else.
    expect(away).toBeGreaterThanOrEqual(SITES.apart);
    // Home always has all five, so on a small home they are only as far apart as they will go.
    // That is still too far for a ship to be beside two.
    expect(atHome).toBeGreaterThan(SITES.reach * 2);
  });

  it("can fit home's own closer than other sites on a small home", () => {
    for (const seed of ["scan-17", "scan-31"]) {
      const world = structuredClone(planet(seed));
      const home = islandById(world, world.home);
      home.reach = 230;
      home.coast.fill(home.reach);
      world.sites = makeSites(seed, world);
      expect(tightest(world).atHome).toBeLessThan(SITES.apart);
    }
  });

  it.each(SEEDS)("hold more the further out they are: %s", (seed) => {
    const { sites, regions } = planet(seed);
    for (const site of sites) {
      // Home's own hold less, and the ones beside a hazard several times as much (`riches.test.ts`).
      if (site.home || isRich(site)) continue;
      const ring = bandOrHub(seaOf(regions, site.region));
      if (!ring || ring === "hub") throw new Error(`site ${site.id} is in no outer region`);
      const [least, most] = SITES.stock[ring];
      expect(Number.isInteger(site.max)).toBe(true);
      expect(site.max, `${ring} ${site.kind}`).toBeGreaterThanOrEqual(least);
      expect(site.max, `${ring} ${site.kind}`).toBeLessThanOrEqual(most);
    }
  });

  it("hold anything in their ring's range, on land and at sea, and each ring's is higher", () => {
    const [inner, middle, rim] = [SITES.stock.easy, SITES.stock.middling, SITES.stock.hard];
    expect(middle[0]).toBeGreaterThan(inner[0]);
    expect(middle[1]).toBeGreaterThan(inner[1]);
    expect(rim[0]).toBeGreaterThan(middle[0]);
    expect(rim[1]).toBeGreaterThan(middle[1]);
    for (const ring of ["easy", "middling", "hard"] as const)
      for (const land of [true, false]) {
        const sizes = SEEDS.flatMap((seed) => {
          const { sites, regions } = planet(seed);
          return sites
            .filter((s) => !s.home && !isRich(s) && bandOrHub(seaOf(regions, s.region)) === ring)
            .filter((s) => (s.island !== null) === land)
            .map((s) => s.max);
        });
        // Both ends turn up, so it is the whole of that range and no other.
        const where = `${ring} ${land ? "land" : "sea"}`;
        expect([Math.min(...sizes), Math.max(...sizes)], where).toEqual(SITES.stock[ring]);
      }
  });

  it("prefers different kinds on one island", () => {
    let [islands, mixed] = [0, 0];
    for (const seed of SEEDS.slice(0, 16)) {
      const { sites } = planet(seed);
      const kinds = new Map<number, string[]>();
      for (const s of sites)
        if (s.island !== null && !s.home)
          kinds.set(s.island, [...(kinds.get(s.island) ?? []), s.kind]);
      for (const own of kinds.values()) {
        if (own.length < 2) continue;
        islands++;
        if (new Set(own).size === own.length) mixed++;
      }
    }
    expect(islands).toBeGreaterThan(500);
    expect(mixed / islands).toBeGreaterThan(0.65);
  });

  it("puts lit water mostly toward the rim", () => {
    const { sites, regions } = planet("glow");
    const rings = sites
      .filter((s) => s.kind === "glow")
      .map((s) => bandOrHub(seaOf(regions, s.region)));
    expect(rings).not.toContain("easy");
    expect(rings.filter((r) => r === "hard").length).toBeGreaterThan(rings.length / 2);
  });

  it("has more of whatever a region's theme makes common", () => {
    /** The share of sites that are of this kind, in regions with this theme and in the rest of that ring. */
    const shares = (theme: ThemeId, ring: Band, kind: Site["kind"], land: boolean) => {
      const themed = { some: 0, all: 0 };
      const others = { some: 0, all: 0 };
      for (const seed of SEEDS) {
        const { sites, regions } = planet(seed);
        for (const site of sites) {
          const region = regions[site.region];
          if (
            site.home ||
            !region ||
            region.difficulty === 0 ||
            bandOrHub(region) !== ring ||
            (site.island !== null) !== land
          )
            continue;
          const tally = region.theme === theme ? themed : others;
          tally.some += site.kind === kind ? 1 : 0;
          tally.all += 1;
        }
      }
      expect(themed.all, `${theme} ${ring}`).toBeGreaterThan(30);
      return { themed: themed.some / themed.all, others: others.some / others.all };
    };
    const cases: [ThemeId, Band, Site["kind"], boolean][] = [
      ["pinewood", "easy", "timber", true],
      ["gardens", "easy", "garden", true],
      ["marsh", "middling", "fibre", true],
      ["marsh", "middling", "fish", false],
      ["rock", "middling", "ore", true],
      ["shoals", "middling", "wreck", false],
      ["shoals", "hard", "wreck", false],
      ["ruins", "hard", "glow", true],
      ["ruins", "hard", "glow", false],
    ];
    for (const [theme, ring, kind, land] of cases) {
      expect(THEMES[theme].common).toHaveProperty(kind);
      const { themed, others } = shares(theme, ring, kind, land);
      expect(themed, `${theme} ${ring} ${kind}`).toBeGreaterThan(others * 1.3);
    }
    expect(shares("pinewood", "easy", "timber", true).themed).toBeGreaterThan(0.45);
  });
});

describe("fuel", () => {
  const land = (seed: string) => planet(seed).sites.filter((s) => s.island !== null && !s.home);

  it("is in some of the places on land, coal mostly in bare rock and oil toward the rim", () => {
    const share = (kind: Site["kind"], is: (region: Region) => boolean) => {
      const all = SEEDS.flatMap((seed) =>
        land(seed).filter((s) => is(planet(seed).regions[s.region] as Region)),
      );
      return all.filter((s) => s.kind === kind).length / all.length;
    };
    const rock = share("coal", (r) => r.theme === "rock");
    const elsewhere = share("coal", (r) => r.theme !== "rock");
    expect(rock).toBeGreaterThan(elsewhere * 3);
    expect(elsewhere).toBeGreaterThan(0.01);
    // There is still more ore than coal in it, even there.
    expect(rock).toBeLessThan(share("ore", (r) => r.theme === "rock"));
    const [inner, middle, rim] = (["easy", "middling", "hard"] as const).map((ring) =>
      share("oil", (r) => bandOrHub(r) === ring),
    ) as [number, number, number];
    expect(inner).toBe(0);
    expect(middle).toBeGreaterThan(0);
    expect(rim).toBeGreaterThan(middle * 2);
  });

  it("is on every planet, and never at home or in the water", () => {
    for (const seed of SEEDS) {
      const { sites } = planet(seed);
      for (const kind of ["coal", "oil"] as const) {
        const those = sites.filter((s) => s.kind === kind);
        expect(those.length, `${seed} ${kind}`).toBeGreaterThan(0);
        expect(those.some((s) => s.home || s.island === null)).toBe(false);
      }
    }
  });

  it("changes what is in a place, and nothing about where it is or how much there is", () => {
    for (const seed of SEEDS.slice(0, 5)) {
      const { regions, islands, home } = planet(seed);
      const were = makeSites(seed, { regions, islands, home });
      const sites = structuredClone(were);
      layFuel(seed, { regions, sites });
      expect(sites).toHaveLength(were.length);
      for (const [i, site] of sites.entries()) {
        const was = were[i] as Site;
        if (site.island === null) continue;
        expect(site).toEqual({ ...was, kind: site.kind });
        if (site.kind === "coal") expect(was.kind).toBe("ore");
        else if (site.kind !== "oil") expect(site.kind).toBe(was.kind);
      }
    }
  });
});

describe("home's own sites", () => {
  it.each(SEEDS)("are the basics on its coast and a shoal just off it: %s", (seed) => {
    const world = planet(seed);
    const home = islandById(world, world.home);
    const own = world.sites.filter((s) => s.home);
    expect(own.map((s) => s.kind)).toEqual([...SITES.homeLand, SITES.homeSea]);
    // Home's sites come after all the others.
    expect(own.map((s) => s.id)).toEqual([4, 3, 2, 1, 0].map((n) => world.sites.length - 1 - n));
    for (const site of own) {
      expect(site).toMatchObject({ region: home.region, known: true, unease: 0, shutUntil: null });
      expect(site.max).toBeGreaterThanOrEqual(SITES.homeStock[0]);
      expect(site.max).toBeLessThanOrEqual(SITES.homeStock[1]);
      expect(site.island).toBe(site.kind === SITES.homeSea ? null : home.id);
    }
    expect(world.sites.filter((s) => s.island === home.id)).toHaveLength(SITES.homeLand.length);
    expect(world.sites.filter((s) => s.known)).toEqual(own);
    const shoal = own.at(-1) as Site;
    const angle = Math.atan2(shoal.y - home.y, shoal.x - home.x);
    expect(dist(shoal, home) - coastRadius(home, angle)).toBeCloseTo(SITES.homeOff);
    for (const other of world.islands)
      if (other.id !== home.id)
        expect(dist(other, shoal) - other.reach).toBeGreaterThanOrEqual(SITES.offshore);
  });

  // Two planets where another island is near enough that the shoal can't lie off every side of home.
  it.each(["scan-41", "scan-65"])(
    "keep the shoal clear of the next island, which is in the way: %s",
    (seed) => {
      const world = structuredClone(planet(seed));
      const home = islandById(world, world.home);
      const other = world.islands.find((i) => i.region === home.region && i !== home);
      if (!other) throw Error("no neighbour");
      Object.assign(other, {
        x: home.x + coastRadius(home, 0) + SITES.homeOff + other.reach,
        y: home.y,
      });
      world.sites = makeSites(seed, world);
      const others = world.islands.filter((i) => i.id !== home.id);
      const clear = (at: Vec) => Math.min(...others.map((o) => dist(o, at) - o.reach));
      const sides = Array.from({ length: 360 }, (_, i) => {
        const off = polar((i / 360) * TAU, coastRadius(home, (i / 360) * TAU) + SITES.homeOff);
        return clear({ x: home.x + off.x, y: home.y + off.y });
      });
      expect(Math.min(...sides)).toBeLessThan(SITES.offshore);
      const shoal = world.sites.find((s) => s.home && s.island === null);
      if (!shoal) throw new Error("no shoal");
      expect(clear(shoal)).toBeGreaterThanOrEqual(SITES.offshore);
    },
  );

  it("hold less than any site out in the world", () => {
    const least = Math.min(...Object.values(SITES.stock).map(([min]) => min));
    expect(SITES.homeStock[1]).toBeLessThan(least);
  });

  it("are there whatever home's region is like, and those come in every sort", () => {
    const themes = new Set<string | null>();
    for (const theme of THEME_IDS) {
      const world = structuredClone(planet("themes"));
      const region = seaOf(world.regions, islandById(world, world.home).region);
      region.theme = theme;
      const own = makeSites(theme, world).filter((s) => s.home);
      expect(own.map((s) => s.kind)).toEqual([...SITES.homeLand, SITES.homeSea]);
      themes.add(region.theme);
    }
    expect(themes.size).toBeGreaterThan(3);
  });

  it("give what any site of the kind gives, and are worked the same way", () => {
    for (const kind of SITES.homeLand) {
      const game = freshGame("test");
      const site = homeSite(game, kind);
      anchorAt(game, site);
      expect(atHome(game)).toBe(true);
      expect(siteInReach(game)).toBe(site);
      game.ship.anchored = false;
      run(game, 1, [{ type: "anchor", down: true }]);
      expect(game.work?.site).toBe(site.id);
      const { good } = SITE_KINDS[kind];
      const had = game.ship.hold[good];
      run(game, S * 16);
      expect(game.ship.hold[good] - had).toBeGreaterThanOrEqual(4);
    }
    const game = freshGame("test");
    const shoal = homeSite(game, SITES.homeSea);
    anchorAt(game, shoal);
    run(game, S * 16, [{ type: "work", on: true }]);
    expect(game.ship.hold.provisions).toBeGreaterThan(START.provisions);
  });

  it("are no less safe out on the shoal than ashore, however long you stay", () => {
    for (let i = 0; i < 4; i++) {
      const game = newGame(`shoal-${i}`);
      const site = homeSite(game, SITES.homeSea);
      expect(site).toMatchObject({ island: null, home: true });
      anchorAt(game, site);
      expect(siteInReach(game)).toBe(site);
      site.stock = site.max = 1000;
      const { good } = SITE_KINDS[site.kind];
      const events = run(game, 1, [{ type: "work", on: true }]);
      let loads = 0;
      for (let t = 0; t < S * 150; t++) {
        game.ship.hold[good] = 0;
        events.push(...run(game, 1));
        loads += game.ship.hold[good];
      }
      // Far more than a shoal anywhere else would stand for, and that one would have shut by now.
      expect(loads).toBeGreaterThan(UNEASE.patience.easy * 2);
      expect([game.ship.hold.salvage, game.ship.hold.glow]).toEqual([0, 0]);
      expect(game.work?.site).toBe(site.id);
      expect(site).toMatchObject({ unease: 0, shutUntil: null });
      expect(moodOf(site)).toBe(0);
      expect(game.trades).toEqual([]);
      const odd = ["site-mood", "find", "found-gadget", "trade", "site-shut"];
      expect(events.filter((e) => odd.includes(e.type))).toEqual([]);
    }
  });

  it("never notice, turn anything up or offer a strange trade, however long you stay", () => {
    for (let i = 0; i < 12; i++) {
      const game = newGame(`safe-${i}`);
      const site = homeSite(game, SITES.homeLand[i % SITES.homeLand.length] as Site["kind"]);
      anchorAt(game, site);
      site.stock = site.max = 1000;
      const { good } = SITE_KINDS[site.kind];
      const events = run(game, 1, [{ type: "work", on: true }]);
      let loads = 0;
      for (let t = 0; t < S * 150; t++) {
        game.ship.hold[good] = 0;
        events.push(...run(game, 1));
        loads += game.ship.hold[good];
      }
      // Far more than any other site would stand for.
      expect(loads).toBeGreaterThan(UNEASE.patience.easy * 2);
      expect([game.ship.hold.salvage, game.ship.hold.glow]).toEqual([0, 0]);
      expect(game.work?.site).toBe(site.id);
      expect(site).toMatchObject({ unease: 0, shutUntil: null });
      expect(moodOf(site)).toBe(0);
      expect(game.trades).toEqual([]);
      const odd = ["site-mood", "find", "found-gadget", "trade", "site-shut"];
      expect(events.filter((e) => odd.includes(e.type))).toEqual([]);
    }
  });

  it("leave the game's dice alone, so a morning at home changes nothing later", () => {
    const game = newGame("dice");
    const site = homeSite(game, "timber");
    game.boats = [];
    anchorAt(game, site);
    game.work = { site: site.id, progress: 0.9999 };
    const before = game.rng.s;
    const had = site.stock;
    // One load. Anywhere else, that rolls for a find.
    expect(work(game, 1)).toEqual([]);
    expect(site.stock).toBe(had - 1);
    expect(game.rng.s).toBe(before);
    const away = siteOf(game, "timber");
    Object.assign(away, { unease: 0.5 });
    game.work = { site: away.id, progress: 0.9999 };
    work(game, 1);
    expect(game.rng.s).not.toBe(before);
  });

  it("run down and recover like any other", () => {
    const game = freshGame("test");
    const site = homeSite(game, "ore");
    anchorAt(game, site);
    site.stock = 2;
    const events = run(game, S * 12, [{ type: "work", on: true }]);
    expect(ofType(events, "site-empty")).toHaveLength(1);
    expect(game.ship.hold.ore).toBe(2);
    run(game, DAY * (SITES.recovers + 1), [{ type: "work", on: false }]);
    expect(site.stock).toBe(site.max);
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
    const game = freshGame("test");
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
    game.ship.hold.planks = HULLS.skiff.hold - cargoWeight(game.ship) - 7;
    const events = run(game, S * 30);
    expect(ofType(events, "hold-full")).toHaveLength(1);
    expect(game.ship.hold.ore).toBe(2);
    expect(roomFor(game, "ore")).toBe(0);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(HULLS.skiff.hold);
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
    world.sites = [Object.assign(start.site, { id: 0, stock: 1000, max: 50, unease: 0.5 })];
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
        Object.assign(site, { stock: 1000, max: 50, unease, shutUntil: null });
        Object.assign(game, { rng: { s: i * 7919 }, work: { site: site.id, progress: 0.999 } });
        Object.assign(game, { trades: [] });
        game.ship.hold = noGoods();
        const events = run(game, 1);
        finds += ofType(events, "find").length;
        strikes += ofType(events, "site-shut").length;
      }
      return { finds: finds / TRIES, strikes: strikes / TRIES };
    };
    const one = 1 / UNEASE.patience.easy;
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
    for (const ring of ["easy", "middling", "hard"] as const) {
      const game = newGame("patience");
      const { regions } = game.world;
      const site = game.world.sites.find((s) => bandOrHub(seaOf(regions, s.region)) === ring);
      if (!site) throw new Error(`no ${ring} site`);
      anchorAt(game, site);
      Object.assign(site, { stock: 1000, max: 50 });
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
    Object.assign(site, { stock: 1000, max: 50, unease: 0.9 });
    const events = run(game, S * 30);
    expect(ofType(events, "trade")).toEqual([]);
    expect(ofType(events, "site-shut")).toHaveLength(1);
    expect(game.trades).toHaveLength(3);
  });

  it("never finds more than there is room for", () => {
    const { game, site } = working("timber");
    Object.assign(site, { stock: 1000, max: 50 });
    let full = 0;
    for (let i = 0; i < 60; i++) {
      Object.assign(site, { unease: 0.5, shutUntil: null });
      Object.assign(game, { trades: [], rng: { s: i * 7919 } });
      // Room for one more timber, and then for nothing.
      game.ship.hold = noGoods({ timber: HULLS.skiff.hold / GOODS.timber.weight - 1 });
      run(game, 1, [{ type: "work", on: true }]);
      while (game.work) run(game, 1);
      expect(cargoWeight(game.ship)).toBeLessThanOrEqual(capacity(game));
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
