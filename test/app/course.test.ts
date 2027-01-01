import { expect, it } from "vitest";
import { chartClick } from "../../src/app/course";
import { toScreen, viewFor } from "../../src/render/camera";
import { drawCourses, drawRoutes } from "../../src/render/captains";
import { watersOf } from "../../src/sim/depths";
import { embark, obey } from "../../src/sim/game";
import type { Vec } from "../../src/sim/geometry";
import { islandById } from "../../src/sim/world";
import { fakeCanvas } from "../helpers/canvas";
import { alongside, command } from "../helpers/captains";
import { commission } from "../helpers/routes";

it("only plots a course after selecting a ship, using the panned chart's scale", () => {
  const game = embark("Compass");
  const camera = viewFor({ x: game.ship.x - 100, y: game.ship.y + 40 }, 0.4, 0, 1200, 720);
  const click = (x: number, y: number, id?: number | null, count = 1) =>
    chartClick(game, camera, game.ship, [], { x, y }, id, count);
  expect(click(720, 300)).toBeNull();
  expect(click(640, 344)).toEqual({ type: "select", id: null });
  const to = { x: game.ship.x + 200, y: game.ship.y - 110 };
  expect(click(720, 300, null)).toEqual({ type: "course", id: null, to, speed: 1 });
  expect(click(720, 300, null, 2)).toEqual({ type: "course", id: null, to, speed: 2 });
});

it("selects a captain by the boat in sight or the actual harbour mark, including shared chart marks", () => {
  const game = embark("Fleet");
  const first = commission(game, game.home);
  const second = commission(game, game.home);
  const escort = command(game);
  const boat = alongside(game, escort, 110, -140);
  const camera = viewFor(game.ship, 0.62, 0, 1280, 800);
  const home = islandById(game.world, game.home);
  const at = toScreen(camera, home);
  expect(
    chartClick(game, camera, game.ship, [boat], toScreen(camera, boat.ship), first.id, 1),
  ).toEqual({ type: "select", id: escort.id });
  expect(
    chartClick(game, camera, game.ship, [boat], { x: at.x, y: at.y + 49 }, undefined, 1),
  ).toEqual({ type: "select", id: second.id });
  const map = viewFor(game.ship, 0.62, 1, 1280, 800);
  const port = toScreen(map, home);
  const shared = { x: port.x, y: port.y + 17 };
  expect(chartClick(game, map, game.ship, [], shared, undefined, 1)).toEqual({
    type: "select",
    id: first.id,
  });
  expect(chartClick(game, map, game.ship, [], shared, first.id, 1)).toEqual({
    type: "select",
    id: second.id,
  });
});

it("does not direct a ship outside the starting sea", () => {
  const game = embark("Compass");
  const home = islandById(game.world, game.home);
  const far = game.world.islands.find((i) => i.region !== home.region);
  if (!far) throw Error("No distant island");
  const map = viewFor(game.ship, 0.62, 1, 1280, 800);
  expect(chartClick(game, map, game.ship, [], toScreen(map, far), null, 1)).toEqual({
    type: "outside",
  });
});

it("keeps the destination visible when its captain sails off the edge of the chart", () => {
  const game = embark("Returning");
  const offset = { x: game.ship.x - 1800, y: game.ship.y };
  const camera = viewFor(offset, 0.62, 0, 1280, 800);
  const captain = commission(
    game,
    game.home,
    { course: { x: offset.x - 100, y: offset.y - 100, speed: 1 } },
    { x: game.ship.x + 1800 },
  );
  const { ctx, log } = fakeCanvas();
  drawCourses(ctx, game, camera, game.ship, [], captain.id);
  expect(log.some((s) => s.startsWith("arc(578,338,7,"))).toBe(true);
});

it("draws the whole circuit including its return, sharing legs with existing orders", () => {
  const game = embark("Freight");
  const camera = viewFor(game.ship, 0.62, 1, 1280, 800);
  const [b, c] = game.world.islands.filter((i) => i.id !== game.home);
  if (!b || !c) throw Error("Two ports needed");
  const captain = commission(game, game.home);
  const ink = () => {
    const { ctx, log } = fakeCanvas();
    drawRoutes(ctx, game, camera);
    return log;
  };
  const run = { kind: "supply", from: game.home, to: b.id } as const;
  captain.order = run;
  const single = ink();
  captain.order = {
    ...run,
    stops: [b, c].map((i) => ({ island: i.id, good: "provisions", amount: 3, target: false })),
  };
  const all = ink();
  expect(all.length).toBeGreaterThan(single.length * 2);
  captain.order = run;
  commission(game, b.id, { order: { kind: "supply", from: b.id, to: c.id } });
  commission(game, c.id, { order: { kind: "supply", from: game.home, to: c.id } });
  expect(ink()).toEqual(all);
});

it("can select a stranded ship away from home and plot its way back to the nearest shelf", () => {
  const g = embark("shelter");
  const leg = watersOf(g.world).crossings[1];
  if (!leg) throw Error("missing crossing");
  const at = (t: number) => ({
    x: leg.start.x + (leg.end.x - leg.start.x) * t,
    y: leg.start.y + (leg.end.y - leg.start.y) * t,
  });
  Object.assign(g.ship, at(0.05), { anchored: false });
  const camera = viewFor(g.ship, 0.1, 0, 1200, 720);
  const click = (point: Vec, selected?: null) =>
    chartClick(g, camera, g.ship, [], toScreen(camera, point), selected, 2);
  const startingHull = g.ship.kind;
  g.ship.kind = "frigate";
  expect(click(g.ship)).toBeNull();
  g.ship.kind = startingHull;
  expect(click(g.ship)).toEqual({ type: "select", id: null });
  const order = click(at(-0.01), null);
  if (order?.type !== "course") throw Error("No way out");
  expect(obey(g, order)).toEqual([]);
  expect(g.course).toBeDefined();
  expect(obey(g, { ...order, to: leg.to })).toEqual([{ type: "refused", why: "too-deep" }]);
});
