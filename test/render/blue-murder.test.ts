import { afterEach, expect, it, vi } from "vitest";
import { blueMurder, ink } from "../../src/content/seas/blue-murder";
import { rules as mourning } from "../../src/content/seas/not-amused-words";
import { drawBlueMurder } from "../../src/render/blue-murder";
import { drawShip } from "../../src/render/boats";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { ticksIn } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => vi.unstubAllGlobals());
it("keeps hide and thumbprints local and leaves FREE FRUNKLE when the giant shrinks", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("hide");
  const sea = game.world.regions.find((r) => r.name === blueMurder.sea);
  const hill = game.world.islands.find((i) => i.name === "Upstanding");
  if (!sea || !hill) throw Error("missing sea");
  hill.seen = true;
  const art = prepareChart(game.world);
  function paint(at: { x: number; y: number }, zoom = 0.3) {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, zoom, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  }
  expect(paint(game.ship)).not.toContain(ink.hide);
  expect(paint(sea)).toContain(ink.hide);
  expect(paint(sea)).toContain(ink.thumb);
  const m = blankSea();
  game.seas[sea.name] = m;
  m.pressed = true;
  m.answers[hill.id] = 0;
  expect(paint(hill, 0.7)).toContain(ink.crab);
  game.tick = ticksIn(0.25);
  expect(paint(sea)).toContain(ink.thumb);
  expect(paint(hill, 0.7)).not.toContain(ink.crab);
  expect(paint(hill, 0.7)).toContain("FREE FRUNKLE");
});

it("paints the hull at sea outside Blue Murder", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("paint");
  const m = blankSea();
  g.seas[blueMurder.sea] = m;
  m.facts[`paint:${g.called}`] = true;
  const { ctx, log } = fakeCanvas();
  drawShip(ctx, g.ship, g, 1);
  expect(log.some((line) => line.includes(ink.paint))).toBe(true);
  g.seas["Not Amused"] = {
    ...blankSea(),
    facts: { [`sails:${g.called}`]: true, raised: g.called },
  };
  g.ship.sail = 1;
  const both = fakeCanvas();
  drawShip(both.ctx, g.ship, g, 1, "diesel");
  expect(both.log.join(" ")).toContain(ink.paint);
  expect(both.log.join(" ")).toContain(mourning.cloth);
});

it("marks both low-water walks and clears the three squalls for the free evening", () => {
  vi.stubGlobal("Path2D", FakePath);
  const g = embark("Thrice");
  const i = g.world.islands.find((i) => i.name === "Thrice");
  if (!i) throw Error("missing island");
  i.seen = true;
  const m = blankSea();
  g.seas[blueMurder.sea] = m;
  const camera = viewFor(i, 0.5, 0, 1280, 800);
  function paint() {
    const { ctx, log } = fakeCanvas();
    drawBlueMurder(ctx, g, camera, 0);
    return log.join(" ");
  }
  expect(paint()).toContain("setLineDash");
  expect(paint().split(ink.cloud)).toHaveLength(4);
  m.answers[i.id] = 0;
  g.claims.problems.push({ island: i.id, since: g.tick, claimed: true, step: null });
  expect(paint()).not.toContain(ink.cloud);
  g.tick = ticksIn(0.25);
  expect(paint()).not.toContain("setLineDash");
  g.tick = ticksIn(1);
  expect(paint().split(ink.cloud)).toHaveLength(4);
});
