import { expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";

it("clips the two halves to one sea at double type without motion", () => {
  vi.stubGlobal("Path2D", FakePath);
  try {
    setLook({ text: 2, still: true });
    const game = embark("Join");
    const art = prepareChart(game.world);
    const r = game.world.regions.find((r) => r.name === "Over My Dead Body");
    if (!r) throw Error("no sea");
    function paint(at: { x: number; y: number }) {
      const { ctx, log } = fakeCanvas();
      drawChart(ctx, art, {
        camera: viewFor(at, 0.62, 0, 1280, 800),
        game,
        ship: game.ship,
        boats: [],
        wake: [],
        dpr: 1,
      });
      return log.join(" ");
    }
    expect(paint(r)).toContain("fillStyle=#f7cf79");
    expect(paint(r)).toContain("strokeStyle=#962e21");
    expect(paint(game.ship)).not.toContain("fillStyle=#f7cf79");
  } finally {
    setLook(USUAL_LOOK);
    vi.unstubAllGlobals();
  }
});
