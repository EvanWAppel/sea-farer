import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("clips red stitches and horses on sky blue to Tena", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("felt");
  const art = prepareChart(game.world);
  for (const sea of game.world.regions.filter((s) => s.name === "Tena" || s.difficulty === 0)) {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(sea, 0.62, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    expect(log.includes("fillStyle=#79c9ed")).toBe(sea.name === "Tena");
    expect(log.includes("strokeStyle=#941f32")).toBe(sea.name === "Tena");
  }
  expect(art.plates.find((p) => p.sea.name === "Tena")?.motifs.length).toBeGreaterThan(0);
});

it("shows the finished chin only after posing and keeps the sons out of combat", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("statue");
  const i = g.world.islands.find((i) => i.name === "Tolgai");
  if (!i) throw Error("no statue");
  i.seen = true;
  const art = prepareChart(g.world);
  const draw = () => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(i, 1, 0, 1280, 800),
      game: g,
      ship: g.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  expect(draw()).not.toContain("fillStyle=#f9dbad");
  g.seas.Tena = blankSea();
  g.seas.Tena.answers[i.id] = 0;
  expect(draw()).toContain("fillStyle=#f9dbad");
  Object.assign(g.ship, { x: i.x + 200, y: i.y });
  g.seas.Tena.facts.alongside = true;
  expect(draw()).toContain("fillStyle=#ac3447");
  expect(g.boats).toHaveLength(0);
});
