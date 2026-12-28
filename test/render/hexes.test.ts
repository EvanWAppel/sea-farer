import { describe, expect, it } from "vitest";
import {
  arcs,
  arrowPath,
  coastPath,
  namesOver,
  outlineOf,
  ringOf,
  shotLines,
  wordSpot,
} from "../../src/render/hexes";
import { ahead, FACINGS, type Facing, hexesWithin, hexPoint } from "../../src/sim/hex";

const at = { q: 0, r: 0 };

describe("names on the map", () => {
  it("puts every other name in a crowded row over its ship", () => {
    const row = [0, 2, 4].map((q) => ({ q, r: 1 }));
    expect([...namesOver(row, -1)]).toEqual([1]);
    // The one with the mark over it keeps its name under it.
    expect([...namesOver(row, 1)]).toEqual([0, 2]);
  });

  it("leaves ships be that are far enough apart, or gone", () => {
    expect(namesOver([at, { q: 4, r: 0 }, { q: 1, r: 1 }], -1).size).toBe(0);
    expect(namesOver([at, null], -1).size).toBe(0);
  });
});

describe("drawing hexes", () => {
  it("draws one line around a group, not around each hex", () => {
    expect(outlineOf([at]).map((l) => l.length)).toEqual([6]);
    expect(outlineOf([at, ahead(at, 0)]).map((l) => l.length)).toEqual([10]);
    expect(outlineOf([at, { q: 4, r: 0 }]).map((l) => l.length)).toEqual([6, 6]);
    // A ring has an inside and an outside.
    const ring = FACINGS.map((f) => ahead(at, f));
    expect(
      outlineOf(ring)
        .map((l) => l.length)
        .sort((a, b) => a - b),
    ).toEqual([6, 18]);
    expect(coastPath(ring).match(/Z/g)).toHaveLength(2);
  });

  it("keeps the arcs to the hexes in range, with the sides and the ends apart", () => {
    // Points of each wedge, as [x, y].
    const wedges = (path: string) =>
      path
        .split("Z")
        .filter(Boolean)
        .map((w) =>
          [...w.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]),
        );
    const inside = (path: string, { x, y }: { x: number; y: number }) =>
      wedges(path).some((w) => {
        let odd = false;
        for (let i = 0, j = w.length - 1; i < w.length; j = i++) {
          const [[ax, ay], [bx, by]] = [w[i] as [number, number], w[j] as [number, number]];
          if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
        }
        return odd;
      });
    const { sides, ends, bow } = arcs(2);
    const near = hexesWithin(2).filter((h) => h.q !== 0 || h.r !== 0);
    // Nudged, because some middles lie exactly on the line between side and end.
    const nudge = (f: { q: number; r: number }) => {
      const p = hexPoint(f);
      return { x: p.x + 0.003, y: p.y + 0.007 };
    };
    for (const h of near) expect(inside(sides, nudge(h)) || inside(ends, nudge(h))).toBe(true);
    for (const h of hexesWithin(4)) {
      const far = !hexesWithin(2).some((n) => n.q === h.q && n.r === h.r);
      if (far) expect(inside(sides, nudge(h)) || inside(ends, nudge(h))).toBe(false);
    }
    const toward = (f: Facing) => nudge(ahead(at, f));
    expect([0, 1, 2, 3, 4, 5].map((f) => inside(sides, toward(f as Facing)))).toEqual([
      false,
      true,
      true,
      false,
      true,
      true,
    ]);
    // The bow is one of the ends, and only that one.
    expect(FACINGS.map((f) => inside(bow, toward(f)))).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });

  it("finds room on the map for a word at the far end of an arc, or none", () => {
    const spot = (q: number, r: number, facing: Facing, far: number) =>
      wordSpot({ q, r }, facing * 60, far, 8);
    expect(spot(0, 0, 0, 6)).toMatchObject({ x: 6, y: 0 });
    // Closer in where the map ends first.
    const near = spot(4, 0, 0, 6);
    expect(near?.x).toBeGreaterThan(5);
    expect(near?.x).toBeLessThanOrEqual(8);
    expect(spot(8, 0, 0, 6)).toBeNull();
  });

  it("draws as many shots reaching the target as hit it, and the rest past it", () => {
    const [gun, over] = [
      { x: 1, y: 2 },
      { x: 4, y: 6 },
    ];
    const lines = shotLines(gun, over, 5, 2);
    expect(lines.map((l) => l.hit)).toEqual([true, true, false, false, false]);
    for (const { from, to, hit } of lines) {
      const far = Math.hypot(to.x - from.x, to.y - from.y);
      if (hit) expect(far).toBeCloseTo(5);
      else expect(far).toBeGreaterThan(5.8);
      expect(Math.hypot(from.x - gun.x, from.y - gun.y)).toBeLessThan(0.3);
    }
  });
});

describe("the machine", () => {
  it("draws a ring in as many pieces as asked, with gaps between them", () => {
    const pieces = ringOf(1, 4, 0.5);
    expect(pieces).toHaveLength(4);
    const ends = pieces.map((d) => d.match(/-?\d+\.\d{3}/g)?.map(Number) ?? []);
    for (const [x = 0, y = 0, x2 = 0, y2 = 0] of ends) {
      expect(Math.hypot(x, y)).toBeCloseTo(1, 2);
      expect(Math.hypot(x2 - x, y2 - y)).toBeCloseTo(2 * Math.sin(Math.PI / 8), 2);
    }
    // Clockwise from the top, so that the first piece done is where anybody would look for it.
    const [x = 0, y = 0] = ends[0] ?? [];
    expect(x).toBeGreaterThan(0);
    expect(y).toBeLessThan(0);
  });

  it("points an arrow at the hex somebody is moved to", () => {
    for (const facing of FACINGS) {
      const to = ahead(at, facing);
      const { x, y } = hexPoint(to);
      expect(arrowPath(at, to)).toContain(`L${x.toFixed(3)} ${y.toFixed(3)}`);
    }
  });
});
