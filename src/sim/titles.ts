import { TITLES } from "../content/levels";
import { levelOf } from "./experience";
import { canBeHeld } from "./holdings";
import type { Game } from "./state";

export function titleAt(level: number): string {
  const index = Math.floor((level - 1) / TITLES.levels);
  return TITLES.ranks[Math.min(index, TITLES.ranks.length - 1)] ?? TITLES.ranks[0];
}

export function playerTitle(game: Game): string {
  // A power goes out of play when it loses its final domain.
  if (!game.domains.length) {
    const held = new Set(game.holdings.map((h) => h.island));
    if (game.world.islands.every((i) => !canBeHeld(game, i) || held.has(i.id)))
      return TITLES.conquest;
  }
  return titleAt(levelOf(game));
}
