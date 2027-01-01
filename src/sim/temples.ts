import { UR_GAMESH } from "../content/ur-gamesh";
import { SEA_PERKS } from "../content/ur-story";
import { landOf } from "./regions";
import type { Game } from "./state";
import type { World } from "./world";

/** Every island in Ur-Gamesh was built with one. */
export const hasTemple = (world: World, island: number): boolean =>
  world.regions[landOf({ world }, island).region]?.name === UR_GAMESH;

export const isBurned = ({ claims }: Pick<Game, "claims">, island: number): boolean =>
  claims.burned.includes(island);

export const templeStands = (game: Game, island: number): boolean =>
  hasTemple(game.world, island) && !isBurned(game, island);

export function burnTemple(game: Game, island: number): void {
  if (!hasTemple(game.world, island)) throw new Error(`no temple on island ${island}`);
  if (!isBurned(game, island)) game.claims.burned.push(island);
}

export function ending(game: Game) {
  const result = game.claims.conflicts.find((c) => hasTemple(game.world, c.island))?.result;
  return result === "burned" || result === "kept" ? result : null;
}

export function seaPerk(game: Game) {
  const result = ending(game);
  return result ? SEA_PERKS[result] : null;
}
