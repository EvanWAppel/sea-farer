import { HULLS } from "../content/hulls";
import { CROSSING, DAY_SECONDS, DISC, TICKS_PER_SECOND } from "../content/tuning";
import { isWithin, sameWaters, watersOf } from "../sim/depths";
import type { Game } from "../sim/game";
import { dist, polar } from "../sim/geometry";
import { handlingFor } from "../sim/handling";
import { LARGE, steerFor } from "../sim/pilot";
import { type Ship, sail } from "../sim/sailing";
import { accessOf } from "../sim/waterway";
import { coastRadius, type Region, type World } from "../sim/world";
import { neighbours } from "./planets";

interface Crossing {
  from: Region;
  to: Region;
  kind: "cutter" | "brig" | "sloop" | "frigate" | "leviathan";
}

/** Outward means gaining difficulty. */
export function crossings(world: World): Crossing[] {
  const regions = world.regions.filter((r) => r.ring !== "stopover");
  const legs: Crossing[] = [];
  for (const [a, b] of neighbours(regions)) {
    let from = regions[a],
      to = regions[b];
    if (!from || !to) throw Error("missing neighbouring sea");
    if (from.difficulty > to.difficulty) [from, to] = [to, from];
    if (from.difficulty === to.difficulty) continue;
    legs.push({
      from,
      to,
      kind:
        to.ring === "hub"
          ? "leviathan"
          : to.ring !== "rim"
            ? "frigate"
            : from.difficulty === 0
              ? "cutter"
              : to.difficulty <= 3
                ? "sloop"
                : "brig",
    });
  }
  return legs;
}

/** A sound sailing ship with its starting provisions in clear weather. Measure the water alone, free of wear and encounters. */
export function secondsAcross(
  { world, ship: like }: Game,
  { from, to, kind }: Crossing,
  hour: number,
) {
  const { shelves } = watersOf(world);
  const start = shelves[from.id],
    end = shelves[to.id];
  if (!start || !end) throw Error("missing shelf");
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  const offset = polar(heading, coastRadius(start, heading));
  const ship: Ship = {
    ...like,
    drive: "sail",
    hold: { ...like.hold, coal: 0 },
    gear: [],
    kind,
    hands: HULLS[kind].minHands,
    x: from.x + offset.x,
    y: from.y + offset.y,
    heading,
    speed: 0,
    anchored: false,
  };
  const rough = Math.max(from.difficulty, to.difficulty);
  if (kind === "brig") {
    if (rough === 5) ship.drive = "steam";
    if (rough === 6) ship.drive = "diesel";
    ship.gear = ["strakes"];
  }
  if (kind === "sloop" && rough >= 3) {
    ship.gear = ["strakes"];
    if (rough >= 4) ship.drive = rough === 4 ? "steam" : "diesel";
  }
  const how = handlingFor(ship, false);
  const draft = accessOf(ship);
  // As for traffic, keep the full soundings but only check nearby coasts.
  // In five seconds a ship cannot move 2,000 units, even in the strongest current.
  const nearby = { ...world };
  const refresh = CROSSING.refreshSeconds * TICKS_PER_SECOND;
  for (let tick = 0; tick < CROSSING.timeoutSeconds * TICKS_PER_SECOND; tick++) {
    if (tick % refresh === 0) {
      nearby.islands = world.islands.filter(
        (i) => i.reach >= LARGE || dist(ship, i) < CROSSING.nearby + i.reach,
      );
      sameWaters(world, nearby);
    }
    const time = (hour * DAY_SECONDS) / 24 + tick / TICKS_PER_SECOND;

    if (tick % CROSSING.steerEvery === 0) {
      Object.assign(
        ship,
        steerFor(
          {
            world: nearby,
            ship,
            how,
            time,
            leads: true,
            draft,
          },
          to,
        ),
      );
    }
    sail(ship, nearby, time, how);
    if (isWithin(end, ship.x, ship.y)) return (tick + 1) / TICKS_PER_SECOND;
    if (Math.hypot(ship.x, ship.y) > DISC.radius) break;
  }
  return Infinity;
}

/** Odd samples over three weeks. Nearest rank for the slowest tenth. */
export function crossingTimes(game: Game, leg: Crossing, departures: number = CROSSING.departures) {
  if (!Number.isInteger(departures) || departures < 1 || departures % 2 === 0)
    throw Error("expected an odd number of departures");
  const times = Array.from({ length: departures }, (_, i) =>
    secondsAcross(game, leg, (i * CROSSING.days * 24) / departures),
  ).sort((a, b) => a - b);
  return {
    median: times[Math.floor(departures / 2)] as number,
    p90: times[Math.ceil(0.9 * departures) - 1] as number,
  };
}
