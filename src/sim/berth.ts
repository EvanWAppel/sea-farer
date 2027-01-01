import type { DriveId } from "../content/drives";
import { HULLS, type HullId } from "../content/hulls";
import { BERTH, HULL, RIG, SITES, START } from "../content/tuning";
import { noGoods } from "./cargo";
import { sailableAhead } from "./depths";
import { windAt } from "./fields";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { reasonable } from "./reasonableSea";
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

/** Whether a boat moored off this side would be beside a place to work. */
function atSite(world: World, island: Island, angle: number): boolean {
  const at = moor(island, angle);
  return world.sites.some((site) => dist(site, at) <= SITES.reach + BERTH.clear);
}

/**
 * Off which side of an island a new boat waits: the one with the wind behind it and most open sea.
 * Not beside a place to work, whose ever it is and charted or not, so that what the player is shown
 * is the island. It has room ahead of it, or it would be aground before anybody had found the
 * tiller. If none of a few sides that lean downwind will do, it looks between them, closely enough to
 * find a gap a few degrees wide, and then farther round. It settles for one with less room, or beside
 * a site, only if it has to.
 */
export function berth(world: World, island: Island, time: number): number {
  const free = reasonable(world, island);
  const downwind = free ? 0 : windAt(world.wind, island, time).to;
  const lean = BERTH.lean / 4;
  /** As far as there is water, and it is no deeper than a skiff likes. */
  const openAhead = (from: Vec, heading: number) =>
    sailableAhead(world, from, heading, clearWater(world, from, heading, BERTH.look), "shallow");
  /** The best side with this much room, no farther round than `far` either way, trying them `step` apart. */
  const best = (step: number, far: number, room: number): number | null => {
    let angle: number | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;
    const most = Math.floor(far / step);
    for (let i = -most; i <= most; i++) {
      const at = downwind + i * step;
      if (atSite(world, island, at)) continue;
      // Open water, less what it is worth to be this many of the four steps away from downwind.
      const away = free ? 0 : Math.abs(i) * (step / lean) * BERTH.step;
      const clear = openAhead(moor(island, at), at);
      if (clear < room) continue;
      const score = clear - away;
      if (score > bestScore) {
        angle = at;
        bestScore = score;
      }
    }
    return angle;
  };
  return (
    (free ? best(lean, Math.PI, BERTH.room) : null) ??
    best(lean, BERTH.lean, BERTH.room) ??
    best(BERTH.fine, BERTH.lean, BERTH.room) ??
    best(BERTH.fine, BERTH.far, BERTH.room) ??
    best(lean, BERTH.lean, 0) ??
    best(BERTH.fine, TAU / 2, 0) ??
    downwind
  );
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
  drive: DriveId = "sail",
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
    drive,
    fire: 0,
    charge: drive === "solar" ? 1 : 0,
    hands: START.hands,
    hungry: false,
    meal: 0,
    hold: noGoods({ provisions }),
    gear: [],
    xp: 0,
  };
}
