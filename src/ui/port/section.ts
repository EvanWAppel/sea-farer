import type { Command, Game } from "../../sim/game";

/** What every part of a port needs: the game, and a way to give an order and see it at once. */
export interface Section {
  game: Game;
  order: (command: Command) => void;
}

export const EVERYTHING = Number.MAX_SAFE_INTEGER;
