import { SEA_CLAIMS } from "../content/claiming";
import { firstLanding } from "./claiming";
import { meetNeighbours } from "./powers";
import { collect } from "./queue";
import { remember } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { siteInReach, startWork } from "./sites";
import type { Game, GameEvent } from "./state";
import { atCoast } from "./world";

/** Once per flagship anchoring. Standing orders choose their own work site. */
export function landAtAnchor(game: Game, autoWork = true): GameEvent[] {
  const { ship } = game;
  meetNeighbours(game);
  const arrivals: GameEvent[] = [];
  const landing = game.world.islands.find((i) => atCoast(i, ship));
  if (landing)
    for (const sea of SEA_CLAIMS) {
      if (!sea.onAnchor) continue;
      if (
        game.world.regions[landing.region]?.name === sea.sea ||
        sea.rememberAt?.includes(landing.name)
      )
        remember(game, sea);
      if (game.seas[sea.sea]) arrivals.push(...(sea.onAnchor(game, landing.id, seaTools()) ?? []));
    }
  // Anchoring at a place to work means getting to work. What the queue has made is handed over
  // even if time is stopped, or it would look as if it were still waiting to be made.
  return [
    ...arrivals,
    ...collect(game),
    ...(autoWork && siteInReach(game)?.shutUntil === null && !firstLanding(game)
      ? startWork(game)
      : []),
  ];
}
