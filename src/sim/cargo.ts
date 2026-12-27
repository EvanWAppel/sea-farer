import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import type { Effects } from "../content/trades";
import { roomIn } from "./fittings";
import type { Ship } from "./sailing";
import type { Game } from "./state";
import { effectsOf } from "./trades";

export function noGoods(some: Partial<Goods> = {}): Goods {
  const goods = Object.fromEntries(GOOD_IDS.map((id) => [id, 0])) as Goods;
  return Object.assign(goods, some);
}

/** What goods weigh on an ordinary day. */
export function weightOf(goods: Goods): number {
  let weight = 0;
  for (const id of GOOD_IDS) weight += goods[id] * GOODS[id].weight;
  return weight;
}

export { roomIn } from "./fittings";

/** The weight the player's ship can carry. */
export function capacity(game: Game): number {
  return roomIn(game.ship) + effectsOf(game).hold;
}

/** How many more of this good would fit. */
export function roomFor(game: Game, good: Good): number {
  const room = capacity(game) - weightOf(game.ship.hold);
  return Math.max(0, Math.floor(room / GOODS[good].weight));
}

/** How laden a ship feels, as a share of a full hold. It can pass 1 on a strange night. */
export function loadOf(ship: Ship, effects: Effects, night: boolean): number {
  const feel = night ? effects.nightWeight : effects.dayWeight;
  return (weightOf(ship.hold) * feel) / (roomIn(ship) + effects.hold);
}
