import { agents, GREEN, greenwood, SEA, WATER as W } from "../../content/seas/greenwood";
import { depthAt } from "../depths";
import { dist, polar, TAU, type Vec } from "../geometry";
import { next, seedRng } from "../rng";
import { remember, resultOf } from "../sea-memory";
import { addPermanentSite } from "../sites";
import type { Boat, Game, GameEvent } from "../state";
import { strengthNow, strengthOf } from "../strength";

import { atCoast } from "../world";
import { wearing } from "./greenwood";

const ahead = (p: Vec, heading: number, distance: number) => {
  const offset = polar(heading, distance);
  return { x: p.x + offset.x, y: p.y + offset.y };
};

export function perils(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (!f || g.world.regions[g.region]?.name !== SEA) return {};
  const age = g.tick - Number(f.logAt);
  const log =
    age < W.length && !f.hit
      ? { x: Number(f.logX) + (W.drift * age) / W.length, y: Number(f.logY) }
      : undefined;
  const since = g.tick - Number(f.bedAt);
  const bed =
    since < W.warning + W.visible
      ? { x: Number(f.bedX), y: Number(f.bedY), near: f.near === true, risen: since >= W.warning }
      : undefined;
  return { log, bed };
}

// Both marks use the same symbol. Their positions must survive finding the first one.
export function rumours(g: Game) {
  const region = g.world.regions[g.region],
    m = g.seas[SEA];
  if (
    !region ||
    !m?.facts.blessing ||
    region.name === SEA ||
    !region.difficulty ||
    region.ring === "hub" ||
    resultOf(g, greenwood) !== "mulch"
  )
    return [];
  const rng = seedRng(`${g.seed}:rumours:${region.id}`);
  const direction = next(rng) * TAU;
  const real = next(rng) < 0.5;
  const marks: (Vec & { key: string; real: boolean })[] = [];
  for (const side of [0, 1]) {
    const key = `rumour:${region.id}:${side}`;
    if (m.facts[key]) continue;
    for (let i = 0; i < W.bearings / 2; i++) {
      const p = ahead(region, direction + side * Math.PI + (i * TAU) / W.bearings, W.radius);
      if (g.world.islands.some((l) => dist(l, p) < l.reach + W.separation)) continue;
      if (g.world.sites.some((s) => dist(s, p) < W.separation)) continue;
      marks.push({ ...p, key, real: real === (side === 0) });
      break;
    }
  }
  return marks;
}
export function passWater(g: Game): GameEvent[] {
  const { ship, tick, world, region } = g;
  const events: GameEvent[] = [];
  const log = (text: string) => events.push({ type: "claim-log", text });
  if (world.regions[region]?.name !== SEA) {
    if (g.seas[SEA]?.facts.blessing)
      for (const mark of rumours(g)) {
        if (dist(ship, mark) > W.reach) continue;
        remember(g, greenwood).facts[mark.key] = true;
        if (mark.real) addPermanentSite(world, g, "wreck", mark, W.stock, { island: null, region });
        log(mark.real ? W.found : W.empty);
      }
    return events;
  }
  const f = remember(g, greenwood).facts;
  if (ship.anchored) {
    const shore = world.islands.find((i) => i.region === region && atCoast(i, ship));
    if (shore) f[`visit:${shore.name}`] = true;
  }
  function clear(distance: number, open: (p: Vec) => boolean) {
    for (let i = 0; i < W.bearings; i++) {
      const p = ahead(ship, ship.heading + (i * TAU) / W.bearings, distance);
      if (open(p)) return p;
    }
  }
  if (!ship.anchored && (f.logAt === undefined || tick - Number(f.logAt) >= W.logGap)) {
    const p = clear(W.ahead, (at) => !world.islands.some((i) => dist(i, at) < i.reach + W.hit));
    if (p) {
      Object.assign(f, { logAt: tick, logX: p.x, logY: p.y, hit: false });
      log(W.warnLog);
    }
  }
  if (
    (f.bedAt === undefined || tick - Number(f.bedAt) >= W.between) &&
    depthAt(world, ship) === "deep"
  ) {
    const near = next(g.rng) < W.near;
    const p = clear(near ? W.ahead : W.far, (at) => depthAt(world, at) === "deep");
    if (p) {
      Object.assign(f, { bedAt: tick, bedX: p.x, bedY: p.y, near });
      if (near) log(W.rising);
    }
  }
  const danger = perils(g);
  if (!ship.anchored && danger.log && dist(ship, danger.log) < W.hit) {
    f.hit = true;
    ship.hull = Math.min(ship.hull, W.hole);
    log(W.strike);
    events.push({ type: "holed" });
  }
  const bed = danger.bed;
  if (bed && tick - Number(f.bedAt) === W.warning) {
    log(f.breached ? W.splash : agents.crew);
    f.breached = true;
    if (bed.near && dist(ship, bed) < W.swamp) {
      ship.hull -= W.damage;
      ship.speed = 0;
      f.bailing = tick + W.lost;
      log(W.soaked);
    }
  }
  return events;
}
export function seaRemark(g: Game, boat: Boat) {
  const notes: string[] = [];
  if (wearing(g)) notes.push(GREEN.remark);
  if (g.seas[SEA]?.facts.blessing && resultOf(g, greenwood) === "skelly") {
    if (boat.kind === "trader") notes.push(W.prices);
    if (boat.kind === "pirate") {
      if (strengthNow(g) > strengthOf(boat.ship)) notes.push(W.bluff);
      if (boat.lead !== undefined || g.boats.some((b) => b.lead === boat.id)) notes.push(W.ambush);
    }
  }
  return notes.join(" ");
}
