import { afterAll, expect, it, vi } from "vitest";
import { EDGE_ART } from "../../src/content/depth-art";
import { bandsOf, drawEdges } from "../../src/render/bands";
import { drawShip } from "../../src/render/boats";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { watersOf } from "../../src/sim/depths";
import { embark } from "../../src/sim/game";
import { FakePath, fakeCanvas } from "../helpers/canvas";

vi.stubGlobal("Path2D", FakePath);
afterAll(() => vi.unstubAllGlobals());

it("draws the same full sails at home when the prevailing wind reverses", () => {
  const game = embark("sails");
  Object.assign(game.ship, { sail: 2, anchored: false, speed: 80 });
  const drawn = () => {
    const { ctx, log } = fakeCanvas();
    drawShip(ctx, game.ship, game, 2);
    return log;
  };
  const first = drawn();
  game.world.wind.heading += Math.PI;
  expect(drawn()).toEqual(first);
  game.ship.sail = 0;
  expect(drawn()).not.toEqual(first);
});

it("draws a solid line for fit and battered crossings and a broken line for a refusal", () => {
  const game = embark("chart");
  const crossing = watersOf(game.world).crossings[1];
  if (!crossing) throw Error("Missing crossing");
  expect(crossing.roughness).toBe(2);
  const { start } = crossing;
  const art = prepareChart(game.world);
  const dash = (open = false) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(game.ship, 0.62, 1, 1280, 800),
      ship: game.ship,
      wake: [],
      boats: [],
      game,
      dpr: 1,
    });
    const i = log.indexOf(`moveTo(${start.x},${start.y})`);
    expect(i).toBeGreaterThan(0);
    const before = log.slice(0, i);
    expect(before.findLast((l) => l.startsWith("globalAlpha="))).toBe(
      `globalAlpha=${open ? 1 : EDGE_ART.faint.ink}`,
    );
    return before.findLast((l) => l.startsWith("setLineDash("));
  };
  expect(dash()).toMatch(/^setLineDash\(\d/);
  game.ship.kind = "cutter";
  expect(dash(true)).toBe("setLineDash()");
  game.ship.kind = "sloop";
  expect(dash(true)).toBe("setLineDash()");
  Object.assign(game.ship, { kind: "skiff", x: crossing.to.x, y: crossing.to.y });
  expect(dash(true)).toBe("setLineDash()");
});

it("draws the heavy shelf edge only above the rating", () => {
  const g = embark("bands");
  const bands = bandsOf(g.world);
  const crossing = watersOf(g.world).crossings[0];
  if (!crossing) throw Error("Missing crossing");
  const { from } = crossing;
  const e = bands.edges.find((e) => e.of === from && e.roughness === 1);
  if (!e) throw Error("Missing shelf edge");
  const camera = viewFor(from, 1, 0, 1280, 800);
  const width = (fitness: number) => {
    const { ctx, log } = fakeCanvas();
    drawEdges(ctx, { ...bands, edges: [e] }, camera, {
      fitness,
      draft: "shallow",
      name: "cutter",
      reached: null,
    });
    return log.findLast((l) => l.startsWith("lineWidth="));
  };
  expect(width(0)).toBe(`lineWidth=${EDGE_ART.heavy.wide}`);
  expect(width(1)).toBe(`lineWidth=${EDGE_ART.deep.wide}`);
});
