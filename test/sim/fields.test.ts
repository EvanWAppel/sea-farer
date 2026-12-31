import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { DISC, WIND } from "../../src/content/tuning";
import { currentAt, windAt } from "../../src/sim/fields";
import { generateWorld } from "../../src/sim/world";

const { wind } = generateWorld("weather");

describe("wind", () => {
  it("keeps its strength inside the set limits everywhere, always", () => {
    for (let t = 0; t < 5000; t += 97)
      for (let x = -DISC.radius; x <= DISC.radius; x += 1700) {
        const w = windAt(wind, { x, y: x / 3 }, t);
        expect(w.strength).toBeGreaterThanOrEqual(WIND.min - 1e-9);
        expect(w.strength).toBeLessThanOrEqual(WIND.max + 1e-9);
      }
  });

  it("changes gradually in place and time, but does change", () => {
    const here = windAt(wind, { x: 0, y: 0 }, 0);
    expect(Math.abs(windAt(wind, { x: 100, y: 0 }, 0).to - here.to)).toBeLessThan(0.1);
    expect(Math.abs(windAt(wind, { x: 0, y: 0 }, 5).to - here.to)).toBeLessThan(0.1);
    const later = Array.from({ length: 20 }, (_, i) => windAt(wind, { x: 0, y: 0 }, i * 120).to);
    expect(Math.max(...later) - Math.min(...later)).toBeGreaterThan(5);
  });
});

describe("current", () => {
  const speedAt = (r: number) => {
    const c = currentAt({ slack: 1 }, { x: r, y: 0 });
    return Math.hypot(c.x, c.y);
  };

  it("runs down from the spring and strengthens toward the rim", () => {
    expect(currentAt({ slack: 1 }, { x: 5000, y: 0 }).x).toBeGreaterThan(0);
    expect(currentAt({ slack: 1 }, { x: 0, y: -5000 }).y).toBeGreaterThan(0);
    for (let r = 500; r < DISC.radius; r += 500)
      expect(speedAt(r)).toBeGreaterThan(speedAt(r - 400));
  });

  it("is gentle where there is land and beats a starter skiff at the edge", () => {
    expect(speedAt(DISC.radius * 0.5)).toBeLessThan(HULLS.skiff.speed * 0.1);
    expect(speedAt(DISC.radius - DISC.landLimit)).toBeLessThan(HULLS.skiff.speed * 0.55);
    expect(currentAt({ slack: 1 }, { x: DISC.radius, y: 0 }).x).toBeGreaterThan(HULLS.skiff.speed);
  });
});
