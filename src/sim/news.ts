import { NEWS, NEWS_IDS, type NewsClass, type NewsId, TIDINGS } from "../content/powers";
import { dist } from "./geometry";
import type { Port } from "./market";
import { landOf } from "./regions";
import { next, pick, range, seedRng } from "./rng";
import { type Game, type GameEvent, type PortNews, ticksIn } from "./state";
import type { Island } from "./world";

/** What people are saying in the ports, and paying for (T-604). */

/** Anything but a war, which there has to be one of. */
const EVERYDAY = NEWS_IDS.filter((id) => id !== "war");

/** News gets old, and now and then there is some more, over the `days` that end now. */
export function passNews(game: Game, days: number): GameEvent[] {
  const { tick, world } = game;
  for (const port of world.ports) if (port.news && tick >= port.news.until) delete port.news;
  const rounds = (at: number) => Math.floor(at / ticksIn(TIDINGS.every));
  if (rounds(tick) === rounds(tick - Math.round(ticksIn(1) * days))) return [];

  const front = frontOf(game);
  // The extra ports get news without changing the draws for the original seas.
  const stops = seedRng(`stopover-news:${game.seed}:${rounds(tick)}`);
  const events: GameEvent[] = [];
  for (const port of world.ports) {
    if (port.news) continue;
    const island = landOf(game, port.island);
    const war = front.some((i) => dist(i, island) <= TIDINGS.near) ? TIDINGS.war : 0;
    const rng = world.regions[island.region]?.ring === "stopover" ? stops : game.rng;
    const roll = next(rng) / TIDINGS.every;
    if (roll >= war + TIDINGS.usual) continue;
    const news = spread({ rng, tick }, port, roll < war ? "war" : pick(rng, EVERYDAY));
    if (island.seen) events.push({ type: "port-news", ...news });
  }
  return events;
}

/** Every island of anybody who is in a war, the player included. */
function frontOf(game: Game): Island[] {
  const theirs = game.powers.filter((p) => p.wars.length > 0 || p.terms.kind === "war");
  const by = new Set(theirs.map((p) => p.id));
  const islands = game.domains.filter((d) => by.has(d.by)).map((d) => d.island);
  if (game.powers.some((p) => p.terms.kind === "war"))
    islands.push(game.home, ...game.holdings.map((h) => h.island));
  return islands.map((id) => landOf(game, id));
}

function spread({ rng, tick }: Pick<Game, "rng" | "tick">, port: Port, what: NewsId): PortNews {
  const { goods, times: often, days }: NewsClass = NEWS[what];
  const good = pick(rng, goods);
  const times = range(rng, ...often);
  port.news = { what, good, times, until: tick + ticksIn(range(rng, ...days)) };
  return { island: port.island, what, good, times };
}
