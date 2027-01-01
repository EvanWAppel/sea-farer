import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { calendar } from "../../src/render/small-hours";
import { embark, embarkInSea, obey } from "../../src/sim/game";
import { rocks } from "../../src/sim/seas/small-hours";
import { ticksIn } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("paints a numbered calendar at sea five and opens a door only after landing", () => {
  vi.stubGlobal("Path2D", FakePath);
  const sea = embark("calendar").world.regions.filter((r) => r.ring === "rim")[5];
  if (!sea) throw Error("missing sea");
  const game = embarkInSea("calendar", sea.id);
  const art = prepareChart(game.world);
  const island = game.world.islands.find((i) => i.region === sea.id);
  const home = game.world.islands[game.home];
  if (!island || !home) throw Error("missing land");
  const paint = (at: { x: number; y: number }) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.62, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  };
  expect(paint(island)).toContain("fillStyle=#102347");
  expect(paint(island)).toContain("fillText(1,0,0)");
  expect(paint(home)).not.toContain("fillStyle=#102347");
  obey(game, { type: "test-island", island: island.id });
  obey(game, { type: "anchor", down: true });
  expect(game.seas[sea.name]?.facts[`door${island.id}`]).toBe(true);
  expect(paint(island)).toContain("fillStyle=#fff1c4");
});

it("keeps the night chart still at double type, showing the full rock track with motion off", () => {
  vi.stubGlobal("Path2D", FakePath);
  const sea = embark("still").world.regions.find((r) => r.name === "The Small Hours");
  if (!sea) throw Error("no sea");
  const g = embarkInSea("still", sea.id);
  const art = prepareChart(g.world);
  const rock = rocks(g)[0];
  if (!rock) throw Error("no rock");
  Object.assign(g.ship, rock);
  const cam = viewFor(rock, 0.62, 0, 1280, 800);
  const paint = () => {
    const { ctx, log } = fakeCanvas();
    calendar(ctx, art, g, cam);
    return log;
  };
  try {
    setLook({ text: 2, still: true });
    const a = paint();
    g.tick += ticksIn(0.1);
    expect(paint()).toEqual(a);
    g.ship.gear.push("bigLamp");
    expect(paint()).not.toEqual(a);
  } finally {
    setLook(USUAL_LOOK);
  }
});
