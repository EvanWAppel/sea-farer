import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
it("marks an unseen island with an unscaled numbered box in this pamphlet alone", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("government"),
    art = prepareChart(game.world);
  const chart = (name: string) => {
    const at = game.world.islands.find((i) => i.name === name);
    if (!at) throw Error(name);
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.8, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  };
  expect(chart("Lid")).toContain("Fig. 6");
  expect(chart("Lid")).toContain("not to scale");
  expect(chart("Arcadia")).not.toContain("not to scale");
});
