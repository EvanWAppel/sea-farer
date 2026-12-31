import { describe, expect, it } from "vitest";
import { CONTINENT } from "../../src/content/tales";
import { DISC, LANDING, REGIONS } from "../../src/content/tuning";
import { dist } from "../../src/sim/geometry";
import { atCoast, coastRadius, generateWorld, regionAt } from "../../src/sim/world";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

describe("the disc", () => {
  it("is the same planet every time for one seed, and different for another", () => {
    expect(generateWorld("brim")).toEqual(generateWorld("brim"));
    expect(generateWorld("brim")).not.toEqual(generateWorld("brine"));
  });

  it("has 25 regions in rings around one hub", () => {
    const { regions } = generateWorld("rings");
    const count = (ring: string) => regions.filter((r) => r.ring === ring).length;
    expect(regions).toHaveLength(25);
    expect([count("hub"), count("inner"), count("deep"), count("rim")]).toEqual([1, 4, 8, 12]);
  });

  it.each(SEEDS)("is well formed: %s", (seed) => {
    const world = generateWorld(seed);
    const { islands, regions } = world;
    expect(islands.length).toBeGreaterThanOrEqual(137);
    expect(islands.length).toBeLessThanOrEqual(175);

    for (const region of regions) {
      const own = islands.filter((i) => i.region === region.id);
      if (region.ring === "hub") expect(own).toHaveLength(1);
      else {
        const [least, most] =
          region.ring === "deep" ? REGIONS.deep : [REGIONS.minIslands, REGIONS.maxIslands];
        expect(own.length).toBeGreaterThanOrEqual(least);
        expect(own.length).toBeLessThanOrEqual(most);
      }
    }
    for (const a of islands) {
      expect(regionAt(world, a).id).toBe(a.region);
      expect(dist(a, { x: 0, y: 0 }) + a.reach).toBeLessThan(DISC.radius - DISC.landLimit + 1);
      expect(Math.max(...a.coast)).toBeLessThanOrEqual(a.reach + 1e-9);
      expect(Math.min(...a.coast)).toBeGreaterThan(20);
      // One assertion on the tightest gap: an expect per pair is a million of them.
      let gap = Number.POSITIVE_INFINITY;
      for (const b of islands) if (a.id < b.id) gap = Math.min(gap, dist(a, b) - a.reach - b.reach);
      expect(gap).toBeGreaterThanOrEqual(REGIONS.minChannel - 1e-6);
    }
    expect(new Set(islands.map((i) => i.name)).size).toBe(islands.length);
    expect(new Set(regions.map((r) => r.name)).size).toBe(regions.length);

    const home = islands.find((i) => i.id === world.home);
    expect(home && regions[home.region]?.ring).toBe("rim");
  });

  it("coastRadius follows the coast smoothly all the way round", () => {
    const island = generateWorld("coast").islands[3];
    if (!island) throw new Error("no island");
    expect(coastRadius(island, 0)).toBeCloseTo(island.coast[0] as number);
    expect(coastRadius(island, Math.PI * 2)).toBeCloseTo(coastRadius(island, 0));
    expect(coastRadius(island, -0.3)).toBeCloseTo(coastRadius(island, Math.PI * 2 - 0.3));
    for (let a = 0; a < 6.3; a += 0.01)
      expect(Math.abs(coastRadius(island, a) - coastRadius(island, a + 0.01))).toBeLessThan(
        island.reach * 0.05,
      );
  });

  it("has a coast to land on where the coast is, and not as far out as it gets elsewhere", () => {
    const [like] = generateWorld("coast").islands;
    if (!like) throw new Error("no island");
    // Three times as far to the east as to the west.
    const coast = Array.from({ length: 40 }, (_, i) => (i < 10 || i > 30 ? 300 : 100));
    const island = { ...like, x: 0, y: 0, coast, reach: 300 };
    for (const [side, off] of [
      [1, 300],
      [-1, 100],
    ] as const) {
      expect(atCoast(island, { x: side * (off + LANDING - 1), y: 0 })).toBe(true);
      expect(atCoast(island, { x: side * (off + LANDING + 1), y: 0 })).toBe(false);
    }
  });

  it("is drawn again if there is no room for its continents, and given up in the end", () => {
    const usual = generateWorld("bands");
    /** How much bigger than any other island a continent has to be, by how often it has been asked. */
    const asking = (over: (asked: number) => number) => {
      let asked = 0;
      Object.defineProperty(CONTINENT, "over", { get: () => over(asked++), configurable: true });
    };
    const { over } = CONTINENT;
    try {
      asking((asked) => (asked === 0 ? 1000 : over));
      const other = generateWorld("bands");
      expect(other.islands).not.toEqual(usual.islands);
      expect(other.landmarks).toHaveLength(usual.landmarks.length);
      asking(() => 1000);
      expect(() => generateWorld("bands")).toThrow("no land fits on bands");
    } finally {
      Object.defineProperty(CONTINENT, "over", { value: over, configurable: true });
    }
    expect(generateWorld("bands")).toEqual(usual);
  });
});
