import { TRAFFIC } from "../content/boats";
import { GATHERERS } from "../content/ur-dangers";
import { UR_CONTACTS } from "../content/ur-gamesh";
import { dist } from "./geometry";
import { type Boat, type Game, isHeld } from "./state";
import { isArmed } from "./strength";
import { inUr } from "./temples";

export const settledGamesh = (game: Game) =>
  game.claims.conflicts.some(
    (c) =>
      (c.result === "kept" || c.result === "burned") &&
      game.world.islands.some((i) => i.id === c.island && i.name === UR_CONTACTS[0].island),
  );

export const hunting = (game: Game) => inUr(game.world, game.ship) && !settledGamesh(game);

export function standDownGatherers(game: Game) {
  if (game.boats.some((b) => b.kind === "gatherer") && !hunting(game))
    game.boats = game.boats.filter((b) => b.kind !== "gatherer");
}

/** Take an unescorted trader if there is one close by. Fleet battles stay with their commanders. */
export function easyPrey(game: Game, hunter: Boat) {
  if (isHeld(game) || hunter.shy > game.tick) return null;
  const prey = game.boats.find(
    (b) =>
      b.kind === "trader" &&
      b.fleet === undefined &&
      b.captain === undefined &&
      !b.ship.anchored &&
      !isArmed(b.ship) &&
      dist(hunter.ship, b.ship) <= GATHERERS.preyRange &&
      inUr(game.world, b.ship),
  );
  if (!prey) return null;
  if (dist(hunter.ship, prey.ship) > TRAFFIC.hail) return prey.ship;
  game.boats = game.boats.filter((b) => b !== prey);
  return null;
}
