import { HULLS } from "../../content/hulls";
import { RESORT as R, TOWN, W } from "../../content/seas/mai-tai-words";
import { HULL, RIG } from "../../content/tuning";
import { fitOut } from "../boats";
import { clearWaterNear } from "../field";
import { bandOf } from "../regions";
import { next } from "../rng";
import { type Boat, type Fighter, type Game, type GameEvent, ticksIn } from "../state";
import { founder } from "../wrecks";
import { outcome as greenwoodOutcome } from "./greenwood";

export function frunkle(g: Game, boat: Boat): GameEvent[] | undefined {
  const f = g.seas[TOWN]?.facts;
  if (!f?.free || next(g.rng) >= R.rescue) return;
  g.meeting = null;
  founder(g, boat);
  if (f.foe === boat.id) f.done = true;
  return [{ type: "claim-log", text: greenwoodOutcome(g) === "skelly" ? W.wave : W.rescue }];
}
export function beatenAdmiral(g: Game, beaten: Fighter[]) {
  const f = g.seas[TOWN]?.facts;
  if (f?.foe && beaten.some((b) => b.boat === f.foe)) f.done = true;
}

export function passageOfAdmiral(g: Game): Boat | undefined {
  const f = g.seas[TOWN]?.facts;
  if (!f) return;
  // After defeat, retreat or the division of spoils there is no patrol left behind.
  if (f.foe) {
    g.boats = g.boats.filter((b) => b.id !== f.foe || b.name !== W.admiral);
    delete f.foe;
  }
  if (!f.fight) return;
  delete f.fight;
  const sea = g.world.regions[g.region];
  if (sea?.ring !== "rim" || sea.difficulty < R.warlords) return;
  const at = clearWaterNear(g.world, g.ship, HULLS.brig.radius, R.off);
  const boat = fitOut(
    g,
    g.rng,
    "patrol",
    bandOf(sea),
    {
      kind: "brig",
      hands: HULLS.brig.maxHands,
      hull: HULL.max,
      rig: RIG.max,
      gear: ["muskets", "guns", "guns", "copper"],
    },
    at,
  );
  boat.name = W.admiral;
  boat.ship.drive = "diesel";
  g.boats.push(boat);
  f.foe = boat.id;
  f.retry = g.tick + ticksIn(R.retryDays);
  return boat;
}
