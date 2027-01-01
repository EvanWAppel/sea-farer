import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { border, manuscript } from "../../src/render/much-obliged";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("illuminates only Much Obliged with gold and a first letter", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("illuminated");

  const blot = game.world.islands.find((i) => i.name === "Blot");
  if (!blot) throw Error("Blot");
  const paint = (at: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, prepareChart(game.world), {
      camera: viewFor(at, 0.65, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  expect(paint(game.ship)).not.toContain("strokeStyle=#d7a634");
  expect(paint(blot)).toContain("strokeStyle=#d7a634");
  expect(paint(blot)).toContain("fillText(B,0,2)");
  const record = blankSea();
  game.seas["Much Obliged"] = record;
  record.facts[`visited${blot.id}`] = true;
  expect(paint(blot)).toContain("strokeText(FREE FRUNKLE,0,0)");
  expect(paint(blot)).toContain("fillText(F,0,0)");
});
it("draws leafy margins with a hunting rabbit and a monk", () => {
  vi.stubGlobal("Path2D", FakePath);
  const { ctx, log } = fakeCanvas();
  border(ctx, new Path2D(), 1, [
    { x: 0, y: 0 },
    { x: 600, y: 0 },
    { x: 0, y: 600 },
  ]);
  expect(log.some((x) => x.startsWith("stroke(M-16 8Q-22"))).toBe(true);
  expect(log.some((x) => x.startsWith("stroke(M-9 12L-6"))).toBe(true);
});

it("lowers the three pairs of arms only after Sir Osbert hears the wind has dropped", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("windmills");
  const tilt = g.world.islands.find((i) => i.name === "Tilt");
  if (!tilt) throw Error("Tilt");
  const record = blankSea();
  g.seas["Much Obliged"] = record;
  record.facts[`visited${tilt.id}`] = true;
  const draw = (time: number) => {
    const { ctx, log } = fakeCanvas();
    manuscript(ctx, g, viewFor(tilt, 0.65, 0, 1280, 800), time);
    return log.filter((x) => x.startsWith("rotate("));
  };
  expect(draw(0)).toHaveLength(3);
  expect(draw(1)).not.toEqual(draw(0));
  g.claims.problems.push({ island: tilt.id, step: null, claimed: true, since: 0 });
  expect(draw(1)).toEqual(draw(0));
});
