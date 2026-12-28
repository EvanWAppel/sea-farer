import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { type Camera, toScreen } from "../../src/render/camera";
import { Layer, Sliding, snapped } from "../../src/render/layer";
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
    // Straight on the chart twice, then once on the picture, which does for the rest.
    expect(painted).toEqual([true, true, false]);
    expect(log.filter((l) => l.startsWith("drawImage("))).toHaveLength(3);
    draw("c");
    expect(painted).toEqual([true, true, false, true]);
    // Going back to what it was before isn't the same as not having changed.
    draw("b");
    expect(painted).toEqual([true, true, false, true, true]);
  });
});

describe("what stands still while the camera goes by", () => {
  const camera: Camera = { x: 100, y: 200, zoom: 0.5, width: 1000, height: 600 };

  /** Draws from each place in turn. Says which were painted, and where each picture went. */
  function sail(places: readonly [number, number][], dpr = 1, change?: (i: number) => object) {
    const layer = new Sliding();
    const painted: (Camera | null)[] = [];
    const put: number[][] = [];
    for (const [i, [x, y]] of places.entries()) {
      const { ctx, log } = fakeCanvas();
      painted.push(null);
      const here = snapped({ ...camera, x, y, ...change?.(i) }, dpr);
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
    for (const dpr of [1, 2]) {
      const places = Array.from({ length: 40 }, (_, i): [number, number] => [
        100 + i * 3.37,
        200 - i * 1.91,
      ]);
      const { by, put } = sail([[100, 200], ...places], dpr);
      const picture = by[1] as Camera;
      for (const [i, [x, y]] of places.entries()) {
        const now = toScreen(snapped({ ...camera, x, y }, dpr), island);
        const then = toScreen(picture, island);
        const [px = 0, py = 0] = put[i + 1] ?? [];
        expect(then.x * dpr + px).toBeCloseTo(now.x * dpr, 6);
        expect(then.y * dpr + py).toBeCloseTo(now.y * dpr, 6);
      }
    }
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
