import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it } from "vitest";
import { step } from "../../src/sim/game";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";

// Written by f12bf057 (origin/main, v25) just after attacking each island. Every one of them has
// since been given a story, or is in a sea where nobody fights.
const fights = JSON.parse(
  brotliDecompressSync(
    readFileSync(new URL("../fixtures/assault-v25.json.br", import.meta.url)),
  ).toString(),
);

it.each(Object.keys(fights))("calls off a fight for %s that can't be had any more", (name) => {
  const file = fights[name];
  expect(file.version).toBe(25);
  const old = file.game;
  const game = parseSave(JSON.stringify(file));
  expect(game.battle).toBeNull();
  expect(game.stake).toBeNull();
  expect(game.boats.some((b) => b.kind === "militia")).toBe(false);
  // Nobody has won, and nothing aboard has gone.
  expect(game.holdings.map((h) => h.island)).toEqual(
    old.holdings.map((h: { island: number }) => h.island),
  );
  expect(game.coin).toBe(old.coin);
  expect(game.losses).toBe(old.losses);
  expect(game.ship.hull).toBe(old.ship.hull);
  expect(game.ship.hold).toMatchObject(old.ship.hold);
  // The game goes on from there, and saves as any other does.
  for (let i = 0; i < 200; i++) step(game, []);
  const again = writeSave(game);
  expect(JSON.parse(again).version).toBe(SAVE_VERSION);
  expect(parseSave(again)).toEqual(game);
});
