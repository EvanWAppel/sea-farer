import { HULLS, type HullId } from "../content/hulls";
import { BERTH, HULL, RIG, START } from "../content/tuning";
import { noGoods } from "./cargo";
import { windAt } from "./fields";
import { polar, type Vec, wrap } from "./geometry";
import type { Ship } from "./sailing";
import { coastRadius, type Island, type World } from "./world";

/** How far you could go this way from here before touching land, looking no farther than `limit`. */
export function clearWater(world: World, from: Vec, heading: number, limit: number): number {
  const ux = Math.cos(heading);
  const uy = Math.sin(heading);
  let clear = limit;
  for (const island of world.islands) {
    const along = (island.x - from.x) * ux + (island.y - from.y) * uy;
    if (along <= 0) continue;
    const aside = Math.abs((island.x - from.x) * uy - (island.y - from.y) * ux);
    const wide = island.reach + HULLS.skiff.radius * 3;
    if (aside < wide) clear = Math.min(clear, along - Math.sqrt(wide * wide - aside * aside));
  }
  return Math.max(0, clear);
}

/** Off which side of an island a new boat waits: the one with the wind behind it and most open sea. */
function berth(world: World, island: Island, time: number): number {
  const downwind = windAt(world.wind, island, time).to;
  let best = downwind;
  let bestScore = -1;
  for (let i = -4; i <= 4; i++) {
    const angle = downwind + (i / 4) * BERTH.lean;
    const clear = clearWater(world, moor(island, angle), angle, BERTH.look);
    const score = clear - Math.abs(i) * BERTH.step;
    if (score > bestScore) {
      best = angle;
      bestScore = score;
    }
  }
  return best;
}

export function moor(island: Island, angle: number, kind: HullId = "skiff"): Vec {
  const off = polar(angle, coastRadius(island, angle) + HULLS[kind].radius + BERTH.off);
  return { x: island.x + off.x, y: island.y + off.y };
}

/** A new ship at anchor beside an island, pointing out to sea with the wind behind it. */
export function newShip(
  world: World,
  island: Island,
  time: number,
  provisions: number,
  kind: HullId = "skiff",
): Ship {
  const angle = berth(world, island, time);
  return {
    kind,
    ...moor(island, angle, kind),
    heading: wrap(angle),
    speed: 0,
    turn: 0,
    rudder: 0,
    sail: 0,
    anchored: true,
    aground: null,
    hull: HULL.max,
    rig: RIG.max,
    hands: START.hands,
    hungry: false,
    meal: 0,
    hold: noGoods({ provisions }),
    gear: [],
  };
}
