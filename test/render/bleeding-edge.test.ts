import { afterEach, expect, it, vi } from "vitest";
import { NEON } from "../../src/content/neon";
import { bleedingEdge, EDGE, MARKET } from "../../src/content/seas/bleeding-edge";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => {
  setLook(USUAL_LOOK);
  vi.unstubAllGlobals();
});
it("lights the night market, both signs and the rail, never a neighbouring sea", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("Flicker");
  game.neon.islands = [];
  const island = game.world.islands.find((i) => i.name === "Flicker");
  if (!island) throw Error("Flicker");
  island.seen = true;
  const art = prepareChart(game.world);
  const paint = (at = island) => {
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      game,
      ship: game.ship,
      boats: [],
      camera: viewFor(at, 0.7, 0, 1280, 900),
      wake: [],
      dpr: 1,
    });
    return log;
  };
  const here = paint();
  expect(here).toContain("fillStyle=#090919");
  expect(here).toContain("strokeStyle=#5dfbff");
  expect(here.some((op) => op.startsWith(`fillText(${NEON.sign},`))).toBe(true);
  const colours = here.filter((op) => op.startsWith("fillStyle=#")).map((op) => op.slice(10));
  for (const c of EDGE.letters) expect(colours).toContain(c);
  expect(new Set(EDGE.letters).size).toBe(EDGE.graffiti.replace(" ", "").length);
  const other = game.world.islands.find((i) => i.region === island.region && i.name !== "Flicker");
  if (!other) throw Error("no other island");
  other.seen = true;
  game.neon.islands = [other.id];
  const memory = blankSea();
  memory.facts.rail = true;
  game.seas[MARKET] = memory;
  expect(paint().includes(`strokeStyle=${EDGE.art.metal}`)).toBe(true);
  // Both islands fit the same view. Only Flicker can light the sign.
  expect(paint(other).filter((op) => op.startsWith(`fillText(${NEON.sign},`))).toHaveLength(1);
  island.seen = false;
  expect(paint(other).some((op) => op.startsWith(`fillText(${NEON.sign},`))).toBe(false);
  const home = paint(game.world.islands[game.home]);
  expect(home).not.toContain("strokeStyle=#5dfbff");
  expect(home).not.toContain("fillStyle=#090919");
  expect(game.world.regions[island.region]?.name).toBe(MARKET);
});
it("has a legible nameplate", () => {
  const luminance = (colour: string) =>
    [0.2126, 0.7152, 0.0722].reduce((total, w, n) => {
      const v = Number.parseInt(colour.slice(2 * n + 1, 2 * n + 3), 16) / 255;
      return total + w * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    }, 0);
  const colours = bleedingEdge.colours;
  if (!colours) throw Error("no plate");
  expect(
    (luminance(colours.words) + 0.05) / (luminance(colours.plate) + 0.05),
  ).toBeGreaterThanOrEqual(4.5);
});
