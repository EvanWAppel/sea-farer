import { HULLS } from "../content/hulls";
import { HULL, RIG } from "../content/tuning";
import type { Ship } from "./sailing";

/** How a ship would do in a fight, as one rough number. A sound skiff with three muskets is 3. */
export function strengthOf(ship: Pick<Ship, "kind" | "hands" | "gear" | "hull" | "rig">): number {
  const { tough } = HULLS[ship.kind];
  const arms = ship.gear.includes("muskets") ? 1 : 0.5;
  const condition = 0.5 + (ship.hull / HULL.max + ship.rig / RIG.max) / 4;
  return ship.hands * arms * Math.sqrt(tough) * condition;
}
