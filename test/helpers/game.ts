import { type Command, type Game, type GameEvent, newGame, step } from "../../src/sim/game";
import type { Vec } from "../../src/sim/geometry";

/** A game with the ship lifted out of harbour into open water, sails furled. */
export function gameAt(pos: Vec, heading = 0, seed = "test"): Game {
  const game = newGame(seed);
  Object.assign(game.ship, { ...pos, heading, speed: 0, turn: 0, sail: 0, anchored: false });
  return game;
}

/** Remove the land, for tests about wind and water only. */
export function openSea(game: Game): Game {
  game.world.islands = game.world.islands.filter((i) => i.id === game.home);
  const home = game.world.islands[0];
  if (home) Object.assign(home, { x: -3000, y: -3000 });
  return game;
}

export function run(game: Game, steps: number, commands: Command[] = []): GameEvent[] {
  const events = step(game, commands);
  for (let i = 1; i < steps; i++) events.push(...step(game, []));
  return events;
}
