import { DISC } from "../content/tuning";
import type { Command, Game } from "../sim/game";
import { canReturn, edgeRisk, sailToward } from "../sim/pilot";

/** Share of the way to the rim beyond which it makes for the middle, whatever it was making for. */
const WARY = 0.84;
/** How much farther out it would have to be able to get back from, before it weighs anchor there. */
const LULL = 1.02;

/**
 * What to do about the edge of the world, by the same warnings a player gets, or null if it is far
 * enough off. Turn back while the ship still can, anchor when it can't, and wait for a better wind.
 */
export function heed(game: Game): Command[] | null {
  const { ship } = game;
  const risk = edgeRisk(game);
  const isFarOut = Math.hypot(ship.x, ship.y) > DISC.radius * WARY;
  if (risk === "none" && !isFarOut) return null;
  // A lull isn't enough: every false start ends a little farther out.
  if (ship.anchored)
    return risk === "none" && canReturn(game, { x: ship.x * LULL, y: ship.y * LULL }) ? null : [];
  if (risk === "stuck" || risk === "last") return [{ type: "anchor", down: true }];
  return sailToward(game, { x: 0, y: 0 });
}
