import type { Gear } from "../content/goods";
import { HULLS, type HullId } from "../content/hulls";
import { HULL, RIG } from "../content/tuning";
import { startBattle } from "./battle";
import { fitOut } from "./boats";
import { clearWaterNear } from "./field";
import { bandOf } from "./regions";
import type { Game } from "./state";
import { regionAt } from "./world";

/** Use the ordinary field, spoils and ship loss for a named challenge. */
export function challenge(
  g: Game,
  name: string,
  kind: HullId,
  gear: Gear[],
  range: number,
  options: { alone?: boolean; hands?: number } = {},
) {
  const hull = HULLS[kind];
  const at = clearWaterNear(g.world, g.ship, hull.radius, range);
  const boat = fitOut(
    g,
    g.rng,
    "patrol",
    bandOf(regionAt(g.world, at)),
    { kind, hands: options.hands ?? hull.maxHands, gear, hull: HULL.max, rig: RIG.max },
    at,
  );
  boat.name = name;
  g.boats.push(boat);
  delete g.course;
  return { id: boat.id, events: startBattle(g, boat.id, "you", false, options.alone) };
}
