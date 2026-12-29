import {
  a,
  HARBOUR_LEVELS,
  HARBOUR_SCREEN,
  HARBOUR_WORDS,
  type HarbourLevel,
  PICTURE_WORDS,
} from "../content/harbour";
import { BUILDINGS } from "../content/holdings";
import { barToImprove, improving, levelOf, nextLevel } from "../sim/harbour";
import { daysLeft } from "../sim/queue";
import type { Game, Holding } from "../sim/state";
import { officialName } from "./places";
import { listed } from "./words";

/** The home harbour's levels in words (T-H17): what a step brings, and what the screens say of it. */

/** What the log says when a level is finished. */
export function improvedLine(level: number): string {
  const reached = HARBOUR_LEVELS[level - 1];
  if (!reached) throw new Error(`no harbour level ${level}`);
  return HARBOUR_WORDS.improved(reached.name);
}

/**
 * What a level adds to the one before it, read from what the two are: richer sites, a market, a
 * bench more in the workshop (T-H22), a shipyard.
 */
export function bringsOf(was: HarbourLevel, next: HarbourLevel): string {
  const richer = Math.round((next.sites / was.sites - 1) * 100);
  const brought = [
    ...(richer > 0 ? [HARBOUR_SCREEN.sites(richer)] : []),
    ...(next.market && !was.market ? [HARBOUR_SCREEN.market] : []),
    ...(next.benches > was.benches ? [HARBOUR_SCREEN.bench(next.benches)] : []),
    ...(next.yard && !was.yard ? [HARBOUR_SCREEN.yard] : []),
  ];
  return brought.length > 0 ? HARBOUR_SCREEN.brings(listed(brought)) : "";
}

/** A few words beside the name of the harbour's page: what is going up, or that something could. */
export function harbourNote(game: Game): string | null {
  const next = nextLevel(game);
  const going = improving(game);
  if (next && going) return HARBOUR_SCREEN.note.ready(next.name, daysLeft(going));
  return barToImprove(game) === null ? HARBOUR_SCREEN.note.can : null;
}

/** What the picture of home shows, in words. */
export function homeInWords(game: Pick<Game, "harbour" | "jobs">): string {
  const going = improving(game) ? (nextLevel(game)?.name ?? null) : null;
  return PICTURE_WORDS.home(levelOf(game).name, going);
}

/** The same for an island of the player's. */
export function holdingInWords(game: Game, holding: Holding): string {
  const { island, buildings, building } = holding;
  const built = listed(buildings.map((id) => a(BUILDINGS[id].name)));
  const going = building ? a(BUILDINGS[building.id].name) : "";
  return PICTURE_WORDS.held(officialName(game, island), built, going);
}

/** And for somebody else's harbour. */
export const portInWords = (game: Game, island: number): string =>
  PICTURE_WORDS.port(officialName(game, island));
