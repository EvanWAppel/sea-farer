import { describe, expect, it } from "vitest";
import { HULL_IDS } from "../../src/content/hulls";
import { HULL_ART } from "../../src/render/hulls";
import { hexSize } from "../../src/render/rigging";

/** Every point a hull is drawn through, as [x, y], in hexes. */
const pointsOf = (kind: (typeof HULL_IDS)[number]) =>
  [...HULL_ART[kind].path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => {
    const size = hexSize(kind);
    return [Number(m[1]) * size, Number(m[2]) * size] as const;
  });
const longOf = (kind: (typeof HULL_IDS)[number]) => {
  const xs = pointsOf(kind).map(([x]) => x);
  return Math.max(...xs) - Math.min(...xs);
};

describe("ships on the battle map", () => {
  it.each(HULL_IDS)("keeps a %s to the hex it is in", (kind) => {
    for (const [x, y] of pointsOf(kind)) {
      expect(Math.abs(x)).toBeLessThan(0.54);
      expect(Math.abs(y)).toBeLessThan(0.5);
    }
  });

  it("draws every hull longer than the last", () => {
    const lengths = HULL_IDS.map(longOf);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(new Set(lengths.map((l) => l.toFixed(2))).size).toBe(HULL_IDS.length);
    expect(lengths[0]).toBeGreaterThan(0.7);
  });
});
