import { LEVELS } from "../../content/levels";
import { places as p, rules as r, SEA } from "../../content/seas/inherent-vice-words";
import { things } from "../../content/seas/things";
import { HULL, TICKS_PER_SECOND } from "../../content/tuning";
import { dist, polar, TAU, type Vec, wrap } from "../geometry";
import type { Game, GameEvent } from "../state";
import { hornUntil } from "./things";

export const offset = (a: Vec, b: Vec) => ({ x: a.x + b.x, y: a.y + b.y });
const local = (g: Game) => g.world.regions[g.region]?.name === SEA;
const turned = (g: Game, from: number) =>
  Math.abs(wrap(g.ship.heading - from)) >= Math.PI * r.about;
const front = (g: Game) => `front:${g.called}`;

export function fitted(g: Game) {
  return typeof g.seas[SEA]?.facts[front(g)] === "number";
}
export function fit(g: Game, { remember }: import("../sea-tools").SeaTools): GameEvent[] {
  remember(g, { sea: SEA }).facts[front(g)] = g.ship.heading;
  return [{ type: "claim-log", text: p.fitted }];
}

export function checkFront(g: Game): GameEvent[] {
  const f = g.seas[SEA]?.facts;
  const heading = f?.[front(g)];
  if (f && typeof heading === "number" && turned(g, heading)) {
    delete f[front(g)];
    return [{ type: "claim-log", text: p.gone }];
  }
  return [];
}
export function tail(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (!local(g) || !f || f.lost || typeof f.heading !== "number") return;
  return {
    ...offset(g.ship, polar(g.ship.heading, -r.tail * LEVELS.mile)),
    heading: g.ship.heading,
    fishing: !!f.fishing,
  };
}
export function noticeRange(g: Game, distance: number) {
  if (!g.seas[SEA]) return 1;
  if (distance > r.close && fitted(g)) return 0;
  return tail(g) ? r.sight : 1;
}

export function water(g: Game) {
  const f = g.seas[SEA]?.facts;
  const sea = g.world.regions[g.region];
  const ship = g.ship;
  const events: GameEvent[] = [];
  if (!sea || !local(g) || !f || ship.anchored) return events;
  const say = (text: string) => events.push({ type: "claim-log", text });
  const c = r.circle,
    centre = offset(sea, c);
  if (!f.lost) {
    if (typeof f.heading !== "number") {
      f.heading = ship.heading;
      say(p.spy);
    }
    const turnedBack = turned(g, Number(f.heading));
    if (turnedBack && !f.fishing) say(p.fish);
    f.fishing = turnedBack;
  }
  // The six gaps stay put. The current carries the ship past them even under bare poles.
  const distance = dist(ship, centre);
  const caught =
    distance <= c.radius || (typeof f.angle === "number" && distance <= c.radius + c.clear);
  const until = hornUntil(g);
  if (until <= g.tick) delete f.cleared;
  if (caught && until > g.tick) {
    if (f.cleared !== until) say(things.interchange);
    f.cleared = until;
    f.lost = true;
    delete f.angle;
  } else if (caught) {
    if (typeof f.angle !== "number") {
      say(p.turn);
      if (!f.lost) say(p.lost);
      f.lost = true;
      f.angle = Math.atan2(ship.y - centre.y, ship.x - centre.x);
    }
    const angle = Number(f.angle) + TAU / (c.seconds * TICKS_PER_SECOND);
    const leave =
      ship.sail > 0 &&
      Math.abs(wrap(angle * c.lanes)) / c.lanes < c.gap &&
      Math.cos(ship.heading - angle) > r.outward;
    Object.assign(ship, offset(centre, polar(angle, c.radius + (leave ? c.clear : 0))));
    if (leave) delete f.angle;
    else f.angle = angle;
  } else delete f.angle;

  const canvas = r.canvas,
    at = offset(sea, canvas);
  const x = ship.x - at.x;
  const inside = Math.abs(x) < canvas.width / 2 && Math.abs(ship.y - at.y) < canvas.depth / 2;
  if (inside && !f.inside && (typeof f.hole !== "number" || Math.abs(f.hole - x) > canvas.tear)) {
    f.hole ??= x;
    const was = ship.hull;
    ship.hull = Math.max(0, was - canvas.damage);
    say(p.crash);
    if (was >= HULL.holed && ship.hull < HULL.holed) events.push({ type: "holed" });
  }
  f.inside = inside;
  return events;
}
