import { afterEach, expect, it, vi } from "vitest";
import { kopekiya } from "../../src/content/seas/kopekiya";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { look, USUAL_LOOK } from "../../src/render/ink";
import { embark, embarkInSea } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { contrast } from "../helpers/sight";

it("gives the nameplate readable contrast", () => {
  if (!kopekiya.colours) throw Error("Missing nameplate");
  const { words, plate } = kopekiya.colours;
  expect(contrast(words, plate)).toBeGreaterThanOrEqual(4.5);
});

afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(look, USUAL_LOOK);
});
it("draws the stamp, snow, redactions and warm windows at double text with less motion", () => {
  vi.stubGlobal("Path2D", FakePath);
  Object.assign(look, { text: 2, still: true });
  const game = embarkInSea("type", embark("type").region + 10);
  const land = game.world.islands.find((i) => i.name === "Blankograd");
  if (!land) throw Error("missing Blankograd");
  const art = prepareChart(game.world);
  const paint = (at = land) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.62, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  const cold = paint();
  expect(cold).toContain("strokeStyle=#9c2529");
  expect(cold).toContain("fillStyle=#090909");
  expect(cold.some((l) => l.startsWith("fillText(Blankograd,"))).toBe(false);
  const m = blankSea();
  game.seas.Kopekiya = m;
  m.facts[`visit${land.id}`] = true;
  m.facts.forged = true;
  const warm = paint();
  expect(warm.some((l) => l.includes("monospace"))).toBe(true);
  expect(warm).toContain("fillStyle=#ffc35a");
  expect(warm.some((l) => l.startsWith("fillText(Blankograd,"))).toBe(true);
  const home = game.world.islands.find((i) => i.id === game.home);
  expect(paint(home)).not.toContain("strokeStyle=#9c2529");
});
