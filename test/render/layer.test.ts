import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Camera, toScreen } from "../../src/render/camera";
import { Layer, Sliding, Steady } from "../../src/render/layer";
import { fakeCanvas } from "../helpers/canvas";

beforeAll(() =>
  vi.stubGlobal(
    "OffscreenCanvas",
    class {
      #ctx = fakeCanvas().ctx;
      getContext = () => this.#ctx;
    },
  ),
);
afterAll(() => vi.unstubAllGlobals());

describe("a layer of the chart", () => {
  it("is drawn afresh while it changes, and kept as a picture once it doesn't", () => {
    const layer = new Layer();
    const { ctx, log } = fakeCanvas();
    const painted: boolean[] = [];
    const draw = (key: string) =>
      layer.draw(ctx, key, { width: 100, height: 50, dpr: 2 }, (to) => {
        painted.push(to === ctx);
      });
    for (const key of ["a", "b", "b", "b", "b"]) draw(key);
    // Straight on the chart, as a few the same are no sign yet that it will stay so.
    expect(painted).toEqual(Array(5).fill(true));
    for (let i = 0; i < 3; i++) draw("b");
    // Then once on the picture, which does for the rest.
    expect(painted.splice(0)).toEqual([...Array(5).fill(true), false]);
    expect(log.filter((l) => l.startsWith("drawImage("))).toHaveLength(3);
    draw("c");
    // Going back to what it was before isn't the same as not having changed.
    draw("b");
    expect(painted.splice(0)).toEqual([true, true]);
    for (let i = 0; i < 9; i++) draw("b");
    expect(painted.splice(0)).toEqual([true, true, true, false]);
    // Whatever it kept is no good any more.
    layer.forget();
    draw("b");
    expect(painted).toEqual([true]);
  });
});

describe("what stands still while the camera goes by", () => {
  const camera: Camera = { x: 100, y: 200, zoom: 0.5, width: 1000, height: 600 };

  /**
   * Draws from each place in turn, once it has been still long enough to be kept. Says which were painted,
   * by which camera, and where each picture went. `lost` is before which of them it has to forget.
   */
  function sail(
    places: readonly [number, number][],
    dpr = 1,
    change?: (i: number) => object,
    lost = -1,
  ) {
    const layer = new Sliding();
    const steady = new Steady();
    const [first] = places;
    for (let i = 0; first && i < 3; i++) {
      const at = { ...camera, x: first[0], y: first[1], ...change?.(-1) };
      layer.draw(fakeCanvas().ctx, "", new Steady().aim(at, dpr).camera, dpr, () => {});
    }
    const painted: (Camera | null)[] = [];
    const put: number[][] = [];
    for (const [i, [x, y]] of places.entries()) {
      const { ctx, log } = fakeCanvas();
      painted.push(null);
      if (i === lost) layer.forget();
      const { camera: here } = steady.aim({ ...camera, x, y, ...change?.(i) }, dpr);
      layer.draw(ctx, "", here, dpr, (_, by) => {
        painted[i] = by;
      });
      const line = log.find((l) => l.startsWith("drawImage("));
      put.push(line?.match(/-?[\d.]+/g)?.map(Number) ?? []);
    }
    return { painted: painted.map((p) => p !== null), by: painted, put };
  }

  it("is painted once, larger than the screen, and slides under it", () => {
    const { painted, by, put } = sail([
      [100, 200],
      [100, 200],
      [160, 200],
      [160, 260],
    ]);
    expect(painted).toEqual([true, true, false, false]);
    expect(by[0]).toMatchObject({ width: 1000, height: 600 });
    expect(by[1]).toMatchObject({ x: 100, y: 200, width: 1320, height: 920 });
    // Sixty of the world is thirty pixels at this zoom, and it goes the other way.
    expect(put.slice(1)).toEqual([
      [-160, -160],
      [-190, -160],
      [-190, -190],
    ]);
  });

  it("is painted again before the screen gets past its side, whichever that is", () => {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const at = (d: number): [number, number] => [100 + dx * d, 200 + dy * d];
      expect(sail([at(0), at(0), at(318), at(322), at(330)]).painted).toEqual([
        true,
        true,
        false,
        true,
        false,
      ]);
    }
  });

  it("is where it would be if it were drawn now, to the pixel", () => {
    const island = { x: 431.7, y: -88.2 };
    for (const dpr of [1, 1.3, 2]) {
      const places = Array.from({ length: 40 }, (_, i): [number, number] => [
        100 + i * 3.37,
        200 - i * 1.91,
      ]);
      const { by, put } = sail([[100, 200], ...places], dpr);
      const picture = by[1] as Camera;
      const steady = new Steady();
      for (const [i, [x, y]] of places.entries()) {
        const now = toScreen(steady.aim({ ...camera, x, y }, dpr).camera, island);
        const then = toScreen(picture, island);
        const [px = 0, py = 0] = put[i + 1] ?? [];
        expect(then.x * dpr + px).toBeCloseTo(now.x * dpr, 6);
        expect(then.y * dpr + py).toBeCloseTo(now.y * dpr, 6);
        expect([px % 1, py % 1].map(Math.abs)).toEqual([0, 0]);
      }
    }
  });

  it("is painted once more when the camera has stopped, and not for one frame that comes twice", () => {
    const at = (x: number): [number, number] => [x, 200];
    const twice = [at(100), at(100.3), at(100.6), at(100.6), at(100.9), at(101.2)];
    expect(sail(twice).painted).toEqual([true, true, false, false, false, false]);
    const { painted, by, put } = sail([at(100), at(100.3), ...Array(12).fill(at(100.7))]);
    expect(painted.slice(2).filter(Boolean)).toHaveLength(1);
    expect(by.findLast((c) => c !== null)).toMatchObject({ x: 100.7, y: 200 });
    expect(put.at(-1)).toEqual([-160, -160]);
  });

  it("is painted again after its picture was lost, with the camera where it was", () => {
    const still = Array.from({ length: 9 }, (): [number, number] => [100, 200]);
    const { painted, put } = sail(still, 1, undefined, 3);
    expect(painted).toEqual([true, true, false, true, true, true, true, true, false]);
    expect(put.map((p) => p.length > 0)).toEqual([
      ...[false, true, true],
      ...[false, false, false, false],
      ...[true, true],
    ]);
  });

  it("is painted straight on the chart by a wheel that turns a step every few frames", () => {
    const still = Array.from({ length: 12 }, (): [number, number] => [100, 200]);
    const { put } = sail(still, 1, (i) => ({ zoom: 0.5 + Math.floor(i / 4) * 0.01 }));
    expect(put.every((p) => p.length === 0)).toBe(true);
  });

  it("is painted straight on the chart while the zoom or the window changes", () => {
    const still: [number, number][] = [
      [100, 200],
      [100, 200],
      [100, 200],
    ];
    const zooming = sail(still, 1, (i) => ({ zoom: 0.5 + i * 0.01 }));
    expect(zooming.painted).toEqual([true, true, true]);
    expect(zooming.put).toEqual([[], [], []]);
    expect(sail(still, 1, (i) => ({ width: 1000 + i })).painted).toEqual([true, true, true]);
  });
});

describe("how evenly the sea goes by", () => {
  const FRAMES = 120;
  const island = { x: 431.7, y: -88.2 };

  /** Where these are on the screen in each frame at this speed, with the canvas moved as it asks to be. */
  function passing(speed: number, dpr: number) {
    const steady = new Steady();
    return Array.from({ length: FRAMES }, (_, i) => {
      const ship = { x: 100 + ((i * speed) / 60) * 0.8, y: 200 + ((i * speed) / 60) * 0.6 };
      const given: Camera = { ...ship, zoom: 0.62, width: 1000, height: 601 };
      const { camera, off } = steady.aim(given, dpr);
      const shown = (at: { x: number; y: number }) => {
        const { x, y } = toScreen(camera, at);
        return { x: x + off.x, y: y + off.y };
      };
      return { camera, off, island: shown(island), ship: shown(ship) };
    });
  }

  it.each([
    [3, 1],
    [8, 1],
    [8, 2],
    [20, 1],
    [45, 1.5],
    [120, 2],
  ])(
    "moves an island by the same every frame, and the ship by nothing: %d a second at %dx",
    (speed, dpr) => {
      const frames = passing(speed, dpr);
      const step = (speed / 60) * 0.62;
      for (const [i, { ship, island }] of frames.entries()) {
        expect(ship.x).toBeCloseTo(500, 6);
        expect(ship.y).toBeCloseTo(300.5, 6);
        const before = frames[i - 1]?.island;
        if (!before) continue;
        expect(island.x - before.x).toBeCloseTo(-step * 0.8, 6);
        expect(island.y - before.y).toBeCloseTo(-step * 0.6, 6);
      }
    },
  );

  it("draws by whole pixels all the while, and never moves the canvas by more than half of one", () => {
    for (const dpr of [1, 2])
      for (const { camera, off } of passing(8, dpr)) {
        const [x, y] = [camera.x * 0.62 * dpr, camera.y * 0.62 * dpr];
        expect(x).toBeCloseTo(Math.round(x), 6);
        expect(y).toBeCloseTo(Math.round(y), 6);
        expect(Math.max(Math.abs(off.x), Math.abs(off.y)) * dpr).toBeLessThanOrEqual(0.5 + 1e-9);
      }
  });

  it("draws right where it is, and moves nothing, once the camera has stopped", () => {
    const steady = new Steady();
    const at: Camera = { x: 100.37, y: 200.91, zoom: 0.62, width: 1000, height: 600 };
    steady.aim({ ...at, x: 99 }, 1);
    const aimed = Array.from({ length: 10 }, () => steady.aim(at, 1));
    expect(aimed[0]?.off).not.toEqual({ x: 0, y: 0 });
    expect(aimed.at(-1)).toEqual({ camera: at, off: { x: 0, y: 0 } });
    expect(steady.aim({ ...at, x: 101 }, 1).off).not.toEqual({ x: 0, y: 0 });
  });
});
