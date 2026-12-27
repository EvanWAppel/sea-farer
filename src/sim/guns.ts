import { GUNS } from "../content/battle";
import { countOf } from "./fittings";
import type { Ship } from "./sailing";
import type { Weapon } from "./state";

/** Guns of this kind that there are hands to serve, wherever they point. */
export function gunsServed(
  ship: Pick<Ship, "hands"> & Parameters<typeof countOf>[0],
  by: Exclude<Weapon, "muskets">,
): number {
  const guns = by === "guns" ? GUNS.side * countOf(ship, "guns") : countOf(ship, "chaser");
  return Math.min(guns, Math.floor(ship.hands / GUNS.serve));
}
