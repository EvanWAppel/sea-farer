import { afterEach, expect, it, vi } from "vitest";
import { engraving, pleasure, rules } from "../../src/content/seas/pleasure";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { look, USUAL_LOOK } from "../../src/render/ink";
import { drawTender } from "../../src/render/pleasure";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";
import { contrast } from "../helpers/sight";

afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(look, USUAL_LOOK);
});
it("keeps the nameplate legible", () => {
  if (!pleasure.colours) throw Error("colours");
  expect(contrast(pleasure.colours.words, pleasure.colours.plate)).toBeGreaterThanOrEqual(4.5);
});
it("prints the two washes and the numbered engraving only in Pleasure", () => {
  vi.stubGlobal("Path2D", FakePath);
  Object.assign(look, { text: 2, still: true });
  const game = embark("plate");
  const sea = game.world.regions.find((r) => r.name === "Pleasure");
  if (!sea) throw Error("missing Pleasure");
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
  const outside = paint(game.ship),
    inside = paint(sea);
  expect(inside.includes("font=80px serif")).toBe(true); // 12px at 200% and 0.3 zoom
  for (const key of ["fillStyle=#f8edcf", "strokeStyle=#97392f", "strokeStyle=#315c7a"]) {
    expect(outside).not.toContain(key);
    expect(inside).toContain(key);
  }
});

it("hides end-on needles at the helm but marks both rows on the chart", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("bones");
  const sea = g.world.regions.find((r) => r.name === "Pleasure");
  const row = rules.rows[0];
  if (!sea || !row) throw Error("Pleasure");
  g.ship.x = sea.x + row.x - 100;
  g.ship.y = sea.y + row.y;
  function count(zoom: number) {
    const { ctx, log } = fakeCanvas();
    drawTender(ctx, g, viewFor(g.ship, zoom, 0, 1280, 800));
    return log.filter((s) => s === `fill(${engraving.bone})`).length;
  }
  expect(count(0.1)).toBe(rules.rowLength * rules.rows.length);
  expect(count(0.6)).toBe(rules.rowLength);
});
