import { reports, rules, words } from "../content/seas/the-united-words";
import { dist } from "../sim/geometry";
import { better } from "../sim/seas/the-united";
import type { Captain, Game } from "../sim/state";
import { atCoast, islandById } from "../sim/world";
export const official = (kind: keyof typeof reports = "well") =>
  [words.official, reports[kind]].join(" · ");
export const remote = (g: Game, id: number) =>
  better(g) && !atCoast(islandById(g.world, id), g.ship);
export function remoteShip(game: Game, captain: Captain) {
  if (!better(game)) return false;
  const boat = game.boats.find((b) => b.captain === captain.id);
  return boat ? dist(game.ship, boat.ship) > rules.reach : remote(game, captain.island);
}
