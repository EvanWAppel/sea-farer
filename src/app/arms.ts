import { GUNS } from "../content/battle";
import { ARMAMENT } from "../content/fight-words";
import type { Gear } from "../content/goods";
import { countOf } from "../sim/fittings";

type Fitted = { gear: readonly Gear[] };

/** The words for whichever of these a ship has, in the order they are written down. */
function wordsOf<K extends Gear>(ship: Fitted, words: Record<K, (n: number) => string>): string {
  return (Object.keys(words) as K[])
    .filter((id) => countOf(ship, id) > 0)
    .map((id) => words[id](countOf(ship, id) * (id === "guns" ? GUNS.side : 1)))
    .join(", ");
}

/** What a ship is armed and plated with, in a few words. */
export function armsOf(ship: Fitted): string {
  const arms = wordsOf(ship, ARMAMENT.arms);
  const plate = wordsOf(ship, ARMAMENT.plate);
  const says = arms ? arms.charAt(0).toUpperCase() + arms.slice(1) : ARMAMENT.none;
  return plate ? `${says}; ${plate}` : says;
}
