import { GOOD_IDS } from "../content/goods";
import { TRADE } from "../content/network";
import { dist } from "./geometry";
import { tradePaused } from "./sea-memory";
import { dayOff, ferry } from "./seas/blue-effects";
import { type Game, type GameEvent, type Holding, refuse, ticksIn } from "./state";
import { islandById } from "./world";

/** Every boat points one step nearer home. Exclude the island and all its descendants. */
export function linksFor(game: Game, island: number) {
  const parents = new Map(game.holdings.map((h) => [h.island, h.link]));
  if (!parents.has(island)) return [];
  const here = islandById(game.world, island);
  const reachesHome = (id: number) => {
    while (id !== game.home) {
      if (id === island) return false;
      const next = parents.get(id);
      if (next == null) return false;
      id = next;
    }
    return true;
  };
  return [game.home, ...parents.keys()]
    .filter(reachesHome)
    .map((id) => ({ island: id, distance: dist(here, islandById(game.world, id)) }))
    .sort((a, b) => a.distance - b.distance);
}

export function link(game: Game, island: number, to: number): GameEvent[] {
  const holding = game.holdings.find((h) => h.island === island);
  if (!holding || !linksFor(game, island).some((l) => l.island === to)) return refuse("not-now");
  holding.link = to;
  holding.linkedAt = game.tick;
  if (!tradePaused(game, island)) poolStores(game, holding);
  return [];
}

export function poolStores(game: Game, holding: Holding) {
  // Bringing existing goods together can exceed a limit. Only new production waits.
  for (const good of GOOD_IDS) {
    game.stores[good] += holding.stores[good];
    holding.stores[good] = 0;
  }
}

/** The boat belongs to its island. Its passage is for the chart alone. */
export function tradeBoat(game: Game, h: Holding) {
  if (
    dayOff(game) ||
    ferry(game, h.island) ||
    tradePaused(game, h.island) ||
    h.link === null ||
    h.linkedAt === null
  )
    return null;
  const a = islandById(game.world, h.island);
  const b = islandById(game.world, h.link);
  const passage = Math.max(1, Math.round(ticksIn(dist(a, b) / TRADE.perDay)));
  const elapsed = (game.tick - h.linkedAt) % (passage * 2);
  const t = elapsed <= passage ? elapsed / passage : (2 * passage - elapsed) / passage;
  return {
    x: a.x * (1 - t) + b.x * t,
    y: a.y * (1 - t) + b.y * t,
    passage,
    angle: Math.atan2(b.y - a.y, b.x - a.x) + (elapsed >= passage ? Math.PI : 0),
  };
}
