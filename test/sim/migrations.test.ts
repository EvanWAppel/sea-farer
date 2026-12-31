import { expect, it, vi } from "vitest";
import { newGame } from "../../src/sim/game";
import { parseSave, SaveError, writeSave } from "../../src/sim/save";

vi.mock("../../src/sim/save-versions", () => ({
  SAVE_VERSION: 25,
  MIGRATIONS: {
    23: (game: { coin: number }) => ({ ...game, coin: game.coin + 1 }),
    24: (game: { coin: number }) => ({ ...game, coin: game.coin * 2 }),
  },
}));

it("runs each later step in order, starting with the file's version, before validation", () => {
  const game = newGame("steps");
  const file = JSON.parse(writeSave(game));
  const open = (version: number, coin: number) =>
    parseSave(JSON.stringify({ ...file, version, game: { ...game, coin } }));
  expect(open(23, 3).coin).toBe(8);
  expect(open(24, 3).coin).toBe(6);
  expect(open(25, 3).coin).toBe(3);
  expect(open(23, -1).coin).toBe(0);
  expect(() => open(23, -2)).toThrow(/damaged/);
  expect(() => open(22, 3)).toThrow(SaveError);
});
