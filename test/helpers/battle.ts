import type { BoatKind } from "../../src/content/boats";
import { noGoods } from "../../src/sim/cargo";
import type { Facing, Hex } from "../../src/sim/hex";
import type { Ship } from "../../src/sim/sailing";
import type { Battle, Boat, Fighter, Game } from "../../src/sim/state";
import { gameAt, openSea } from "./game";

const EMPTY = openSea(gameAt({ x: 3000, y: 0 }));

/** A game with the player's ship and one other boat within hail, out on the open sea. */
export function meetAtSea(mine: Partial<Ship> = {}, theirs: Partial<Ship> = {}): Game {
  const game = structuredClone(EMPTY);
  Object.assign(game.ship, { gear: ["muskets"], ...mine });
  addBoat(game, theirs);
  return game;
}

export function addBoat(game: Game, theirs: Partial<Ship> = {}, kind: BoatKind = "pirate"): Boat {
  const boat: Boat = {
    id: game.nextBoat++,
    kind,
    name: "The Other Tuesday",
    ship: { ...game.ship, x: 3150, hold: noGoods(), xp: 0, gear: ["muskets"], ...theirs },
    coin: 25,
    bound: null,
    mood: "sailing",
    shy: 0,
  };
  game.boats.push(boat);
  return boat;
}

/** Where a fighter starts in a set position, for whoever's turn it is to move from. */
export interface Post {
  at: Hex;
  facing: Facing;
}

/** Put the player and the first boat in set places on open water. The wind blows east, hard. */
export function setBattle(game: Game, you: Post, them: Post, more: Partial<Battle> = {}): Battle {
  const boat = game.boats[0];
  if (!boat) throw new Error("nobody to fight");
  const battle: Battle = {
    land: [],
    wind: { to: 0, strength: 1 },
    drift: null,
    fighters: [fighterFor(game, null, you), fighterFor(game, boat, them)],
    turn: 0,
    round: 1,
    stage: "fight",
    log: [],
    ...more,
  };
  game.battle = battle;
  return battle;
}

export function fighterFor(game: Game, boat: Boat | null, { at, facing }: Post): Fighter {
  return {
    side: boat ? "them" : "you",
    boat: boat?.id ?? null,
    at,
    facing,
    moves: 4,
    most: 4,
    acted: false,
    target: "ship",
    braced: false,
    began: (boat?.ship ?? game.ship).hands,
    out: null,
  };
}

export const hex = (q: number, r: number): Hex => ({ q, r });
