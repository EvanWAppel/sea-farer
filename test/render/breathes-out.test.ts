import { afterEach, expect, it, vi } from "vitest";
import { OPPOSITE } from "../../src/content/names";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { look } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("turns a single beam here alone, lights the still chart and adds stars only after the word", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("scratch");
  const sea = g.world.regions.find((r) => r.name === OPPOSITE);
  if (!sea) throw Error(OPPOSITE);
  const art = prepareChart(g.world);
  const paint = (at: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.25, 0, 1280, 800),
      game: g,
      ship: g.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log;
  };
  const m = blankSea();
  g.seas[OPPOSITE] = m;
  m.arrived = true;
  expect(paint(g.ship)).not.toContain("fillStyle=#000000");
  expect(paint(sea)).toContain("fillStyle=#000000");
  g.region = sea.id;
  const angle = () => paint(sea).find((s) => s.startsWith("fillText(FREE FRUNKLE,"));
  const before = angle();
  expect(before).toBeDefined();
  g.tick += 240;
  expect(angle()).not.toBe(before);
  const old = { ...look };
  try {
    Object.assign(look, { still: true, text: 2 });
    const still = angle();
    g.tick += 240;
    expect(angle()).toBe(still);
    expect(paint(sea)).not.toContain("strokeStyle=#eef5ff");
    m.facts.end = "word";
    expect(paint(sea)).toContain("strokeStyle=#eef5ff");
  } finally {
    Object.assign(look, old);
  }
});
