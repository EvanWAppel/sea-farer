import { GOODS, type Good, type Goods } from "../content/goods";
import { TRADE } from "../content/text";
import { TRADES, type Trade } from "../content/trades";
import { CREW, DAY_SECONDS, TICKS_PER_SECOND } from "../content/tuning";
import type { Game } from "../sim/game";
import type { HeldTrade } from "../sim/state";
import { effectsOf } from "../sim/trades";
import { islandById } from "../sim/world";

/** The words for a value, from a list of [least value, words], highest first. */
export function wordsFor(value: number, scale: readonly (readonly [number, string])[]): string {
  return (scale.find(([least]) => value >= least) ??
    (scale.at(-1) as readonly [number, string]))[1];
}

export function daysUntil(game: Game, tick: number): number {
  return (tick - game.tick) / TICKS_PER_SECOND / DAY_SECONDS;
}

export function listGoods(goods: Partial<Goods>): string {
  return (Object.entries(goods) as [Good, number][])
    .map(([good, n]) => `${n} ${GOODS[good].name.toLowerCase()}`)
    .join(" and ");
}

/** Goods by name only: "timber and ore". */
export function namesOf(goods: readonly Good[]): string {
  return goods.map((good) => GOODS[good].name.toLowerCase()).join(" and ");
}

/** How to be rid of a strange trade. */
export function endingOf(game: Game, held: HeldTrade): string {
  const { ending }: Trade = TRADES[held.id];
  if (ending.how === "pay") return TRADE.pay(listGoods(ending.goods));
  if (held.to !== null) return TRADE.deliver(islandById(game.world, held.to).name);
  return TRADE.wait(daysUntil(game, held.until ?? game.tick));
}

/** How many days the provisions aboard will last. */
export function foodDays({ ship, trades }: Game): number {
  return ship.hold.provisions / (ship.hands * CREW.eats * effectsOf({ trades }).appetite);
}

/** Compass degrees, clockwise from the top of the chart. */
export function bearing(angle: number): number {
  return Math.round((angle * 180) / Math.PI + 90 + 720) % 360;
}
