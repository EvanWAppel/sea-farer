import { expect, it } from "vitest";
import { drawNetwork } from "../../src/render/network";
import { link, tradeBoat } from "../../src/sim/network";

import { islandById } from "../../src/sim/world";
import { fakeCanvas } from "../helpers/canvas";
import { emptyIslands } from "../helpers/holdings";
import { archipelago } from "../helpers/routes";
import { hold } from "../helpers/upkeep";

it("draws every leg of a long chain without a label per island", () => {
  const { game } = archipelago(0);
  let last = game.home;
  for (const island of emptyIslands(game).slice(0, 40)) {
    hold(game, island.id);
    link(game, island.id, last);
    last = island.id;
  }
  const { ctx, log } = fakeCanvas();
  drawNetwork(ctx, game, { x: 0, y: 0, width: 800, height: 600, zoom: 0.001 });
  expect(log.filter((l) => l.startsWith("moveTo("))).toHaveLength(40);
  expect(log.some((l) => l.startsWith("fillText"))).toBe(false);
});

it("takes the same boat over a crossing and back without battle, damage or a fleet slot", () => {
  const { game, holdings } = archipelago(1);
  const [h] = holdings;
  if (!h) throw Error("Missing holding");
  const home = islandById(game.world, game.home);
  const start = islandById(game.world, h.island);
  expect(start.region).not.toBe(home.region);
  game.tick += 10;
  link(game, h.island, game.home);
  const before = structuredClone(game);
  const boat = tradeBoat(game, h);
  if (!boat) throw Error("Missing boat");
  expect(boat.x).toBeCloseTo(start.x);
  game.tick += boat.passage;
  expect(tradeBoat(game, h)).toMatchObject({ x: home.x, y: home.y });
  game.tick += boat.passage;
  expect(tradeBoat(game, h)).toEqual(boat);
  expect(game).toEqual({ ...before, tick: game.tick });
  expect(game.captains).toEqual([]);
});
