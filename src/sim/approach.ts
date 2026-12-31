import { LOCAL } from "../content/reasonable";
import { SITES } from "../content/tuning";
import { clearWaterNear } from "./field";
import { dist, type Vec } from "./geometry";
import { anchorOf } from "./handling";
import { sailorOf, steerFor } from "./pilot";
import { canAnchor, type Ship } from "./sailing";
import type { Site } from "./sites";
import type { Course, Game } from "./state";
import { islandById } from "./world";

/** A shore marker is on land. Aim out from it to let the pilot round a headland. */
export function siteBerth(game: Game, at: Vec, radius: number, site: Site): Vec {
  const island = site.island === null ? null : islandById(game.world, site.island);
  const angle = island
    ? Math.atan2(site.y - island.y, site.x - island.x)
    : Math.atan2(at.y - site.y, at.x - site.x);
  // Leave four hull radii on the seaward side for a tack past the mark.
  // The berth must also clear the four radii that clearWaterNear checks.
  const off = island ? Math.max(SITES.reach - 4 * radius, 4 * radius + 1) : 0;
  return clearWaterNear(game.world, site, radius, off, angle);
}

/** Take the first anchorage in reach of this specific site, even before the waypoint. */
export function approachSite(game: Game, ship: Ship, site: Site, course: Course): void {
  if (course.arrived && ship.anchored && dist(ship, site) <= SITES.reach) return;
  if (
    dist(ship, site) <= SITES.reach &&
    canAnchor(game.world, ship, ship === game.ship ? anchorOf(game) : 1)
  ) {
    Object.assign(ship, { sail: 0, speed: 0, rudder: 0, turn: 0, anchored: true });
    course.arrived = true;
    return;
  }
  delete course.arrived;
  if (!ship.anchored && ship.sail === course.speed && game.tick % LOCAL.interval !== 0) return;
  const { rudder } = steerFor(sailorOf(game, ship), course);
  Object.assign(ship, { sail: course.speed, rudder, anchored: false });
}
