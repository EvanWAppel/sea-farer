import { describe, expect, it } from "vitest";
import { DISC } from "../../src/content/tuning";
import { between, discZoom, inView, toScreen, viewFor } from "../../src/render/camera";
import { borders, cutToDisc, inset, regionCells } from "../../src/render/cells";
import type { Vec } from "../../src/sim/geometry";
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

describe("opening the chart", () => {
  it("goes from the ship to the whole disc, keeping the ship on screen", () => {
    const ship = { x: 7000, y: -8000 };
    expect(viewFor(ship, 0.62, 0, 1280, 800)).toMatchObject({ ...ship, zoom: 0.62 });
    const open = viewFor(ship, 0.62, 1, 1280, 800);
    expect(open.x).toBeCloseTo(0);
    expect(open.y).toBeCloseTo(0);
    expect(open.zoom).toBeCloseTo(discZoom(1280, 800));
    for (let t = 0; t <= 1; t += 0.05)
      expect(inView(viewFor(ship, 0.62, t, 1280, 800), ship, 0)).toBe(true);
  });
});

describe("gliding from one view to another", () => {
  const from = { x: 9000, y: 1200, zoom: 0.09 };
  const to = { x: -400, y: 6000, zoom: 0.7, width: 1280, height: 800 };
  const anchor = { x: 2000, y: 3000 };

  it("begins at the one and ends at the other, exactly", () => {
    expect(between(from, to, anchor, 0)).toEqual({ ...to, ...from });
    expect(between(from, to, anchor, 1)).toEqual(to);
  });

  it("zooms evenly, and moves the anchor across the screen in a straight line", () => {
    const first = toScreen({ ...to, ...from }, anchor);
    const last = toScreen(to, anchor);
    for (let t = 0.1; t < 1; t += 0.1) {
      const cam = between(from, to, anchor, t);
      expect(cam.zoom).toBeCloseTo(from.zoom * (to.zoom / from.zoom) ** t);
      const at = toScreen(cam, anchor);
      expect(at.x).toBeCloseTo(first.x + (last.x - first.x) * t);
      expect(at.y).toBeCloseTo(first.y + (last.y - first.y) * t);
    }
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

  it("sets a shape in by the same distance on every side, whichever way round it goes", () => {
    const square = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
    ];
    for (const shape of [square, square.toReversed()]) {
      const within = inset(shape, 2);
      expect(within).toHaveLength(4);
      for (const at of [within.map((p) => p.x), within.map((p) => p.y)])
        expect([Math.min(...at), Math.max(...at)]).toEqual([2, 8]);
    }
    expect(inset(square, 6)).toEqual([]);
  });

  it("cuts regions to the disc, and leaves those inside it alone", () => {
    const { regions } = generateWorld("cells");
    const cells = regionCells(regions);
    const cutUp = cells.map(cutToDisc);
    const far = (cell: Vec[]) => Math.max(...cell.map((p) => Math.hypot(p.x, p.y)));
    expect(Math.max(...cells.map(far))).toBeGreaterThan(DISC.radius);
    for (const cell of cutUp) expect(far(cell)).toBeLessThanOrEqual(DISC.radius * 1.001);
    const within = cells.findIndex((cell) => far(cell) < DISC.radius * 0.99);
    expect(cutUp[within]).toEqual(cells[within]);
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
