import { storyOn } from "./claiming";
import { unfinished, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import type { Game } from "./state";
import { shoppingAfterForce } from "./ur-people";
import type { Island } from "./world";

export type Quest = "open" | "done";

/**
 * Whether somebody on an island still wants something settled, or has had it settled. Null where
 * nobody asks, or where they won't until something else has happened.
 */
export function questOn(game: Game, land: Island): Quest | null {
  const sea = written(game.world, land.region);
  if (!sea) return null;
  const { claims } = game;
  const conflict = claims.conflicts.find((c) => c.island === land.id);
  if (conflict?.result === null) return "open";
  const story = storyOn(game.world, land.id);
  if (!story || !("steps" in story)) return conflict ? "done" : null;
  const entry = claims.problems.find((p) => p.island === land.id);
  const pending = entry && unfinished(game, land.id);
  if (pending && !pending.waiting) return "open";
  const shut = entry?.claimed && !story.keepAsking && !shoppingAfterForce(game, land);
  if (entry?.step === null || shut) return "done";
  const offered = sea.canOffer?.(game, land.id, entry?.step ?? 0, seaTools()) ?? true;
  return offered ? "open" : null;
}
