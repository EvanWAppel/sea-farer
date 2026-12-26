import { describe, expect, it } from "vitest";
import { DISC } from "../../src/content/tuning";
import { discZoom, inView, toScreen } from "../../src/render/camera";
import { borders, regionCells } from "../../src/render/cells";
import { generateWorld, regionAt } from "../../src/sim/world";

const cam = { x: 100, y: 200, zoom: 0.5, width: 800, height: 600 };

describe("camera", () => {
  it("puts its own position in the middle of the screen and scales around it", () => {
    expect(toScreen(cam, { x: 100, y: 200 })).toEqual({ x: 400, y: 300 });
    expect(toScreen(cam, { x: 300, y: 100 })).toEqual({ x: 500, y: 250 });
  });

  it("knows what is in view, including things partly in view", () => {
    expect(inView(cam, { x: 100, y: 200 }, 0)).toBe(true);
    expect(inView(cam, { x: 1000, y: 200 }, 0)).toBe(false);
    expect(inView(cam, { x: 1000, y: 200 }, 150)).toBe(true);
  });

  it("fits the whole disc", () => {
    expect(discZoom(800, 600) * DISC.radius * 2).toBeLessThan(600);
  });
});

describe("region cells", () => {
  it("lists each shared border once", () => {
    const cells = regionCells([
      { x: -100, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(cells.map((c) => c.length)).toEqual([4, 4]);
    expect(borders(cells)).toHaveLength(7);
  });

  it("draws borders where the rules say regions change", () => {
    const { regions } = generateWorld("cells");
    const cells = regionCells(regions);
    expect(cells).toHaveLength(regions.length);
    cells.forEach((cell, id) => {
      expect(cell.length).toBeGreaterThanOrEqual(3);
      const region = regions[id];
      if (!region) throw new Error("no region");
      for (const corner of cell) {
        const justInside = {
          x: corner.x + (region.x - corner.x) * 0.02,
          y: corner.y + (region.y - corner.y) * 0.02,
        };
        expect(regionAt({ regions }, justInside).id).toBe(id);
      }
    });
  });
});
