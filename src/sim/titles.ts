import type { Gender } from "../content/gender";
import { TITLES } from "../content/levels";
import { levelOf } from "./experience";
import { canBeHeld } from "./holdings";
import type { Game } from "./state";

export function titleAt(level: number, gender: Gender): string {
  const index = Math.floor((level - 1) / TITLES.levels);
  const rank = TITLES.ranks[Math.min(index, TITLES.ranks.length - 1)] ?? TITLES.ranks[0];
  return typeof rank === "string" ? rank : rank[gender];
}

export function playerTitle(game: Game): string {
  // A power goes out of play when it loses its final domain.
  if (!game.domains.length) {
    const held = new Set(game.holdings.map((h) => h.island));
    if (game.world.islands.every((i) => !canBeHeld(game, i) || held.has(i.id)))
      return TITLES.conquest[game.gender];
  }
  return titleAt(levelOf(game), game.gender);
}
