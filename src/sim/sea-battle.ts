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
  options: {
    alone?: boolean;
    hands?: number;
    escort?: { name: string; kind: HullId; gear: Gear[]; range?: number } | undefined;
    band?: Band;
    rig?: number;
  } = {},
) {
  function prepare(
    name: string,
    kind: HullId,
    gear: Gear[],
    distance = range,
    hands: number = HULLS[kind].maxHands,
  ) {
    const hull = HULLS[kind];
    const at = clearWaterNear(g.world, g.ship, hull.radius, distance);
    const boat = fitOut(
      g,
      g.rng,
      "patrol",
      options.band ?? bandOf(regionAt(g.world, at)),
      { kind, hands, gear, hull: HULL.max, rig: options.rig ?? RIG.max },
      at,
    );
    boat.name = name;
    g.boats.push(boat);
    return boat;
  }
  const { alone = false, hands, escort } = options;
  const boat = prepare(name, kind, gear, range, hands);
  delete g.course;
  if (!escort) return { id: boat.id, events: startBattle(g, boat.id, "you", false, { alone }) };
  const guard = prepare(escort.name, escort.kind, escort.gear, escort.range).id;
  return { id: boat.id, guard, events: startBattle(g, boat.id, "you", false, { guard }) };
}
