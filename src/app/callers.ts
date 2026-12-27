import { ON_ISLAND } from "../content/captain-words";
import { captainStrength } from "../sim/captains";
import { regionOf } from "../sim/regions";
import { isWatching } from "../sim/routes";
import type { Captain, Game } from "../sim/state";
import { placeName } from "./ships";
import { daysUntil } from "./words";

/** Captains as an island sees them: who calls there, and who sails round it. */

export const isSupplied = (game: Game, island: number): boolean =>
  game.captains.some(({ order }) => order?.kind === "supply" && order.to === island);

/** What a captain is to an island, in words, or null if nothing. */
function callerAt(game: Game, captain: Captain, island: number): string | null {
  const { name, order, leg } = captain;
  if (order?.kind === "supply" && order.to === island) {
    const next = leg && captain.island === island ? daysUntil(game, leg.lands) : null;
    return ON_ISLAND.brings(name, placeName(game, order.from), next);
  }
  if (order?.kind === "supply" && order.from === island)
    return ON_ISLAND.loads(name, placeName(game, order.to));
  const region = regionOf(game, island);
  if (order?.kind !== "patrol" || order.region !== region) return null;
  if (isWatching(game, captain, region)) return ON_ISLAND.patrols(name, captainStrength(captain));
  // Nobody who is in the region already is waiting for anything else.
  const isThere = !leg && regionOf(game, captain.island) === region;
  return (isThere ? ON_ISLAND.mending : ON_ISLAND.coming)(name);
}

export const callersAt = (game: Game, island: number): string[] =>
  game.captains.flatMap((captain) => callerAt(game, captain, island) ?? []);
