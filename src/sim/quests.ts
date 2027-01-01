import { storyOn } from "./claiming";
import { resultOf, unfinished, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import type { Game } from "./state";
import { shoppingAfterForce } from "./ur-people";
import type { Island } from "./world";

export type Quest = "open" | "done";

/**
 * Whether somebody on an island still wants something settled, or has had it settled. Null where
 * nobody asks, or where they won't until something else has happened. It goes by how far the story
 * has got and never by where the ship is, so a mark doesn't vanish on the way to it.
 */
export function questOn(game: Game, land: Island): Quest | null {
  const sea = written(game.world, land.region);
  if (!sea) return null;
  const own = sea.quest?.(game, land.name);
  if (own !== undefined) return own;
  const { claims } = game;
  const conflict = claims.conflicts.find((c) => c.island === land.id);
  if (conflict?.result === null) return "open";
  const story = storyOn(game.world, land.id);
  if (!story || !("steps" in story)) return conflict ? "done" : null;
  const entry = claims.problems.find((p) => p.island === land.id);
  const pending = entry && unfinished(game, land.id);
  if (pending) return pending.waiting ? null : "open";
  const shut = entry?.claimed && !story.keepAsking && !shoppingAfterForce(game, land);
  if (entry?.step === null || shut) return "done";
  const step = entry?.step ?? 0;
  if (sea.canOffer?.(game, land.id, step, seaTools()) ?? true) return "open";
  // Once begun it stays open, wherever its next step has to be done, until the sea is settled without it.
  if (step > 0 && !(entry?.claimed && resultOf(game, sea) !== null)) return "open";
  return entry?.claimed ? "done" : null;
}
