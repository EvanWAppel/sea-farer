import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Layer } from "../../src/render/layer";
import { fakeCanvas } from "../helpers/canvas";

describe("a layer of the chart", () => {
  beforeAll(() =>
    vi.stubGlobal(
      "OffscreenCanvas",
      class {
        getContext = () => fakeCanvas().ctx;
      },
    ),
  );
  afterAll(() => vi.unstubAllGlobals());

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
