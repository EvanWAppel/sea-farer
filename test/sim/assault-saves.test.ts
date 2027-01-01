import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";
import { expect, it } from "vitest";
import { embark, type Game, step } from "../../src/sim/game";
import { callOffAssault } from "../../src/sim/raids";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import type { Boat } from "../../src/sim/state";
import { commission } from "../helpers/routes";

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

/** One of those fights, with a captain's ship alongside. */
function withCaptain(seed: number) {
  const { game: old } = Object.values<{ game: Game }>(fights)[0] as { game: Game };
  const game = structuredClone(old);
  const sent = game.boats.find((b) => b.kind === "militia");
  if (!sent) throw Error("no militia");
  game.captains = [];
  const captain = commission(game, game.home, { called: "Sea Glass", id: 1 });
  const id = Math.max(...game.boats.map((b) => b.id)) + 1;
  const boat: Boat = { ...structuredClone(sent), id, kind: "trader", captain: captain.id };
  boat.ship = structuredClone(captain.ship);
  game.boats.push(boat);
  const you = game.battle?.fighters.find((f) => f.side === "you");
  if (!game.battle || !you) throw Error("no fight");
  game.battle.fighters.push({ ...structuredClone(you), boat: boat.id });
  game.rng = { ...embark(`luck ${seed}`).rng };
  return { game, mine: game.battle.fighters.at(-1) as typeof you };
}

it.each([null, "struck"] as const)("loses no captain by calling a fight off (%s)", (out) => {
  for (let seed = 0; seed < 20; seed++) {
    const { game, mine } = withCaptain(seed);
    mine.out = out;
    expect(callOffAssault(game)).toBe(true);
    expect(game.captains.map((c) => c.called)).toEqual(["Sea Glass"]);
  }
});

it("calls it off when the island's boat has been dealt with and another still waits", () => {
  const { game } = withCaptain(0);
  const { battle } = game;
  const sent = game.boats.find((b) => b.kind === "militia");
  const theirs = battle?.fighters.find((f) => f.boat === sent?.id);
  if (!battle || !sent || !theirs) throw Error("no militia");
  sent.kind = "trader";
  theirs.out = "struck";
  expect(callOffAssault(structuredClone(game))).toBe(false);
  battle.stage = "spoils";
  expect(callOffAssault(game)).toBe(true);
  expect(game.battle).toBeNull();
});
