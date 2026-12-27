import type { Gear } from "../content/goods";
import { HULLS } from "../content/hulls";
import { HULL, RIG } from "../content/tuning";
import type { Ship } from "./sailing";

/** How a ship would do in a fight, as one rough number. A sound skiff with three muskets is 3. */
export function strengthOf(
  ship: Pick<Ship, "kind" | "hands" | "hull" | "rig"> & { gear: readonly Gear[] },
): number {
  const { tough } = HULLS[ship.kind];
  const arms = ship.gear.includes("muskets") ? 1 : 0.5;
  const condition = 0.5 + (ship.hull / HULL.max + ship.rig / RIG.max) / 4;
  return ship.hands * arms * Math.sqrt(tough) * condition;
}

/** How sound a hull and rig must be, from 0 to 1, for a ship to have this share of its best strength. */
export function soundnessFor(share: number): number {
  return (share - 0.5) * 2;
}
