import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { takeIsland } from "../../src/sim/holdings";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("prints a flat shore and adds a red seal only after the claim", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("block");
  const island = game.world.islands.find((i) => i.name === "Breath");
  if (!island) throw Error("no grove");
  island.seen = true;
  const art = prepareChart(game.world);
  const paint = () => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(island, 0.6, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  expect(paint()).toContain("fillStyle=#c5d2d5");
  expect(paint()).not.toContain("fillStyle=#ae3029");
  takeIsland(game, island.id, "agreement");
  expect(paint()).toContain("fillStyle=#ae3029");
});
