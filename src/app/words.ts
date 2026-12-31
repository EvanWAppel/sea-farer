import { CROSSINGS } from "../content/crossings";
import { GOODS, type Good, type Goods } from "../content/goods";
import { HULLS } from "../content/hulls";
import { TRADE } from "../content/text";
import { TRADES, type Trade } from "../content/trades";
import { CREW, DAY_SECONDS, TICKS_PER_SECOND } from "../content/tuning";
import { canGetTo, crossingTo, hullFor } from "../sim/deeps";
import type { Game } from "../sim/game";
import type { Vec } from "../sim/geometry";
import { toHand } from "../sim/port";
import { landOf } from "../sim/regions";
import type { HeldTrade } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { officialName } from "./places";

/** The words for a value, from a list of [least value, words], highest first. */
export function wordsFor(value: number, scale: readonly (readonly [number, string])[]): string {
  return (scale.find(([least]) => value >= least) ??
    (scale.at(-1) as readonly [number, string]))[1];
}

export function daysUntil(game: Game, tick: number): number {
  return (tick - game.tick) / TICKS_PER_SECOND / DAY_SECONDS;
}

/** "This, that and the other". */
export function listed(names: readonly string[]): string {
  const last = names.at(-1) ?? "";
  return names.length < 2 ? last : `${names.slice(0, -1).join(", ")} and ${last}`;
}

export function listGoods(goods: Partial<Goods>): string {
  const some = (Object.entries(goods) as [Good, number][]).filter(([, n]) => n > 0);
  return listed(some.map(([good, n]) => `${n} ${GOODS[good].name.toLowerCase()}`));
}

/** What is still missing here of the goods something takes: "3 planks and 2 metal". */
export function lackOf(game: Game, needs: Partial<Goods>): string {
  const missing = (Object.entries(needs) as [Good, number][]).map(([good, n]) => {
    return [good, Math.max(0, n - toHand(game, good))] as const;
  });
  return listGoods(Object.fromEntries(missing));
}

/** Goods by name only: "timber and ore". */
export function namesOf(goods: readonly Good[]): string {
  return listed(goods.map((good) => GOODS[good].name.toLowerCase()));
}

/** How to be rid of a strange trade. */
export function endingOf(game: Game, held: HeldTrade): string {
  const { ending }: Trade = TRADES[held.id];
  if (ending.how === "pay") return TRADE.pay(listGoods(ending.goods));
  if (held.to !== null) return TRADE.deliver(officialName(game, held.to));
  return TRADE.wait(daysUntil(game, held.until ?? game.tick));
}

/** How many days the provisions aboard will last. */
export function foodDays(game: Game): number {
  // In a test game the crew doesn't eat, so what is aboard lasts for good.
  if (game.testing) return Number.POSITIVE_INFINITY;
  const { hands, hold } = game.ship;
  return hold.provisions / (hands * CREW.eats * effectsOf(game).appetite);
}

/** The hull it takes to get to an island, or null if the player's ship can. */
export function hullWanted(game: Game, island: number): string | null {
  const land = landOf(game, island);
  return canGetTo(game, land) ? null : HULLS[hullFor(game, land)].name.toLowerCase();
}

export function outOfReach(game: Game, at: Vec) {
  if (canGetTo(game, at)) return null;
  const n = crossingTo(game, at);
  return n ? CROSSINGS.needs(n) : CROSSINGS.ocean;
}

/** Compass degrees, clockwise from the top of the chart. */
export function bearing(angle: number): number {
  return Math.round((angle * 180) / Math.PI + 90 + 720) % 360;
}
