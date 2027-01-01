import { AROUND } from "../content/text";
import type { Vec } from "../sim/geometry";
import type { Game } from "../sim/state";
import { bearing, outOfReach } from "./words";

/** A ship is about this long on the chart, and distances are told in those. */
const LENGTH = 33;
/** How many islands to name, and how many boats. */
const MOST = { islands: 3, boats: 3 };
/** A boat further off than this isn't on the screen either. */
const BOATS = 1000;

/**
 * What the chart shows around the ship, for whoever can't see it: the course to the nearest islands and
 * boats, as the compass has it, and how far off they are. Only what the player has seen.
 */
export function aroundShip(game: Game): string {
  const { ship, world, boats } = game;
  const from = (name: string, at: Vec, reach = 0) => {
    const [x, y] = [at.x - ship.x, at.y - ship.y];
    return { name, at, to: bearing(Math.atan2(y, x)), off: Math.max(0, Math.hypot(x, y) - reach) };
  };
  const nearest = (some: ReturnType<typeof from>[], most: number, land = false) =>
    some
      .sort((a, b) => a.off - b.off)
      .slice(0, most)
      .map(({ name, to, off, at }) =>
        AROUND.at(name, to, Math.round(off / LENGTH), land ? outOfReach(game, at) : null),
      );
  const islands = world.islands.filter((i) => i.seen).map((i) => from(i.name, i, i.reach));
  const sails = boats.map((b) => from(b.name, b.ship)).filter((b) => b.off < BOATS);
  const all = [...nearest(sails, MOST.boats), ...nearest(islands, MOST.islands, true)];
  return AROUND.chart(all.length > 0 ? all : [AROUND.nothing]);
}
