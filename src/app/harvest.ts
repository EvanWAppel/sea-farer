import { HARVEST_ORDER as WORDS } from "../content/harvest";
import { SITE_KINDS } from "../content/sites";
import { roomToGather, siteById } from "../sim/sites";
import type { Captain, Game } from "../sim/state";

export function harvestStatus(game: Game, captain?: Captain) {
  const { course } = captain ?? game;
  if (!course?.harvest) return null;
  const site = siteById(game.world, course.harvest.site);
  const { good, name } = SITE_KINDS[site.kind];
  const status = !course.arrived
    ? WORDS.sailing
    : site.shutUntil !== null
      ? WORDS.shut
      : roomToGather(game, good, captain) < 1
        ? WORDS.full
        : site.stock < 1
          ? WORDS.waiting
          : WORDS.working;
  return [status, name].join(" · ");
}
