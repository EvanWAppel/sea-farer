import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
it("marks the fog and colours a settled ward, only here at 200% with motion off", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("quilt"),
    art = prepareChart(game.world);
  const at = game.world.islands.find((i) => i.name === "Welcome");
  const sea = game.world.regions.find((r) => r.name === "The Asylum");
  if (!at || !sea) throw Error("missing Asylum");
  const chart = (point: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(point, 0.5, 0, 1600, 1000),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  };
  expect(chart({ x: sea.x + 1280, y: sea.y - 720 })).toContain("Lavender fog");
  expect(chart(game.ship)).not.toContain("Lavender fog");
  at.seen = true;
  const before = chart(at);
  takeIsland(game, at.id, "agreement");
  expect(chart(at)).not.toEqual(before);
});
