import { expect, it } from "vitest";
import { shelter } from "../../src/bot/shelter";
import { DISC } from "../../src/content/tuning";
import type { Command, Game } from "../../src/sim/game";
import { gameAt, openSea } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const SAIL: Command[] = [
  { type: "sail", set: 2 },
  { type: "rudder", to: 1 },
];
const stormy = (): Game => {
  const game = openSea(gameAt({ x: 0, y: 2000 }));
  addWeather(game);
  return game;
};

it("a bot goes on as it was with no storm about, or with one that isn't coming", () => {
  const game = stormy();
  Object.assign(game.sky.systems[0] ?? {}, { x: 9000 });
  expect(shelter(game, SAIL)).toBe(SAIL);
});

it("anchors in a storm, and does whatever else it was going to there", () => {
  const game = stormy();
  expect(shelter(game, SAIL)).toEqual([{ type: "anchor", down: true }]);
  game.ship.anchored = true;
  const patch: Command = { type: "patch" };
  expect(shelter(game, [...SAIL, patch])).toEqual([patch]);
});

it("doesn't stop for a storm with somebody after it, or where no anchor holds", () => {
  const game = stormy();
  const ship = structuredClone(game.ship);
  const usual = { name: "Late Heron", coin: 9, bound: null, shy: 0 };
  game.boats = [{ id: 1, kind: "pirate", ship, mood: "chasing", ...usual }];
  expect(shelter(game, SAIL)).toBe(SAIL);
  game.boats = [];
  Object.assign(game.ship, { x: DISC.radius - 800, y: 0 });
  Object.assign(game.sky.systems[0] ?? {}, { x: DISC.radius - 800, y: 0 });
  expect(shelter(game, SAIL)).toBe(SAIL);
});
