import { describe, expect, it } from "vitest";
import { int, next, pick, range, seedRng } from "../../src/sim/rng";

describe("rng", () => {
  it("replays the same numbers from the same seed", () => {
    const a = seedRng("brim");
    const b = seedRng("brim");
    expect(Array.from({ length: 50 }, () => next(a))).toEqual(
      Array.from({ length: 50 }, () => next(b)),
    );
  });

  it("never changes its numbers, because that would change every named planet", () => {
    const rng = seedRng("brim");
    expect(rng.s).toBe(1803316155);
    expect([next(rng), next(rng), next(rng)]).toEqual([
      0.9974677539430559, 0.2797581604681909, 0.7209415677934885,
    ]);
  });

  it("differs between seeds", () => {
    expect(next(seedRng("brim"))).not.toBe(next(seedRng("brine")));
  });

  it("resumes from a saved state", () => {
    const a = seedRng("brim");
    next(a);
    const saved = JSON.parse(JSON.stringify(a));
    expect(next(saved)).toBe(next(a));
  });

  it("stays in range and is roughly even", () => {
    const rng = seedRng("even");
    const buckets = new Array(10).fill(0);
    for (let i = 0; i < 20_000; i++) {
      const x = next(rng);
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      buckets[Math.floor(x * 10)]++;
    }
    for (const n of buckets) expect(Math.abs(n - 2000)).toBeLessThan(250);
  });

  it("int covers both ends, range and pick stay inside", () => {
    const rng = seedRng("ends");
    const seen = new Set(Array.from({ length: 300 }, () => int(rng, 1, 6)));
    expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
    for (let i = 0; i < 100; i++) expect(range(rng, -2, 3)).toBeLessThan(3);
    expect(["a", "b"]).toContain(pick(rng, ["a", "b"]));
    expect(() => pick(rng, [])).toThrow("empty");
  });
});
