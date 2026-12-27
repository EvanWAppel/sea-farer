import { describe, expect, it } from "vitest";
import { DISC, REGIONS } from "../../src/content/tuning";
import { dist } from "../../src/sim/geometry";
import { coastRadius, generateWorld, regionAt } from "../../src/sim/world";

const SEEDS = Array.from({ length: 60 }, (_, i) => `seed-${i}`);

describe("the disc", () => {
  it("is the same planet every time for one seed, and different for another", () => {
    expect(generateWorld("brim")).toEqual(generateWorld("brim"));
    expect(generateWorld("brim")).not.toEqual(generateWorld("brine"));
  });

  it("has 24 regions in rings around one hub", () => {
    const { regions } = generateWorld("rings");
    const count = (ring: string) => regions.filter((r) => r.ring === ring).length;
    expect(regions).toHaveLength(24);
    expect([count("hub"), count("inner"), count("middle"), count("rim")]).toEqual([1, 5, 8, 10]);
  });

  it.each(SEEDS)("is well formed: %s", (seed) => {
    const world = generateWorld(seed);
    const { islands, regions } = world;
    expect(islands.length).toBeGreaterThanOrEqual(185);
    expect(islands.length).toBeLessThanOrEqual(254);

    for (const region of regions) {
      const own = islands.filter((i) => i.region === region.id);
      if (region.ring === "hub") expect(own).toHaveLength(1);
      else expect(own.length).toBeGreaterThanOrEqual(REGIONS.minIslands);
    }
    for (const a of islands) {
      expect(regionAt(world, a).id).toBe(a.region);
      expect(dist(a, { x: 0, y: 0 }) + a.reach).toBeLessThan(DISC.radius * DISC.landLimit + 1);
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
    expect(home && regions[home.region]?.ring).toBe("inner");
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
});
