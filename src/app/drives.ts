import { BATTERY, DRIVES } from "../content/drives";
import type { Works } from "../content/fight-words";
import { GOODS, type Good } from "../content/goods";
import { GAUGE, HUD, SHIP } from "../content/text";
import type { bunker } from "../sim/cargo";
import { isSailing, secondsLeft, supplyOf } from "../sim/drives";
import type { Ship } from "../sim/sailing";
import { wordsFor } from "./words";

/** What drives a ship, in words (T-1103): its state, how the helm is set, and what is left to run on. */

/** What is worn out by use, and called so: sails, or an engine. */
export const goesBy = (ship: Pick<Ship, "drive">): string =>
  isSailing(ship) ? SHIP.sails : SHIP.works;

/** The same, as the words of a fight have it. */
export const worksOf = (ship: Pick<Ship, "drive">): Works => (isSailing(ship) ? "sails" : "engine");

export const rigWords = (ship: Pick<Ship, "drive" | "rig">): string =>
  wordsFor(ship.rig, isSailing(ship) ? SHIP.rigWords : SHIP.worksWords);

/** How the helm is set. An engine with nothing to run on isn't doing anything. */
export function helmWords(ship: Ship): string {
  if (isSailing(ship)) return HUD.sails[ship.sail];
  if (ship.drive === "horse" && ship.sail > 0 && supplyOf(ship) === "out") return HUD.walking;
  return ship.sail > 0 && supplyOf(ship) === "out" ? HUD.rowing : HUD.engine[ship.sail];
}

export const bunkerWords = ({ coal, bitumen, timber }: ReturnType<typeof bunker>) =>
  `${GOODS.coal.name} ${coal} · ${GOODS.bitumen.name} ${bitumen} · ${GOODS.timber.name} ${timber}`;

export interface Gauge {
  name: string;
  says: string;
  /** How full its bar is, from 0 to 1. */
  share: number;
  alarm: boolean;
}

/** What is left to run on. Null for a ship that needs nothing. */
export function gaugeOf(ship: Ship): Gauge | null {
  const left = secondsLeft(ship);
  if (left === null) return null;
  const alarm = supplyOf(ship) !== "plenty";
  const { burns } = DRIVES[ship.drive];
  if (!burns)
    return {
      name: GAUGE.battery,
      says: wordsFor(ship.charge, GAUGE.charge),
      share: ship.charge,
      alarm: alarm || ship.charge < BATTERY.weak,
    };
  const [now, next] = burns.fuels.map(({ good }) => good).filter((g) => ship.hold[g] > 0) as Good[];
  const share = left / 60 / GAUGE.full;
  const name = ship.drive === "horse" ? GOODS.provisions.name : GAUGE.fuel;
  if (left <= 0)
    return { name, says: ship.drive === "horse" ? HUD.walking : GAUGE.none, share, alarm };
  // What is already in the fire is down to the last of the best there was.
  const good = GOODS[now ?? burns.fuels[0].good].name;
  const says = GAUGE.lasts(good, left / 60, next ? GOODS[next].name : null);
  return { name, says, share, alarm };
}
