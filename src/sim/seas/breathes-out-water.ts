import { OPPOSITE as SEA } from "../../content/names";
import { labels as l, rules as r } from "../../content/seas/breathes-out";
import { locals, words as w } from "../../content/seas/breathes-out-words";
import { SEA as home } from "../../content/seas/reasonable";
import { DAY_SECONDS, TICKS_PER_SECOND as hz } from "../../content/tuning";
import { dist, polar, TAU, type Vec } from "../geometry";
import { next } from "../rng";
import type { Handling, Ship } from "../sailing";
import type { SeaMemory } from "../sea-memory";
import type { SeaTools } from "../sea-tools";
import type { Boat, Game, GameEvent } from "../state";

const log = (text: string): GameEvent => ({ type: "claim-log", text });
export function mouth(g: Game) {
  const s = g.world.regions.find((s) => s.name === SEA);
  if (!s) throw Error(SEA);
  return { x: s.x + r.centre.x, y: s.y + r.centre.y };
}
export function beacon(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (f?.end === "cork") return mouth(g);
  if (f?.tow) return g.ship;
  if (typeof f?.x === "number" && typeof f.y === "number") return { x: f.x, y: f.y };
  return g.world.islands.find((i) => i.name === locals[1].island);
}
export function rocks(at: Vec) {
  return r.rocks.map(([x, y]) => ({ x: at.x + x, y: at.y + y }));
}
export function patrol(g: Game, at: Vec) {
  const f = g.seas[SEA]?.facts;
  if (!g.seas[SEA]?.arrived || f?.end || f?.beaten || f?.deal || Number(f?.patrol ?? 0) > g.tick)
    return;
  const offset = polar((TAU * g.tick) / (r.watch * hz), r.patrol);
  return { x: at.x + r.centre.x + offset.x, y: at.y + r.centre.y + offset.y };
}
function inWaters(g: Game, at: Vec, name: string) {
  if (at === g.ship) return g.world.regions[g.region]?.name === name;
  const sea = g.world.regions.find((s) => s.name === name);
  if (!sea) return false;
  const distance = dist(sea, at);
  return !g.world.regions.some((s) => dist(s, at) < distance);
}
export function gasp(g: Game, back = false) {
  const centre = mouth(g);
  for (const ship of [g.ship, ...g.boats.map((b) => b.ship)]) {
    if (!inWaters(g, ship, SEA)) continue;
    const angle = Math.atan2(centre.y - ship.y, centre.x - ship.x);
    const off = polar(angle, back ? -r.yard : r.yard);
    ship.x += off.x;
    ship.y += off.y;
  }
}
export function shoved(g: Game) {
  const f = g.seas[SEA]?.facts;
  return f?.used === g.region && Number(f.shove) > g.tick;
}
export function quietHere(g: Game) {
  return g.seas[SEA]?.facts.end === "cork" && g.world.regions[g.region]?.name !== home;
}
export function handling(g: Game, at: Vec, ship: Ship, h: Handling, own = true) {
  const f = g.seas[SEA]?.facts;
  if (own && f?.end === "cork" && !inWaters(g, at, home)) {
    const factor = ship.drive === "sail" ? r.sail : r.quiet;
    h.speed *= factor;
    h.thrust *= factor;
  }
  if (ship === g.ship && shoved(g)) h.thrust = Math.max(h.thrust, r.wind);
  if (f?.end || f?.beaten || !inWaters(g, at, SEA)) return;
  const pressure = r.pressure / (1 + dist(mouth(g), at) / r.reach);
  h.rimward = pressure;
  if (ship === g.ship && f?.tow) {
    const factor = f.long ? r.longHaul : r.haul;
    h.speed *= factor;
    h.thrust *= factor;
  }
}
export function notice(g: Game, range: number) {
  const f = g.seas[SEA]?.facts;
  if (Number(f?.horn) > g.tick || Number(f?.loud) > g.tick) return Math.max(range, r.audible);
  return quietHere(g) ? range * r.notice : range;
}
export function cleared(g: Game, b: Boat) {
  return (
    Number(g.seas[SEA]?.facts.horn) > g.tick &&
    b.captain === undefined &&
    (b.ship.kind === "skiff" || b.ship.kind === "cutter") &&
    dist(g.ship, b.ship) < r.audible
  );
}
export function bite(g: Game, target: Ship, events: GameEvent[]) {
  if (target !== g.ship || !g.seas[SEA]?.facts.goose) return 0;
  const roll = next(g.rng);
  if (roll >= r.bite * 2) return 0;
  const crew = roll >= r.bite;
  events.push(log(l.bites[crew ? 1 : 0]));
  return crew ? r.odds : -r.odds;
}
function chatter(g: Game, f: SeaMemory["facts"]) {
  const day = hz * DAY_SECONDS;
  if (g.tick % day === r.midnight * day) return w.asleepYet;
  if (g.tick % day === r.midnight * day + r.quietAfter * hz) return w.like;
  if (g.tick < Number(f.speak ?? 0) || g.ship.anchored) return;
  const near = g.boats.some((b) => b.captain === undefined && dist(b.ship, g.ship) < r.reach);
  if (near && g.ship.sail === 1) {
    f.speak = g.tick + r.whisper * hz;
    f.loud = g.tick + r.quietAfter * hz;
    return w.sneak;
  }
  if (
    g.tick % (r.whisper * hz) === 0 &&
    !g.world.islands.some((i) => dist(i, g.ship) < i.reach + r.far)
  )
    return w.hatAgain;
}
export function passWater(g: Game, m: SeaMemory, here: boolean, t: SeaTools) {
  const f = m.facts,
    events: GameEvent[] = [];
  if (f.used !== undefined && f.used !== g.region) {
    delete f.used;
    delete f.shove;
  }
  if (
    f.end === "word" &&
    !g.memory.active &&
    !g.memory.read &&
    !g.claims.reply &&
    !g.battle &&
    !g.meeting
  ) {
    const line = chatter(g, f);
    if (line) events.push(log(line));
  }
  if (f.goose && g.tick % (hz * DAY_SECONDS) === 0) events.push(log(l.sandwich));
  if (!here) {
    if (f.tow) {
      delete f.tow;
      events.push(log(l.parted));
    }
    return events;
  }
  const sea = g.world.regions[g.region];
  if (!sea) throw Error(SEA);
  const elapsed = g.tick - Number(f.boo);
  if (elapsed === hz * r.hic) events.push(log(w.hic), log(w.writing));
  if (elapsed > 0 && elapsed % (hz * r.hic) === 0) gasp(g);
  if (elapsed % (hz * r.hic) === hz * r.rockSeconds) gasp(g, true);
  if (g.ship.anchored || g.battle) return events;
  if (f.tow && g.tick >= Number(f.check)) {
    f.check = g.tick + r.partAfter * hz;
    if (g.ship.sail === 2 && next(g.rng) < r.partChance) {
      delete f.tow;
      f.x = g.ship.x;
      f.y = g.ship.y;
      events.push(log(l.parted));
    }
  }
  const p = patrol(g, sea);
  if (p && dist(p, g.ship) <= r.hail) {
    f.patrol = g.tick + r.return * hz;
    const battle = t.challenge(g, l.patrol, "brig", ["guns", "guns", "muskets"], r.range);
    f.foe = battle.id;
    f.watch = true;
    events.push(...battle.events);
  }
  return events;
}

export function onSail(g: Game): GameEvent[] {
  const f = g.seas[SEA]?.facts,
    sea = g.world.regions[g.region];
  if (!f || !sea || g.ship.anchored || g.tick < Number(f.clear ?? 0)) return [];
  if (!rocks(sea).some((p) => dist(p, g.ship) <= r.shoal)) return [];
  g.ship.hull = Math.max(0, g.ship.hull - r.damage);
  f.clear = g.tick + hz * r.clear;
  return [log(l.rock)];
}
