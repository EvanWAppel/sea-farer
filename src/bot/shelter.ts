import type { Command, Game } from "../sim/game";
import { anchorOf } from "../sim/handling";
import { canAnchor } from "../sim/sailing";
import { isHeld } from "../sim/state";
import { stormOn } from "../sim/storm";

/**
 * What a bot does about a storm, by the same warning a player gets: it stops where it is and goes on
 * after. Whatever else it was going to do at anchor, it does.
 */
export function shelter(game: Game, orders: Command[]): Command[] {
  const { ship, world, boats } = game;
  if (isHeld(game) || !stormOn(game)) return orders;
  // Anybody after it is worse than the weather.
  if (boats.some((b) => b.mood === "chasing")) return orders;
  if (ship.anchored) return orders.filter((o) => o.type !== "sail" && o.type !== "rudder");
  return canAnchor(world, ship, anchorOf(game)) ? [{ type: "anchor", down: true }] : orders;
}
