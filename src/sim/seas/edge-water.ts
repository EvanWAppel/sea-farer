import { bleedingEdge, EDGE, MARKET } from "../../content/seas/bleeding-edge";
import { DISC, TICKS_PER_SECOND } from "../../content/tuning";
import { dist, type Vec } from "../geometry";
import { next } from "../rng";
import type { Handling, Ship } from "../sailing";
import { remember, written } from "../sea-memory";
import { type Game, type GameEvent, ticksIn } from "../state";
import { regionAt } from "../world";
import { getUp } from "./afterglow";

export function stopAtRail(g: Game, at: Vec) {
  if (!g.seas[MARKET]?.facts.rail) return;
  const r = Math.hypot(at.x, at.y),
    rail = DISC.radius - EDGE.railInset;
  if (r <= rail || regionAt(g.world, at).name !== MARKET) return;
  at.x *= rail / r;
  at.y *= rail / r;
}

export function marketHandling(g: Game, at: Vec, h: Handling, ship: Ship = g.ship) {
  if (Math.hypot(at.x, at.y) > DISC.radius - DISC.edge && regionAt(g.world, at).name === MARKET) {
    // A ship can work back along the rail even when the current outruns her.
    const inward = at.x * Math.cos(ship.heading) + at.y * Math.sin(ship.heading) < 0;
    h.current *= g.seas[MARKET]?.facts.rail && ship.sail && inward ? EDGE.returnPull : EDGE.pull;
  }
  if (ship !== g.ship) return;
  const until = g.seas[MARKET]?.facts.cut;
  if (typeof until === "number" && g.tick < until) {
    h.speed *= EDGE.drag;
    h.thrust *= EDGE.drag;
  }
}

export function shakes(g: Game, id: number) {
  return (
    g.seas[MARKET]?.facts.rail === false &&
    id % EDGE.follows !== 0 &&
    Math.hypot(g.ship.x, g.ship.y) > DISC.radius - EDGE.escape
  );
}
export function crewMood(g: Game) {
  const f = g.seas[MARKET]?.facts;
  if (typeof f?.ashamedUntil === "number" && g.tick < f.ashamedUntil) return EDGE.day;
  if (typeof f?.oddUntil === "number" && g.tick < f.oddUntil) return EDGE.odd;
}

/** Both boats keep their original course. A change of speed or heading dodges them. */
export function passing(g: Game) {
  const f = g.seas[MARKET]?.facts;
  if (
    !f ||
    typeof f.cross !== "number" ||
    typeof f.x !== "number" ||
    typeof f.y !== "number" ||
    typeof f.heading !== "number"
  )
    return;
  const t = (g.tick - f.cross) / TICKS_PER_SECOND;
  if (Math.abs(t) > EDGE.warning) return;
  const d = t * (f.joy ? EDGE.racing : EDGE.quietSpeed);
  return {
    x: f.x - Math.sin(f.heading) * d,
    y: f.y + Math.cos(f.heading) * d,
    heading: f.heading,
    kind: f.joy ? "joy" : "silent",
  };
}

export function marketWater(g: Game, region = regionAt(g.world, g.ship).id): GameEvent[] {
  const { ship, world, tick } = g;
  if (world.regions[region]?.name !== MARKET || written(world, region) !== bleedingEdge) return [];
  const f = remember(g, bleedingEdge).facts;
  const events: GameEvent[] = [];
  const say = (text: string) => events.push({ type: "claim-log", text });
  if (typeof f.cut === "number" && tick >= f.cut) {
    delete f.cut;
    say(EDGE.cut);
  }
  if (ship.anchored) return events;
  if (f.kind !== undefined) {
    const farm = world.islands.find((i) => i.name === "Holdfast");
    const near = farm && dist(farm, ship) < farm.reach + EDGE.kelpReach;
    if (near && !f.near) {
      if (f.kind) say(EDGE.wave);
      else if (!f.caught || next(g.rng) < EDGE.catch) {
        f.caught = true;
        f.cut = tick + EDGE.cutSeconds * TICKS_PER_SECOND;
        say(EDGE.cling);
      }
    }
    f.near = !!near;
  }
  if (
    f.rail === false &&
    tick % ticksIn(1) === 0 &&
    ship.hands > Math.max(1, g.people.length) &&
    next(g.rng) < EDGE.riderLoss
  ) {
    const was = ship.hands;
    ship.hands--;
    say(EDGE.hand);
    events.push(...getUp(g, ship, was));
  }
  if (tick % (EDGE.traffic * TICKS_PER_SECOND) === 0) {
    const { heading, speed } = ship;
    const x = ship.x + Math.cos(heading) * speed * EDGE.warning;
    const y = ship.y + Math.sin(heading) * speed * EDGE.warning;
    const joy = next(g.rng) < EDGE.joy;
    const run = EDGE.warning * (joy ? EDGE.racing : EDGE.quietSpeed);
    const clear = world.islands.every((i) => {
      const along = Math.max(
        -run,
        Math.min(run, (i.y - y) * Math.cos(heading) - (i.x - x) * Math.sin(heading)),
      );
      return (
        Math.hypot(i.x - x + along * Math.sin(heading), i.y - y - along * Math.cos(heading)) >
        i.reach + EDGE.reach
      );
    });
    if (clear && Math.hypot(x, y) + run < DISC.radius) {
      Object.assign(f, {
        x,
        y,
        heading,
        joy,
        cross: tick + EDGE.warning * TICKS_PER_SECOND,
        hit: false,
      });
      say(joy ? EDGE.racingBy : EDGE.silent);
    }
  }
  const boat = passing(g);
  if (boat && !f.hit && dist(boat, ship) < EDGE.reach) {
    f.hit = true;
    ship.hull -= Math.min(Math.max(0, ship.hull - EDGE.afloat), f.joy ? EDGE.scrape : EDGE.bump);
    say(EDGE.hit);
  }
  return events;
}
