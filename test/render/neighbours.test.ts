import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("clips the four inks and torn seams to this sea and pins them only for sharing", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("quarters");
  const sea = game.world.regions.find((r) => r.name === "The Neighbours");
  if (!sea) throw Error("missing sea");
  const art = prepareChart(game.world);
  function paint(at: { x: number; y: number }) {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.3, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  }
  const seam = "strokeStyle=#582f24";
  expect(paint(game.ship)).not.toContain(seam);
  const log = paint(sea);
  expect(log).toContain(seam);
  for (const wash of ["#ddb77b", "#b8cb8a", "#bbbad4", "#91c5c3"])
    expect(log).toContain(`fillStyle=${wash}`);
  const m = blankSea();
  game.seas[sea.name] = m;
  expect(log).not.toContain("fillStyle=#b52e24");
  m.facts.end = "share";
  expect(paint(sea)).toContain("fillStyle=#b52e24");
  m.facts.end = "job";
  expect(paint(sea)).toContain("strokeStyle=#712638");
});
it("draws the nursery without a caption and brings the pair back to their bench", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("quay");
  const nursery = game.world.islands.find((i) => i.name === "Hushabye");
  const bench = game.world.islands.find((i) => i.name === "Prompt");
  if (!nursery || !bench) throw Error("missing island");
  const art = prepareChart(game.world);
  const paint = (at: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.7, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  nursery.seen = true;
  bench.seen = true;
  expect(paint(nursery).filter((x) => x === "fillStyle=#f3dea2")).toHaveLength(4);
  const m = blankSea();
  game.seas["The Neighbours"] = m;
  expect(paint(bench)).not.toContain("strokeStyle=#61311e");
  m.answers[bench.id] = 0;
  game.tick = 0;
  expect(paint(bench)).toContain("strokeStyle=#61311e");
});
