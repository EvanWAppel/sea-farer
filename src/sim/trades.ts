import { ROLES, TRAITS } from "../content/crew";
import type { Gear } from "../content/goods";
import { PERKS } from "../content/perks";
import { type Effects, TRADE_IDS, TRADES, type Trade } from "../content/trades";
import { UNEASE } from "../content/tuning";
import { crewEffects } from "./crews";
import { canReach, draftOf } from "./depths";
import { combine, fittedEffects } from "./fittings";
import { dist } from "./geometry";
import { pick } from "./rng";
import { type Game, type GameEvent, type HeldTrade, type Person, ticksIn } from "./state";
import { atCoast, islandById, type Ring } from "./world";

/** Everything the player lives with that isn't part of the ship: trades, people, and what they have picked. */
type Company = Pick<Game, "trades" | "people" | "perks">;

/** A ship by what is fitted and who has sailed it. Nobody has, as far as is known, unless it says so. */
type Manned = { gear: readonly Gear[]; xp?: number };

/** What somebody with a name does for the ship they are on. */
const personal = ({ role, trait }: Person): Partial<Effects>[] => [
  ROLES[role].effects,
  TRAITS[trait].effects,
];

/** What comes with a ship, whoever has it: its fittings, and how good its crew has become. */
const ownEffects = (ship: Manned): Partial<Effects>[] => [
  ...fittedEffects(ship),
  ...crewEffects(ship.xp ?? 0),
];

/** What would be in force if the player were aboard this ship. */
export function effectsWith(game: Company, ship: Manned): Effects {
  return combine([
    ...game.trades.map(({ id }): Partial<Effects> => TRADES[id].effects),
    ...game.people.flatMap(personal),
    ...game.perks.map((id): Partial<Effects> => PERKS[id].effects),
    ...ownEffects(ship),
  ]);
}

/** Everything in force aboard: strange trades, fittings, people, perks and the crew's standing, added up. */
export const effectsOf = (game: Company & { ship: Manned }): Effects =>
  effectsWith(game, game.ship);

/** The same for a ship the player isn't aboard: a captain's, or somebody else's, whose crew is always green. */
export const effectsAboard = (ship: Manned): Effects => combine(ownEffects(ship));

/** Saddle the player with something from this ring, unless they have enough on their hands. */
export function strike(game: Game, ring: Exclude<Ring, "hub">): GameEvent[] {
  const held = new Set(game.trades.map((t) => t.id));
  const fresh = TRADE_IDS.filter((id) => !held.has(id));
  const local = fresh.filter((id) => TRADES[id].ring === ring);
  if (held.size >= UNEASE.most) return [];
  return takeOn(game, pick(game.rng, local.length > 0 ? local : fresh));
}

/** Saddle the player with this one, unless they have it already or enough on their hands. */
export function takeOn(game: Game, id: HeldTrade["id"]): GameEvent[] {
  if (game.trades.length >= UNEASE.most || game.trades.some((t) => t.id === id)) return [];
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
  // Somewhere the ship can get to, as long as there is anywhere.
  const { world, ship } = game;
  const near = places.filter((i) => canReach(world, ship, i, draftOf(ship)));
  const open = near.length > 0 ? near : places;
  const fair = open.filter((i) => away(i) >= ending.near && away(i) <= ending.far);
  // On a planet with few islands, settle for the farthest.
  const to = fair.length > 0 ? pick(game.rng, fair) : open.sort((a, b) => away(b) - away(a))[0];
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
