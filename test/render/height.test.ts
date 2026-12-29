import { describe, expect, it } from "vitest";
import { THEME_IDS } from "../../src/content/themes";
import { type Ground, groundOf, heightAt, shoreAt } from "../../src/render/height";
import { polar, TAU } from "../../src/sim/geometry";
import { generateWorld, type Island } from "../../src/sim/world";

const world = generateWorld("hills");
const grounds = world.islands.map((i) => groundOf(i, world.regions[i.region]?.theme ?? null));
const ANGLES = Array.from({ length: 48 }, (_, i) => (i / 48) * TAU + 0.01);

/** The height this share of the way from the middle to the coast. */
const at = (ground: Ground, angle: number, share: number) =>
  heightAt(ground, polar(angle, shoreAt(ground, angle) * share));

const island = (coast: number[], id = 7): Pick<Island, "id" | "coast" | "reach"> => ({
  id,
  coast,
  reach: Math.max(...coast),
});

/** The highest anywhere on it, more or less. */
const topOf = (ground: Ground) =>
  Math.max(...ANGLES.flatMap((a) => Array.from({ length: 20 }, (_, i) => at(ground, a, i / 20))));

describe("the height of the land", () => {
  it("is nothing at the coast and past it, and something everywhere inside", () => {
    for (const ground of grounds)
      for (const angle of ANGLES) {
        expect(at(ground, angle, 1)).toBeLessThan(0.01);
        expect(at(ground, angle, 1.001)).toBe(0);
        expect(at(ground, angle, 3)).toBe(0);
        for (const share of [0, 0.3, 0.6, 0.9, 0.99])
          expect(at(ground, angle, share)).toBeGreaterThan(0);
      }
  });

  it("starts at the coast as it is drawn, which is never far from the one that is saved", () => {
    for (const { island: land, shore } of grounds)
      land.coast.forEach((r, i) => {
        const drawn = shoreAt({ shore }, (i / land.coast.length) * TAU);
        expect(Math.abs(drawn - r) / r).toBeLessThan(0.1);
      });
  });

  it("is the same every time for the same island, wherever it lies, and leaves it alone", () => {
    const land = world.islands[20] as Island;
    const before = structuredClone(land);
    const moved = { ...structuredClone(land), x: 5, y: 5, seen: true, name: "Elsewhere" };
    expect(groundOf(moved, "rock")).toEqual({ ...groundOf(land, "rock"), island: moved });
    expect(land).toEqual(before);
  });

  it("is an island's own: another number or another coast makes other hills", () => {
    const coast = Array<number>(40).fill(200);
    const one = groundOf(island(coast), null);
    expect(groundOf(island(coast, 8), null).ridges).not.toEqual(one.ridges);
    expect(groundOf(island([...coast.slice(1), 201]), null).ridges).not.toEqual(one.ridges);
  });

  it("isn't a smaller copy of the coast: as far in all round, it is high here and low there", () => {
    for (const ground of grounds) {
      const round = ANGLES.map((a) => at(ground, a, 0.5));
      expect(Math.max(...round) / Math.min(...round)).toBeGreaterThan(1.3);
    }
  });

  it("goes by the theme: bare rock is the highest, and a reed marsh next to flat", () => {
    for (const land of world.islands.slice(0, 40)) {
      const tops = Object.fromEntries(THEME_IDS.map((t) => [t, topOf(groundOf(land, t))]));
      expect(Math.max(...Object.values(tops))).toBe(tops.rock);
      expect(Math.min(...Object.values(tops))).toBe(tops.marsh);
      expect(tops.marsh).toBeLessThan((tops.rock ?? 0) / 3);
    }
  });

  it("has more peaks and higher ones on bigger land", () => {
    const [small, big] = [100, 1500].map((r) => groundOf(island(Array(40).fill(r)), null));
    expect(big?.ridges.length).toBeGreaterThan((small?.ridges.length ?? 0) * 2);
    expect(topOf(big as Ground)).toBeGreaterThan(topOf(small as Ground) * 2);
  });

  it.each<[string, number[]]>([
    ["round", Array(40).fill(150)],
    ["a star", Array.from({ length: 40 }, (_, i) => (i % 2 ? 60 : 240))],
    ["one long spit", Array.from({ length: 40 }, (_, i) => (i === 11 ? 900 : 90))],
    ["very small", Array(40).fill(1)],
    ["of few corners", [100, 120, 90]],
    ["a continent", Array.from({ length: 64 }, (_, i) => 1500 + 600 * Math.sin(i))],
  ])("is a number everywhere on an odd coast: %s", (_, coast) => {
    for (const theme of [null, ...THEME_IDS]) {
      const ground = groundOf(island(coast), theme);
      for (const angle of ANGLES)
        for (const share of [0, 0.01, 0.4, 0.8, 0.999, 1, 1.5]) {
          const high = at(ground, angle, share);
          expect(Number.isFinite(high)).toBe(true);
          if (share < 0.99) expect(high).toBeGreaterThan(0);
          if (share > 1) expect(high).toBe(0);
        }
    }
  });
});
