import { OPPOSITE } from "../../content/names";
import { rules as breath } from "../../content/seas/breathes-out";
import { nadia, print, rules as r, words as w } from "../../content/seas/the-united-words";
import { DISC, TICKS_PER_SECOND } from "../../content/tuning";
import { hostile, scatter } from "../boats";
import { depthAt } from "../depths";
import { dist, polar, TAU, type Vec, wrap } from "../geometry";
import { affront } from "../meeting";
import { meet } from "../powers";
import type { SeaTools } from "../sea-tools";
import { type Command, type Game, type GameEvent, refuse } from "../state";
import { coastRadius, type Region, regionAt } from "../world";
import { founder } from "../wrecks";
import { mouth } from "./breathes-out-water";
import { clear, diver, facts, hasSub, log } from "./dive";
import { unattended } from "./finders-ledger";

export const cell = (p: Vec) => `depth:${Math.floor(p.x / r.cell)},${Math.floor(p.y / r.cell)}`;
export function atMouth(g: Game, sea: Region, at: Vec) {
  return sea.name === OPPOSITE && dist(at, mouth(g)) <= breath.mouth;
}
export function canDive(g: Game) {
  const sea = regionAt(g.world, g.ship);
  return (
    hasSub(g) &&
    sea.ring !== "deep" &&
    sea.ring !== "hub" &&
    !atMouth(g, sea, g.ship) &&
    depthAt(g.world, g.ship) !== "ocean" &&
    Math.hypot(g.ship.x, g.ship.y) < DISC.radius
  );
}
export function wreckAt(g: Game, sea: Region) {
  if (sea.ring === "hub" || sea.ring === "stopover" || facts(g)?.[`raised${sea.id}`]) return;
  const i = g.world.islands.find((i) => i.region === sea.id);
  if (!i) return;
  for (let n = 0; n < print.rays; n++) {
    const offset = polar((n * TAU) / print.rays, i.reach + r.wreckOffset);
    const p = { x: i.x + offset.x, y: i.y + offset.y };
    if (regionAt(g.world, p) === sea && g.world.islands.every((l) => dist(l, p) > l.reach))
      return p;
  }
}
export function target(g: Game) {
  const sub = diver(g);
  if (!sub?.loaded || !sub.air || regionAt(g.world, sub).name === "The Reasonable Sea") return;
  return g.boats
    .filter(
      (b) =>
        b.captain === undefined &&
        dist(b.ship, sub) <= r.range &&
        regionAt(g.world, b.ship).id === g.region,
    )
    .sort((a, b) => dist(a.ship, sub) - dist(b.ship, sub))[0];
}
export function diveOrder(g: Game, command: Command, tools: SeaTools): GameEvent[] {
  const state = facts(g);
  if (!state) return refuse("not-now");
  const sub = diver(g);
  if (!sub) {
    if (command.type !== "submarine" || command.action !== "dive" || !canDive(g))
      return refuse("not-now");
    delete g.course;
    g.work = null;
    Object.assign(g.ship, { anchored: true, speed: 0, sail: 0, rudder: 0 });
    Object.assign(state, {
      dive: g.tick,
      x: g.ship.x,
      y: g.ship.y,
      angle: g.ship.heading,
      power: 0,
      helm: 0,
    });
    return unattended(g, tools);
  }
  if (command.type === "rudder") {
    state.helm = command.to;
    return [];
  }
  if (command.type === "sail") {
    state.power = command.set;
    return [];
  }
  if (command.type !== "submarine") return refuse("engaged");
  if (command.action === "return" && dist(sub, g.ship) <= r.reach) {
    const events = [log(nadia.boots)];
    if (state.find && tools.roomFor(g, "salvage") >= r.salvage) {
      g.ship.hold.salvage += r.salvage;
      state[`raised${g.region}`] = true;
      events.push(log(w.recovered));
    }
    clear(g);
    return events;
  }
  const boat = target(g);
  if (command.action !== "fire" || !boat) return refuse("not-now");
  state.firedShot = true;
  if (boat.flag) meet(g, boat.flag);
  affront(g, boat, "attacked");
  scatter(g);
  boat.ship.hull -=
    boat.ship.kind === "frigate" || boat.ship.kind === "leviathan" ? r.large : r.small;
  if (boat.ship.hull <= 0) founder(g, boat);
  else boat.mood = "chasing";
  return [log([w.fire, boat.name].join(" · "))];
}
export function passDive(g: Game, tools: SeaTools): GameEvent[] {
  const sub = diver(g),
    state = facts(g);
  if (!sub || !state) return [];
  const events: GameEvent[] = [];
  const angle = wrap(sub.angle + (Number(state.helm) * r.turn) / TICKS_PER_SECOND);
  const off = polar(angle, (r.speed * sub.power) / TICKS_PER_SECOND);
  const to = { x: sub.x + off.x, y: sub.y + off.y };
  const sea = regionAt(g.world, to);
  state.angle = angle;
  if (
    sea.id !== g.region ||
    atMouth(g, sea, to) ||
    Math.hypot(to.x, to.y) >= DISC.radius ||
    depthAt(g.world, to) === "ocean"
  ) {
    state.angle = wrap(angle + Math.PI);
    state.power = 0;
    events.push(log(w.creak));
  } else if (
    g.world.islands.every((i) => dist(i, to) > coastRadius(i, Math.atan2(to.y - i.y, to.x - i.x)))
  ) {
    Object.assign(state, to);
    if (!state[cell(to)]) {
      state[cell(to)] = true;
      state.marks = Number(state.marks ?? 0) + 1;
    }
    const wreck = wreckAt(g, sea);
    if (wreck && dist(to, wreck) <= r.sight) state[`wreck${sea.id}`] = true;
    if (wreck && dist(to, wreck) <= r.reach && !state.find) {
      state.find = true;
      events.push(log(w.wreck));
    }
  }
  if (!sub.air && !state.surface) {
    state.surface = true;
    events.push(log(w.surface));
  }
  if (g.world.regions[g.region]?.name === "The Reasonable Sea") return events;
  if (
    !tools.sheltered(g) &&
    (state.hit === undefined || g.tick - Number(state.hit) >= r.volley * TICKS_PER_SECOND) &&
    g.boats.some((b) => hostile(g, b) && dist(g.ship, b.ship) < r.reach)
  ) {
    state.hit = g.tick;
    g.ship.hull -= r.wear;
    events.push(log(w.hit));
  }
  if (
    g.ship.hull <= 0 ||
    (state.surface &&
      !tools.sheltered(g, sub) &&
      g.boats.some((b) => hostile(g, b) && dist(sub, b.ship) < r.reach))
  ) {
    tools.loseShip(g, "battle");
    return [...events, { type: "sunk" }];
  }
  return events;
}
