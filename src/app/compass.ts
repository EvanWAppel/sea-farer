import { FOLLOWER } from "../content/rim";
import { calmAt, isFond } from "../sim/beasts";
import { dist } from "../sim/geometry";
import { inPort } from "../sim/port";
import { bandOrHub } from "../sim/regions";
import { moodOf, siteById } from "../sim/sites";
import type { Game } from "../sim/state";

/** Interference right here, at the flagship. Another ship’s trouble has its own alert. */
export function compassTrouble(game: Game): boolean {
  const { world, ship, work } = game;
  if (work) {
    const site = siteById(world, work.site);
    if (site.shutUntil === null && moodOf(site, game) === 2) return true;
  }
  if (world.hazards.some((hazard) => hazard.held !== null) || calmAt(game, ship) < 1) return true;
  const region = world.regions[game.region];
  return game.beasts.some(
    (beast) =>
      beast.kind === "follower" &&
      !isFond(beast) &&
      (!region || bandOrHub(region) !== "easy") &&
      ship.hold.provisions >= FOLLOWER.stays &&
      game.tick < beast.until &&
      dist(beast, ship) <= FOLLOWER.near &&
      !inPort(game),
  );
}
