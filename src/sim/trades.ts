import { type Effects, NO_EFFECTS, TRADE_IDS, TRADES, type Trade } from "../content/trades";
import { UNEASE } from "../content/tuning";
import { dist } from "./geometry";
import { pick } from "./rng";
import { type Game, type GameEvent, type HeldTrade, ticksIn } from "./state";
import { atCoast, islandById, type Ring } from "./world";

const ADDED: ReadonlySet<string> = new Set(["hold", "noSail"] satisfies (keyof Effects)[]);

/** Everything the strange trades aboard are doing, added up. */
export function effectsOf(game: Pick<Game, "trades">): Effects {
  if (game.trades.length === 0) return NO_EFFECTS;
  const total = { ...NO_EFFECTS };
  for (const { id } of game.trades)
    for (const [key, value] of Object.entries(TRADES[id].effects) as [keyof Effects, number][])
      total[key] = ADDED.has(key) ? total[key] + value : total[key] * value;
  return total;
}

/** Saddle the player with something from this ring, unless they have enough on their hands. */
export function strike(game: Game, ring: Exclude<Ring, "hub">): GameEvent[] {
  const held = new Set(game.trades.map((t) => t.id));
  const fresh = TRADE_IDS.filter((id) => !held.has(id));
  const local = fresh.filter((id) => TRADES[id].ring === ring);
  if (held.size >= UNEASE.most) return [];
  const id = pick(game.rng, local.length > 0 ? local : fresh);
  game.trades.push(terms(game, id));
  return [{ type: "trade", trade: id }];
}

function terms(game: Game, id: HeldTrade["id"]): HeldTrade {
  const { ending }: Trade = TRADES[id];
  if (ending.how === "wait") return { id, until: game.tick + ticksIn(ending.days), to: null };
  if (ending.how === "pay") return { id, until: null, to: null };

  const { regions, islands } = game.world;
  const places = islands.filter((i) => regions[i.region]?.ring !== "hub" && i.id !== game.home);
  const away = (i: (typeof places)[number]) => dist(i, game.ship);
  const fair = places.filter((i) => away(i) >= ending.near && away(i) <= ending.far);
  // On a planet with few islands, settle for the farthest.
  const to = fair.length > 0 ? pick(game.rng, fair) : places.sort((a, b) => away(b) - away(a))[0];
  if (!to) throw new Error("nowhere to deliver to");
  to.seen = true;
  return { id, until: null, to: to.id };
}

/** End the trades that have run their time or reached where they were going. */
export function passTrades(game: Game): GameEvent[] {
  const over = game.trades.filter(
    (t) =>
      (t.until !== null && game.tick >= t.until) ||
      (t.to !== null && game.ship.anchored && atCoast(islandById(game.world, t.to), game.ship)),
  );
  return over.flatMap((t) => endTrade(game, t.id));
}

export function endTrade(game: Game, id: HeldTrade["id"]): GameEvent[] {
  game.trades = game.trades.filter((t) => t.id !== id);
  return [{ type: "trade-over", trade: id }];
}
