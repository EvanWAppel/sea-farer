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

/** Count the three holds from the same inventory. */
export const rations = (ship: Ship) => Math.min(LOCAL.provisions, ship.hold.provisions);
export const diesel = (ship: Ship) =>
  ship.drive === "diesel" ? Math.min(LOCAL.fuel, ship.hold.oil) : 0;

/** Steam can burn timber kept in the bunker before coal was loaded as freight. */
export function bunker(ship: Ship) {
  if (ship.drive !== "steam") return { timber: 0, coal: 0, bitumen: 0 };
  const { hold } = ship;
  const timber = Math.min(
    hold.timber,
    Math.max(ship.bunkeredTimber ?? 0, LOCAL.fuel - hold.coal - hold.bitumen),
  );
  const coal = Math.min(hold.coal, LOCAL.fuel - timber);
  return { timber, coal, bitumen: Math.min(hold.bitumen, LOCAL.fuel - timber - coal) };
}

export function settleFuel(ship: Ship) {
  const { timber } = bunker(ship);
  if (timber) ship.bunkeredTimber = timber;
  else delete ship.bunkeredTimber;
}

export function freight(ship: Ship): Goods {
  const { coal, bitumen, timber } = bunker(ship);
  return {
    ...ship.hold,
    provisions: ship.hold.provisions - rations(ship),
    oil: ship.hold.oil - diesel(ship),
    coal: ship.hold.coal - coal,
    bitumen: ship.hold.bitumen - bitumen,
    timber: ship.hold.timber - timber,
  };
}

export function cargoWeight(ship: Ship): number {
  const { coal, bitumen, timber } = bunker(ship);
  return (
    weightOf(ship.hold) -
    rations(ship) * GOODS.provisions.weight -
    diesel(ship) * GOODS.oil.weight -
    coal * GOODS.coal.weight -
    bitumen * GOODS.bitumen.weight -
    timber * GOODS.timber.weight
  );
}

export const freeFuel = (ship: Ship) =>
  ship.drive === "steam"
    ? Math.max(0, LOCAL.fuel - ship.hold.coal - ship.hold.bitumen - ship.hold.timber)
    : 0;

export function reserveRoom(ship: Ship, good: Good) {
  if (good === "provisions") return LOCAL.provisions - rations(ship);
  if (good === "oil" && ship.drive === "diesel") return LOCAL.fuel - diesel(ship);
  return good === "coal" || good === "bitumen" || good === "timber" ? freeFuel(ship) : 0;
}

/** For a simultaneous load, fill spare bunker places with coal first. */
export function addedWeight(goods: Partial<Goods>, ship?: Ship): number {
  const free = ship ? freeFuel(ship) : 0;
  let weight = 0;
  for (const id of GOOD_IDS) {
    let n = goods[id] ?? 0;
    if (id === "timber" || id === "coal" || id === "bitumen") {
      const first =
        id === "coal" ? 0 : (goods.coal ?? 0) + (id === "timber" ? (goods.bitumen ?? 0) : 0);
      n -= Math.min(n, Math.max(0, free - first));
    } else if (ship) n -= Math.min(n, reserveRoom(ship, id));
    weight += n * GOODS[id].weight;
  }
  return weight;
}

export function fitsOn(ship: Ship, room: number, good: Good): number {
  const free = reserveRoom(ship, good);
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
