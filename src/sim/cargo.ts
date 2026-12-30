import { GOOD_IDS, GOODS, type Good, type Goods } from "../content/goods";
import { LOCAL } from "../content/reasonable";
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

/** The hold records total goods. Only the excess over the bunker weighs on cargo. */
export function bunker(ship: Ship) {
  if (ship.drive !== "steam") return { timber: 0, coal: 0 };
  const { hold } = ship;
  const timber = Math.min(hold.timber, Math.max(ship.bunkeredTimber ?? 0, LOCAL.fuel - hold.coal));
  return { timber, coal: Math.min(hold.coal, LOCAL.fuel - timber) };
}

export function settleFuel(ship: Ship) {
  const { timber } = bunker(ship);
  if (timber) ship.bunkeredTimber = timber;
  else delete ship.bunkeredTimber;
}

export function freight(ship: Ship): Goods {
  const { coal, timber } = bunker(ship);
  return { ...ship.hold, coal: ship.hold.coal - coal, timber: ship.hold.timber - timber };
}

export function cargoWeight(ship: Ship): number {
  const { coal, timber } = bunker(ship);
  return weightOf(ship.hold) - coal * GOODS.coal.weight - timber * GOODS.timber.weight;
}

export const freeFuel = (ship: Ship) =>
  ship.drive === "steam" ? Math.max(0, LOCAL.fuel - ship.hold.coal - ship.hold.timber) : 0;

/** For a simultaneous load, fill spare bunker places with coal first. */
export function addedWeight(goods: Partial<Goods>, ship?: Ship): number {
  const free = ship ? freeFuel(ship) : 0;
  let weight = 0;
  for (const id of GOOD_IDS) {
    let n = goods[id] ?? 0;
    if (id === "timber" || id === "coal") {
      const fuel = Math.min(n, id === "coal" ? free : Math.max(0, free - (goods.coal ?? 0)));
      n -= fuel;
    }
    weight += n * GOODS[id].weight;
  }
  return weight;
}

export function fitsOn(ship: Ship, room: number, good: Good): number {
  const free = good === "coal" || good === "timber" ? freeFuel(ship) : 0;
  return free + Math.max(0, Math.floor((room - cargoWeight(ship)) / GOODS[good].weight));
}

/** The weight the player's ship can carry. */
export function capacity(game: Game): number {
  return roomIn(game.ship) + effectsOf(game).hold;
}

/** How many more of this good would fit. */
export function roomFor(game: Game, good: Good): number {
  return fitsOn(game.ship, capacity(game), good);
}

/** How laden a ship feels, as a share of a full hold. It can pass 1 on a strange night. */
export function loadOf(ship: Ship, effects: Effects, night: boolean): number {
  const feel = night ? effects.nightWeight : effects.dayWeight;
  return (cargoWeight(ship) * feel) / (roomIn(ship) + effects.hold);
}
