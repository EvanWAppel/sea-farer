import type { Gear } from "../content/goods";
import { HULLS, type HullId } from "../content/hulls";
import { type Band, HULL, RIG } from "../content/tuning";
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
  escort?: { name: string; kind: HullId; gear: Gear[]; range?: number },
  conditions: { band?: Band; rig?: number } = {},
) {
  function prepare(name: string, kind: HullId, gear: Gear[], distance = range) {
    const hull = HULLS[kind];
    const at = clearWaterNear(g.world, g.ship, hull.radius, distance);
    const boat = fitOut(
      g,
      g.rng,
      "patrol",
      conditions.band ?? bandOf(regionAt(g.world, at)),
      { kind, hands: hull.maxHands, gear, hull: HULL.max, rig: conditions.rig ?? RIG.max },
      at,
    );
    boat.name = name;
    g.boats.push(boat);
    return boat;
  }
  const boat = prepare(name, kind, gear);
  delete g.course;
  if (!escort) return { id: boat.id, events: startBattle(g, boat.id, "you") };
  const guard = prepare(escort.name, escort.kind, escort.gear, escort.range);
  return { id: boat.id, guard: guard.id, events: startBattle(g, boat.id, "you", false, guard.id) };
}
