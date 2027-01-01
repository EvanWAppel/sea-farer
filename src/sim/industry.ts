import { GOOD_IDS } from "../content/goods";
import { LOCAL, PRODUCTS } from "../content/reasonable";
import { SITE_KINDS } from "../content/sites";
import { type Depot, depotOn, reachableDepot, shelve } from "./holdings";
import { tradePaused } from "./sea-memory";
import { dayOff } from "./seas/blue-effects";
import { type Game, type GameEvent, refuse, type Source, ticksIn } from "./state";
import { islandById } from "./world";

export const localIsland = (game: Pick<Game, "world" | "home">, id: number) =>
  islandById(game.world, id).region === islandById(game.world, game.home).region;

export function invest(game: Game, source?: Source, target?: number): GameEvent[] {
  const depot = reachableDepot(game, target);
  if (!depot) return refuse("not-in-port");
  const { island } = depot;
  const works = game.industry.find((w) => w.island === island) ?? {
    island,
    warehouses: 0,
    collectors: [],
  };
  let cost: number = LOCAL.warehouse;
  if (source && "site" in source) {
    const site = game.world.sites[source.site];
    if (
      "good" in source ||
      !site?.known ||
      site.island !== island ||
      works.collectors.some((c) => "site" in c && c.site === source.site)
    )
      return refuse("not-now");
    cost = LOCAL.collector;
  } else if (source) {
    if (
      !localIsland(game, island) ||
      !PRODUCTS.includes(source.good) ||
      works.collectors.some((c) => "good" in c && c.good === source.good)
    )
      return refuse("not-now");
    cost = LOCAL.facility;
  }
  if (game.coin < cost) return refuse("no-coin");
  game.coin -= cost;
  if (!game.industry.includes(works)) game.industry.push(works);
  if (!source) works.warehouses++;
  else if ("good" in source)
    works.collectors.push({ good: source.good, next: game.tick + ticksIn(1 / LOCAL.daily) });
  else works.collectors.push({ site: source.site, next: game.tick + ticksIn(1 / LOCAL.perDay) });
  return [];
}

/** The site supplies each unit. A full shelf never builds up a credit of missed loads. */
export function passCollectors(game: Game): void {
  for (const works of game.industry) {
    const depot = depotOn(game, works.island);
    if (!depot) continue;
    for (const c of works.collectors) {
      if (game.tick < c.next) continue;
      const interval = ticksIn(1 / ("good" in c ? LOCAL.daily : LOCAL.perDay));
      const due = 1 + Math.floor((game.tick - c.next) / interval);
      c.next += due * interval;
      if (dayOff(game)) continue;
      if (depot.holding && depot.holding.link !== null && tradePaused(game, works.island)) continue;
      if ("good" in c) {
        shelve(depot, c.good, due);
        continue;
      }
      const site = game.world.sites[c.site];
      if (!site || site.shutUntil !== null) continue;
      site.stock -= shelve(
        depot,
        SITE_KINDS[site.kind].good,
        Math.min(due, Math.floor(site.stock)),
      );
    }
  }
}

/** The fullest shelf is the first one that will stop a collector. */
export const fullness = (d: Depot) =>
  Math.min(1, Math.max(...GOOD_IDS.map((g) => d.stores[g])) / d.room);
