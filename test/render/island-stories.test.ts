import { expect, it } from "vitest";
import { hamlet } from "../../src/render/hamlets";
import { drawRunoff, runoffAt } from "../../src/render/runoff";
import { embark } from "../../src/sim/game";
import { ticksIn } from "../../src/sim/state";
import { fakeCanvas } from "../helpers/canvas";

it("washes the water off the known coal island only", () => {
  const game = embark("water");
  const mine = game.world.islands.find((i) => i.name === "Lignite Mountain");
  if (!mine) throw Error("Missing mine");
  mine.seen = false;
  expect(runoffAt(mine)).toBe(false);
  for (const i of game.world.islands) i.seen = true;
  expect(game.world.islands.filter(runoffAt).map((i) => i.id)).toEqual([mine.id]);
});

it("gives Lewis a solitary tree and the Docent a monument in place of the grove", () => {
  const game = embark("hillside");
  for (const i of game.world.islands) i.seen = true;
  const at = (name: string) => {
    const island = game.world.islands.find((i) => i.name === name);
    if (!island) throw Error(name);
    return hamlet(game, island);
  };
  expect(at("Island of the Old Man")?.solitary).toBe(true);
  expect(at("Monument Island")).toBeNull();
  expect(at("Birch Landing")?.solitary).toBe(false);
});

it("shows the stump by night and the same tree the next morning without giving extra timber", () => {
  const game = embark("return");
  const island = game.world.islands.find((i) => i.name === "Island of the Old Man");
  if (!island) throw Error("No tree");
  island.seen = true;
  const before = structuredClone(game.world.sites);
  for (const [day, felled] of [
    [0, false],
    [0.8, true],
    [1, false],
    [1.8, true],
  ] as const) {
    game.tick = ticksIn(day);
    expect(hamlet(game, island)?.felled).toBe(felled);
  }
  expect(game.world.sites).toEqual(before);
});

it("keeps each mine plume in the same place on redraw and leaves the game alone", () => {
  const game = embark("sludge");
  const mine = game.world.islands.find((i) => i.name === "Lignite Mountain");
  if (!mine) throw Error("No mine");
  const before = structuredClone(mine);
  const draw = () => {
    const { ctx, log } = fakeCanvas();
    drawRunoff(ctx, mine);
    return log;
  };
  const picture = draw();
  expect(picture.filter((op) => op.startsWith("rotate(")).length).toBeGreaterThan(1);
  expect(draw()).toEqual(picture);
  expect(mine).toEqual(before);
});
