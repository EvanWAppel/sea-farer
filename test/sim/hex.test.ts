import { describe, expect, it } from "vitest";
import {
  ahead,
  between,
  FACINGS,
  facingOf,
  facingTo,
  type Hex,
  hexDistance,
  hexesWithin,
  hexPoint,
  isAbeam,
  isAhead,
  linesBetween,
  sameHex,
  turned,
} from "../../src/sim/hex";

const MIDDLE: Hex = { q: 0, r: 0 };
const nearby = hexesWithin(5).filter((h) => !sameHex(h, MIDDLE));

/** Degrees from facing east to a hex, clockwise, worked out the slow way. */
const degrees = (to: Hex) => {
  const { x, y } = hexPoint(to);
  return (Math.atan2(y, x) * 180) / Math.PI;
};

describe("hexes", () => {
  it("fit together: six neighbours, each one away, at the angle of their facing", () => {
    for (const f of FACINGS) {
      const next = ahead(MIDDLE, f);
      expect(hexDistance(MIDDLE, next)).toBe(1);
      expect(facingTo(MIDDLE, next)).toBe(f);
      expect((((degrees(next) - f * 60) % 360) + 360) % 360).toBeCloseTo(0);
      expect(ahead(next, turned(f, 3))).toEqual(MIDDLE);
    }
  });

  it("count 127 within six", () => {
    expect(hexesWithin(6)).toHaveLength(127);
    expect(hexesWithin(6).every((h) => hexDistance(h, MIDDLE) <= 6)).toBe(true);
  });

  it("know which way another lies", () => {
    for (const to of nearby) {
      const off = Math.abs(degrees(to) - facingTo(MIDDLE, to) * 60);
      expect(Math.min(off, 360 - off)).toBeLessThan(30.001);
    }
  });

  it("measure turns the short way", () => {
    expect(between(0, 5)).toBe(1);
    expect(between(1, 4)).toBe(3);
    expect(turned(0, -1)).toBe(5);
    expect(facingOf(-Math.PI / 3)).toBe(5);
  });
});

describe("the side of a ship", () => {
  it("is everything 30° or more from the bow and the stern", () => {
    for (const to of nearby)
      for (const f of FACINGS) {
        const off = Math.abs((((degrees(to) - f * 60) % 180) + 180) % 180);
        expect(isAbeam(MIDDLE, f, to)).toBe(off > 29.999 && off < 150.001);
        const fromBow = (degrees(to) - f * 60 + 720) % 360;
        expect(isAhead(MIDDLE, f, to)).toBe(fromBow < 29.999 || fromBow > 330.001);
      }
  });

  it("is the same seen from either end", () => {
    for (const to of nearby) expect(isAbeam(MIDDLE, 1, to)).toBe(isAbeam(to, 1, MIDDLE));
  });
});

describe("a straight line between hexes", () => {
  it("is one unbroken row", () => {
    for (const to of nearby)
      for (const line of linesBetween(MIDDLE, to)) {
        const all = [MIDDLE, ...line, to];
        for (let i = 1; i < all.length; i++)
          expect(hexDistance(all[i - 1] as Hex, all[i] as Hex)).toBe(1);
      }
  });

  it("goes both ways round an edge, and only then", () => {
    const [a, b] = linesBetween(MIDDLE, { q: 1, r: 1 });
    expect([a, b]).toContainEqual([{ q: 1, r: 0 }]);
    expect([a, b]).toContainEqual([{ q: 0, r: 1 }]);
    const [c, d] = linesBetween(MIDDLE, { q: 3, r: 0 });
    expect(c).toEqual(d);
  });

  it("is the same from the other end", () => {
    const key = (lines: Hex[][]) =>
      lines
        .map((l) =>
          l
            .map((h) => `${h.q},${h.r}`)
            .sort()
            .join(" "),
        )
        .sort();
    for (const to of nearby)
      expect(key(linesBetween(MIDDLE, to))).toEqual(key(linesBetween(to, MIDDLE)));
  });
});
