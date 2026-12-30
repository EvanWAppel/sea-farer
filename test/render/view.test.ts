import { describe, expect, it } from "vitest";
import { DRAWING } from "../../src/content/drawing";
import { DISC } from "../../src/content/tuning";
import { VIEW } from "../../src/content/view";
import { discZoom, inView, toScreen } from "../../src/render/camera";
import {
  aim,
  cameraOf,
  dragBy,
  isClose,
  isWhole,
  namesRegions,
  openWhole,
  pass,
  reach,
  toggleWhole,
  toShip,
  zoomBy,
  zoomOf,
} from "../../src/render/view";
import { MIDDLE, SCREEN, toWorld, viewAt, viewOn } from "../helpers/view";

const ship = { x: 7000, y: -8000 };
const WHOLE = discZoom(SCREEN.width, SCREEN.height);
const { free, max, start } = VIEW.zoom;
const far = (at: { x: number; y: number }) => Math.hypot(at.x, at.y);
/** Let whatever glide is under way finish. */
const settle = (view: Parameters<typeof pass>[0]) => pass(view, VIEW.glide * 2);

describe("one zoom", () => {
  it("starts on the ship, at the helm's zoom", () => {
    const view = viewOn();
    expect(cameraOf(view, ship)).toEqual({ ...ship, zoom: start, ...SCREEN });
    expect(isClose(view)).toBe(true);
    expect(isWhole(view)).toBe(false);
  });

  it("runs without a break from the whole disc to the deck, and no further either way", () => {
    const view = viewOn();
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      zoomBy(view, ship, 1 / VIEW.step);
      seen.push(zoomOf(view));
    }
    expect(zoomOf(view)).toBe(WHOLE);
    expect(isWhole(view)).toBe(true);
    // Every step on the way is a step, and none of them a jump.
    const steps = seen.slice(0, seen.indexOf(WHOLE));
    expect(steps.length).toBeGreaterThan(10);
    steps.forEach((z, i) => {
      expect(z / (steps[i - 1] ?? start)).toBeCloseTo(1 / VIEW.step);
    });
    for (let i = 0; i < 40; i++) zoomBy(view, ship, VIEW.step);
    expect(zoomOf(view)).toBe(max);
    expect(isWhole(view)).toBe(false);
  });

  it("has room between the two ends for the view to be loose", () => {
    expect(WHOLE).toBeLessThan(free);
    expect(free).toBeLessThan(start);
    expect(start).toBeLessThan(max);
  });

  it("is loose far enough in to look at a drawing anywhere, and the ship's again by the helm's zoom", () => {
    // Every drawing is all there by `full`. If the view went back to the ship before that, nothing
    // drawn on an island could be looked at from anywhere but beside it.
    expect(free).toBeGreaterThan(DRAWING.zoom.full);
    expect(start).toBeGreaterThan(free);
    const view = viewAt(DRAWING.zoom.full, ship);
    expect(isClose(view)).toBe(false);
    expect(dragBy(view, ship, 300, -200)).toBe(true);
    expect(isClose(viewOn())).toBe(true);
  });
});

describe("close in", () => {
  it("follows the ship while easing out from the helm", () => {
    const view = viewOn();
    // Out as far as halfway to where the view goes loose, which is still the ship's.
    const to = (free + start) / 2;
    zoomBy(view, ship, to / start, { x: 100, y: 700 });
    expect(zoomOf(view)).toBeCloseTo(to);
    expect(aim(view, ship)).toMatchObject(ship);
    expect(aim(view, { x: 1, y: 2 })).toMatchObject({ x: 1, y: 2 });
    expect(view.at).toBeNull();
  });

  it("can't be dragged", () => {
    const view = viewOn();
    expect(dragBy(view, ship, 200, 50)).toBe(false);
    expect(aim(view, ship)).toMatchObject(ship);
  });
});

describe("zoomed out", () => {
  it("still follows the ship when it was the keys that zoomed", () => {
    const view = viewOn();
    while (zoomOf(view) >= free) zoomBy(view, ship, 1 / VIEW.step);
    expect(isClose(view)).toBe(false);
    expect(view.at).toBeNull();
    expect(aim(view, ship)).toMatchObject(ship);
    const moved = { x: ship.x + 300, y: ship.y - 40 };
    expect(aim(view, moved)).toMatchObject(moved);
  });

  it("zooms toward the pointer with the wheel, and stays where it is put", () => {
    const view = viewAt(free, ship);
    const pointer = { x: 1000, y: 150 };
    for (const factor of [0.8, 0.8, 1.1, 0.7]) {
      const under = toWorld(aim(view, ship), pointer);
      zoomBy(view, ship, factor, pointer);
      const now = toScreen(aim(view, ship), under);
      expect(now.x).toBeCloseTo(pointer.x);
      expect(now.y).toBeCloseTo(pointer.y);
    }
    expect(zoomOf(view)).toBeLessThan(free);
    // Loose: the ship sails on and the view doesn't.
    const before = aim(view, ship);
    expect(aim(view, { x: ship.x + 900, y: ship.y })).toEqual(before);
  });

  it("is dragged about with the pointer", () => {
    const view = viewAt(0.1, ship);
    const held = toWorld(aim(view, ship), { x: 300, y: 300 });
    expect(dragBy(view, ship, 120, -45)).toBe(true);
    const now = toScreen(aim(view, ship), held);
    expect(now.x).toBeCloseTo(420);
    expect(now.y).toBeCloseTo(255);
    expect(view.at).not.toBeNull();
  });

  it("can't be dragged until the disc has left the screen", () => {
    for (const zoom of [free * 0.95, 0.19, 0.1, 0.05, 0.03]) {
      const view = viewAt(zoom, ship);
      for (let i = 0; i < 50; i++) dragBy(view, ship, -900, 600);
      const cam = aim(view, ship);
      expect(far(cam)).toBeLessThanOrEqual(reach(zoomOf(view), WHOLE) + 1e-6);
      // The middle of the screen is still on the disc.
      expect(far(cam)).toBeLessThanOrEqual(DISC.radius);
      expect(inView(cam, { x: 0, y: 0 }, DISC.radius)).toBe(true);
    }
  });

  it("is left at the limit by a drag past it, so that dragging back moves it at once", () => {
    for (const zoom of [free * 0.95, 0.1, 0.04]) {
      const view = viewAt(zoom, ship);
      const limit = reach(zoomOf(view), WHOLE);
      for (let i = 0; i < 10; i++) dragBy(view, ship, -900, 600);
      // What is kept is the place the view is at, and not somewhere past the limit it was pulled to.
      expect(view.at).not.toBeNull();
      expect(far(view.at ?? ship)).toBeLessThanOrEqual(limit + 1e-6);
      const edge = aim(view, ship);
      expect(view.at).toEqual({ x: edge.x, y: edge.y });
      dragBy(view, ship, 90, -60);
      const now = aim(view, ship);
      expect(now.x - edge.x).toBeCloseTo(-90 / zoom);
      expect(now.y - edge.y).toBeCloseTo(60 / zoom);
    }
  });

  it("lets the rim be looked at from anywhere short of the whole disc", () => {
    for (const zoom of [free * 0.95, 0.19, 0.1, 0.05, 0.03, WHOLE * 1.05]) {
      const edge = reach(zoom, WHOLE) + SCREEN.height / 2 / zoom;
      expect(edge).toBeGreaterThanOrEqual(DISC.radius);
    }
  });

  it("gives the view less room the further out it is, and none at the whole disc", () => {
    expect(reach(WHOLE, WHOLE)).toBe(0);
    expect(reach(free, WHOLE)).toBe(DISC.radius);
    expect(reach(max, WHOLE)).toBe(DISC.radius);
    let last = 0;
    for (let zoom = WHOLE; zoom < free; zoom *= 1.1) {
      expect(reach(zoom, WHOLE)).toBeGreaterThanOrEqual(last);
      last = reach(zoom, WHOLE);
    }
    expect(last).toBeLessThan(DISC.radius);
  });

  it("shows the whole disc in the middle of the screen, where no drag moves it", () => {
    const view = viewOn();
    for (let i = 0; i < 40; i++) zoomBy(view, ship, 0.8, { x: 40, y: 40 });
    expect(aim(view, ship)).toMatchObject({ x: 0, y: 0, zoom: WHOLE });
    expect(dragBy(view, ship, 300, 300)).toBe(false);
    expect(aim(view, ship)).toMatchObject({ x: 0, y: 0, zoom: WHOLE });
  });

  it("heads for the ship when the keys zoom in from the whole disc", () => {
    const view = viewOn();
    for (let i = 0; i < 40; i++) zoomBy(view, ship, 0.8, { x: 40, y: 40 });
    let last = 0;
    while (zoomOf(view) < free) {
      zoomBy(view, ship, VIEW.step);
      const cam = aim(view, ship);
      // Along the line from the middle of the disc to her, and never past her.
      expect(cam.x * ship.y).toBeCloseTo(cam.y * ship.x, 3);
      expect(far(cam)).toBeGreaterThanOrEqual(last);
      expect(far(cam)).toBeLessThanOrEqual(far(ship) + 1e-6);
      last = far(cam);
    }
    expect(aim(view, ship)).toMatchObject(ship);
  });
});

describe("coming back to the ship", () => {
  it("keeps a distant point under the wheel up to full zoom, and glides back only on request", () => {
    const view = viewAt(0.1, ship);
    dragBy(view, ship, 2000, -900);
    const pointer = { x: 900, y: 200 };
    const point = toWorld(aim(view, ship), pointer);
    while (zoomOf(view) < max) {
      zoomBy(view, ship, 1.25, pointer);
      const screen = toScreen(cameraOf(view, ship), point);
      expect(screen.x).toBeCloseTo(pointer.x);
      expect(screen.y).toBeCloseTo(pointer.y);
    }
    expect(isClose(view)).toBe(false);
    expect(dragBy(view, ship, 20, 20)).toBe(true);
    zoomBy(view, ship, start / max);
    const before = aim(view, ship);
    expect(aim(view, { x: 10, y: 20 })).toEqual(before);
    toShip(view, ship);
    expect(isClose(view)).toBe(true);
    expect(view.at).toBeNull();
    // At the same zoom, the distance shrinks throughout the return.
    const zoom = zoomOf(view);
    const first = cameraOf(view, ship);
    expect(first.zoom).toBeCloseTo(zoom);
    expect(far({ x: first.x - ship.x, y: first.y - ship.y })).toBeGreaterThan(1000);
    let last = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 9; i++) {
      pass(view, VIEW.glide / 10);
      const cam = cameraOf(view, ship);
      const off = far({ x: cam.x - ship.x, y: cam.y - ship.y });
      expect(off).toBeLessThan(last);
      expect(cam.zoom).toBeCloseTo(zoom);
      last = off;
    }
    pass(view, VIEW.glide / 5);
    expect(cameraOf(view, ship)).toEqual({ ...ship, zoom, ...SCREEN });
    expect(view.glide).toBeNull();
  });

  it("keeps up with the wheel while it glides", () => {
    const view = viewAt(free * 0.95, ship);
    dragBy(view, ship, 500, 0);
    zoomBy(view, ship, 1.2, MIDDLE);
    expect(view.glide).toBeNull();
    toShip(view, ship);
    expect(view.glide).not.toBeNull();
    pass(view, VIEW.glide / 2);
    const before = cameraOf(view, ship).zoom;
    zoomBy(view, ship, 1.5, MIDDLE);
    expect(cameraOf(view, ship).zoom).toBeCloseTo(before * 1.5);
  });

  it("goes back to the helm's own zoom, from wherever the view was", () => {
    const loose = viewAt(0.05, ship);
    dragBy(loose, ship, -700, 300);
    const whole = viewOn();
    zoomBy(whole, ship, 0.9 / start);
    for (let i = 0; i < 40; i++) zoomBy(whole, ship, 0.8, { x: 10, y: 10 });
    const opened = viewOn();
    toggleWhole(opened, ship);
    for (const view of [viewAt(0.05, ship), loose, whole, opened]) {
      const from = cameraOf(view, ship);
      toShip(view, ship);
      expect(cameraOf(view, ship)).toEqual(from);
      expect(isClose(view)).toBe(true);
      expect(isWhole(view)).toBe(false);
      settle(view);
      expect(cameraOf(view, ship)).toEqual({ ...ship, zoom: start, ...SCREEN });
    }
  });

  it("changes nothing when the view is on the ship already", () => {
    const view = viewOn();
    zoomBy(view, ship, 1.3);
    const before = structuredClone(view);
    toShip(view, ship);
    expect(view).toEqual(before);
  });
});

describe("the whole chart, by its own key", () => {
  it("opens to the whole disc and comes back to the zoom and the following there was", () => {
    const view = viewOn();
    zoomBy(view, ship, 1.4);
    const helm = cameraOf(view, ship);
    toggleWhole(view, ship);
    expect(isWhole(view)).toBe(true);
    expect(cameraOf(view, ship)).toEqual(helm);
    // The ship stays on screen all the way out.
    for (let i = 0; i < 10; i++) {
      pass(view, VIEW.glide / 10.5);
      expect(inView(cameraOf(view, ship), ship, 0)).toBe(true);
    }
    settle(view);
    expect(cameraOf(view, ship)).toEqual({ x: 0, y: 0, zoom: WHOLE, ...SCREEN });

    toggleWhole(view, ship);
    expect(isWhole(view)).toBe(false);
    expect(cameraOf(view, ship).zoom).toBeCloseTo(WHOLE);
    settle(view);
    expect(cameraOf(view, ship)).toEqual(helm);
    expect(isClose(view)).toBe(true);
  });

  it("comes back to where the view was left loose", () => {
    const view = viewAt(0.08, ship);
    dragBy(view, ship, 900, 400);
    const left = cameraOf(view, ship);
    toggleWhole(view, ship);
    settle(view);
    expect(cameraOf(view, ship)).toMatchObject({ x: 0, y: 0, zoom: WHOLE });
    toggleWhole(view, ship);
    settle(view);
    const back = cameraOf(view, { x: 0, y: 0 });
    expect(back.x).toBeCloseTo(left.x);
    expect(back.y).toBeCloseTo(left.y);
    expect(back.zoom).toBeCloseTo(left.zoom);
  });

  it("is simply zoomed in from, after which the key opens it again", () => {
    const view = viewOn();
    toggleWhole(view, ship);
    settle(view);
    const pointer = { x: 900, y: 300 };
    const under = toWorld(cameraOf(view, ship), pointer);
    zoomBy(view, ship, 1.5, pointer);
    expect(isWhole(view)).toBe(false);
    const cam = cameraOf(view, ship);
    expect(cam.zoom).toBeCloseTo(WHOLE * 1.5);
    expect(toScreen(cam, under).x).toBeCloseTo(pointer.x);
    expect(toScreen(cam, under).y).toBeCloseTo(pointer.y);
    toggleWhole(view, ship);
    expect(isWhole(view)).toBe(true);
    toggleWhole(view, ship);
    settle(view);
    expect(cameraOf(view, ship).zoom).toBeCloseTo(WHOLE * 1.5);
  });

  it("goes back to the ship from a disc the wheel zoomed out to", () => {
    const view = viewOn();
    zoomBy(view, ship, 1.2);
    for (let i = 0; i < 40; i++) zoomBy(view, ship, 0.8, { x: 40, y: 40 });
    expect(isWhole(view)).toBe(true);
    toggleWhole(view, ship);
    expect(isWhole(view)).toBe(false);
    settle(view);
    expect(cameraOf(view, ship)).toEqual({ ...ship, zoom: start, ...SCREEN });
  });

  it("stays open when it is asked for twice, and still knows the way back", () => {
    const view = viewOn();
    openWhole(view, ship);
    settle(view);
    openWhole(view, ship);
    expect(isWhole(view)).toBe(true);
    expect(view.glide).toBeNull();
    toggleWhole(view, ship);
    settle(view);
    expect(cameraOf(view, ship)).toEqual({ ...ship, zoom: start, ...SCREEN });
  });

  it("fits the disc to the screen again when the screen changes", () => {
    const view = viewOn();
    toggleWhole(view, ship);
    settle(view);
    Object.assign(view, { width: 800, height: 600 });
    expect(isWhole(view)).toBe(true);
    expect(cameraOf(view, ship)).toMatchObject({ x: 0, y: 0, zoom: discZoom(800, 600) });
    Object.assign(view, { width: 1920, height: 1080 });
    expect(cameraOf(view, ship)).toMatchObject({ x: 0, y: 0, zoom: discZoom(1920, 1080) });
  });

  it("can be turned round halfway, from wherever it had got to", () => {
    const view = viewOn();
    toggleWhole(view, ship);
    pass(view, VIEW.glide / 2);
    const halfway = cameraOf(view, ship);
    toggleWhole(view, ship);
    expect(cameraOf(view, ship)).toEqual(halfway);
    settle(view);
    expect(cameraOf(view, ship)).toEqual({ ...ship, zoom: start, ...SCREEN });
  });
});

describe("before the screen is laid out", () => {
  it("has a view all the same, and can be told to open the chart", () => {
    const view = viewOn({ width: 0, height: 0 });
    expect(cameraOf(view, ship)).toMatchObject({ ...ship, zoom: start });
    openWhole(view, ship);
    toggleWhole(view, ship);
    openWhole(view, ship);
    Object.assign(view, SCREEN);
    settle(view);
    expect(cameraOf(view, ship)).toEqual({ x: 0, y: 0, zoom: WHOLE, ...SCREEN });
  });
});

describe("the chart of regions", () => {
  it("is what is drawn from a little above the whole disc outward, and the legend goes with it", () => {
    const { regions } = VIEW.zoom;
    expect(regions).toBeGreaterThan(WHOLE);
    expect(regions).toBeLessThan(DRAWING.zoom.from);
    expect(namesRegions(viewAt(WHOLE, ship))).toBe(true);
    expect(namesRegions(viewAt(regions * 0.99, ship))).toBe(true);
    expect(namesRegions(viewAt(regions, ship))).toBe(false);
    expect(namesRegions(viewAt(start, ship))).toBe(false);
  });
});

it("can inspect a point away from the helm without zooming out first", () => {
  const view = viewOn();
  const pointer = { x: 820, y: 340 };
  const point = toWorld(aim(view, ship), pointer);
  zoomBy(view, ship, 1.6, pointer);
  expect(isClose(view)).toBe(false);
  expect(toScreen(aim(view, ship), point).x).toBeCloseTo(pointer.x);
  const at = view.at;
  zoomBy(view, ship, 1.5);
  expect(view.at).toEqual(at);
  expect(at).not.toBeNull();
  const { x, y } = aim(view, { x: 40, y: 80 });
  expect({ x, y }).toEqual(at);
});

it("keeps tracking when the wheel is over the flagship itself", () => {
  const view = viewOn();
  zoomBy(view, ship, 1.3, { x: MIDDLE.x + 3, y: MIDDLE.y - 4 });
  expect(aim(view, { x: 8, y: 6 })).toMatchObject({ x: 8, y: 6 });
  expect(view.at).toBeNull();
});
