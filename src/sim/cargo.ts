import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { GEAR, SKIFF } from "../content/tuning";
import { type Game, isNight } from "./state";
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

/** The weight the ship can carry. */
export function capacity(game: Game): number {
  const gear = game.ship.gear.includes("hold") ? GEAR.holdRoom : 0;
  return SKIFF.hold + gear + effectsOf(game).hold;
}

/** How many more of this good would fit. */
export function roomFor(game: Game, good: Good): number {
  const room = capacity(game) - weightOf(game.ship.hold);
  return Math.max(0, Math.floor(room / GOODS[good].weight));
}

/** How laden the ship feels, as a share of a full hold. It can pass 1 on a strange night. */
export function loadOf(game: Game): number {
  const effects = effectsOf(game);
  const feel = isNight(game) ? effects.nightWeight : effects.dayWeight;
  return (weightOf(game.ship.hold) * feel) / capacity(game);
}
