import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("keeps dusk and fireflies on the quilt, stitching the wake and a new print for each failed solution", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("needle");
  const ours = game.world.islands.find((i) => i.name === "Ours");
  if (!ours) throw Error();
  const paint = () => {
    const art = prepareChart(game.world);
    const { log, ctx } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(game.ship, 0.3, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [game.ship, { x: game.ship.x + 50, y: game.ship.y }],
      dpr: 1,
    });
    return log;
  };
  expect(paint()).not.toContain("fillStyle=#ffed80");
  game.region = ours.region;
  Object.assign(game.ship, { x: ours.x + 550, y: ours.y });
  expect(paint()).toContain("fillStyle=#ffed80");
  expect(paint()).toContain("strokeStyle=#fff2c9");
  const m = blankSea();
  game.seas["Fixing To"] = m;
  m.facts.patches = 1;
  expect(paint()).toContain("fillStyle=#d88170");
  m.facts.patches = 2;
  expect(paint()).toContain("fillStyle=#98b87a");
});
