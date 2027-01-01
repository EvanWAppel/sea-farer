import { afterEach, expect, it, vi } from "vitest";
import { viewFor } from "../../src/render/camera";
import { drawChart, prepareChart } from "../../src/render/chart";
import { setLook, USUAL_LOOK } from "../../src/render/ink";
import { frontsIn } from "../../src/render/weather";
import { embark } from "../../src/sim/game";
import { blankSea } from "../../src/sim/sea-memory";
import { ticksIn } from "../../src/sim/state";
import { FakePath, fakeCanvas } from "../helpers/canvas";

afterEach(() => {
  vi.unstubAllGlobals();
  setLook(USUAL_LOOK);
});
it("ties lot tickets to unvisited islands in Finders Keepers alone", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("government"),
    art = prepareChart(game.world);
  const chart = (name: string) => {
    const at = game.world.islands.find((i) => i.name === name);
    if (!at) throw Error(name);
    const { ctx, log } = fakeCanvas();
    drawChart(ctx, art, {
      camera: viewFor(at, 0.8, 0, 1280, 800),
      game,
      ship: game.ship,
      boats: [],
      wake: [],
      dpr: 1,
    });
    return log.join(" ");
  };
  expect(chart("Blink")).toContain("LOT");
  expect(chart("Going Going")).toContain("LOT 88. FREE FRUNKLE. (Not free. See desk.)");
  expect(chart("Arcadia")).not.toContain("LOT 88");
});

it("shows the moving port and the swapped belongings with no shimmer at reduced motion", () => {
  vi.stubGlobal("Path2D", FakePath);
  setLook({ text: 2, still: true });
  const game = embark("sheet");
  const at = game.world.islands.find((i) => i.name === "Going Concern");
  if (!at) throw Error("port");
  game.region = at.region;
  game.seas["Finders Keepers"] = { ...blankSea(), pressed: true, seen: true };
  const art = prepareChart(game.world);
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, art, {
    camera: viewFor(at, 0.8, 0, 1280, 800),
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  expect(log.some((s) => s.includes("Going Concern"))).toBe(true);
  expect(log.some((s) => s.includes("Cook"))).toBe(true);
});
it("replaces storm rain with receipts until the clouds come back", () => {
  const g = embark("weather");
  const at = g.world.regions.find((r) => r.name === "Finders Keepers");
  if (!at) throw Error("sea");
  g.sky.systems = [
    {
      kind: "storm",
      id: 1,
      since: 0,
      until: ticksIn(1),
      reach: 1500,
      x: at.x,
      y: at.y,
      told: true,
      ridden: 0,
      strength: 2,
    },
  ];
  const fronts = () => frontsIn(g, viewFor(at, 0.8, 0, 1280, 800));
  expect(fronts()[0]).toMatchObject({ receipts: true, strength: 2 });
  g.seas[at.name] = { ...blankSea(), facts: { end: "found" } };
  expect(fronts()[0]).not.toHaveProperty("receipts");
});
it("ties Lot 12 to the ship until delivery", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("shade");
  const at = game.world.islands.find((i) => i.name === "Dry");
  if (!at) throw Error("Dry");
  Object.assign(game.ship, { x: at.x, y: at.y });
  game.claims.things.push("Lot 12");
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(at, 0.8, 0, 1280, 800),
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  expect(log.join(" ")).toContain("Lot 12");
});
it("paints an approaching spiked barge with its account beside the ship", () => {
  vi.stubGlobal("Path2D", FakePath);
  const game = embark("barge");
  const at = game.world.regions.find((r) => r.name === "Finders Keepers");
  if (!at) throw Error("region");
  game.region = at.id;
  Object.assign(game.ship, { x: at.x, y: at.y });
  game.seas[at.name] = { ...blankSea(), facts: { raid: true } };
  const { ctx, log } = fakeCanvas();
  drawChart(ctx, prepareChart(game.world), {
    camera: viewFor(at, 0.8, 0, 1280, 800),
    game,
    ship: game.ship,
    boats: [],
    wake: [],
    dpr: 1,
  });
  expect(log.some((l) => l.includes("Final Demand"))).toBe(true);
  expect(log.some((l) => l.includes("Balance:"))).toBe(true);
});
