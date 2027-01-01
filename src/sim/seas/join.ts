import type { Answer, SeaClaims } from "../../content/claiming";
import { DEEP, PILOTS } from "../../content/deep";

import {
  CURFEW,
  GLARE,
  rules as r,
  SEA,
  words as w,
} from "../../content/seas/over-my-dead-body-words";
import { dist } from "../geometry";
import type { SeaMemory } from "../sea-memory";
import { type Game, type GameEvent, isHeld, isNight, ticksIn } from "../state";
import { cursed } from "./much-obliged-water";

const facts = (g: Game) => g.seas[SEA]?.facts;
const log = (text: string): GameEvent => ({ type: "claim-log", text });
export function carved(g: Game) {
  return facts(g)?.[`curse:${g.called}`] === true;
}
export function carve(g: Game, memory: SeaMemory) {
  memory.facts[`curse:${g.called}`] = true;
  return [log(w.carved)];
}
export function curse(g: Game, id: number) {
  const f = facts(g);
  if (!f || !carved(g)) return [];
  f[`unlucky:${id}`] = g.tick + ticksIn(r.week);
  return [log(w.unlucky)];
}
export function luck(g: Game, id: number) {
  return Number(facts(g)?.[`unlucky:${id}`]) > g.tick ? r.luck : 1;
}
export function callWeather(which: "midnight" | "noon"): NonNullable<Answer["act"]> {
  return (g) => {
    const f = facts(g);
    if (!f) throw Error("missing sea perk");
    f[`used:${g.region}`] = true;
    f.weather = which;
    f.until = g.tick + ticksIn(r.friends);
    return [log(which === "noon" ? w.day : w.night)];
  };
}
export function weather(g: Game) {
  const f = facts(g);
  return f && Number(f.until) > g.tick ? f.weather : undefined;
}
export function hazards(g: Game) {
  const crag = g.world.islands.find((i) => i.name === CURFEW);
  const tomb = g.world.islands.find((i) => i.name === GLARE);
  if (!crag || !tomb) return;
  const f = facts(g);
  return {
    bats: f?.end || f?.box ? undefined : { x: crag.x, y: crag.y - crag.reach - r.batDistance },
    bar: { x: tomb.x + Number(f?.bar ?? 0) * r.barStep, y: tomb.y + tomb.reach + r.barDistance },
  };
}
export const effects: NonNullable<SeaClaims["effects"]> = (g, e) => {
  const f = facts(g);
  if (!f) return;
  if (Number(f.pale) > g.tick) {
    e.speed *= r.slow;
    e.gather *= r.slow;
  }
  if (f.end === "nip") {
    if (isNight(g)) e.sight *= r.light;
    else if (
      g.world.regions[g.region]?.name === SEA ||
      Math.abs((g.tick % ticksIn(1)) - ticksIn(r.noon)) < ticksIn(r.span)
    )
      e.sight *= r.squint;
  }
  if (f.rain) e.speed *= r.rain;
  if (weather(g) === "midnight") e.pirates = 0;
  if (weather(g) === "noon") {
    e.sight *= r.far;
    e.dodge *= r.dazzle;
  }
  if (Number(f.blind) > g.tick) e.sight = 0;
};
export const battle: NonNullable<SeaClaims["onBattle"]> = (g, how) => {
  const f = facts(g);
  if (!f || f.boat === undefined || how === "round" || how === "won") return [];
  g.boats = g.boats.filter((b) => b.id !== f.boat);
  delete f.boat;
  return [];
};
export function hunted(g: Game) {
  const f = facts(g);
  return f?.hunt === true || (f?.end === "list" && cursed(g));
}
export const pass: NonNullable<SeaClaims["onTick"]> = (g, tools) => {
  const f = facts(g);
  if (!f) return [];
  const events: GameEvent[] = [];
  if (f.end === "wrap") {
    f.rain = g.ship.speed < r.windup && tools.weatherAt(g, g.ship).force > 0;
  }
  const here = g.world.regions[g.region];
  if (!here) return events;
  if (
    !g.ship.anchored &&
    hunted(g) &&
    !(cursed(g) && g.seas["Much Obliged"]?.facts.warning) &&
    tools.countsAsSea(here) &&
    !f[`called:${g.region}`] &&
    !isHeld(g) &&
    here.name !== "The Reasonable Sea" &&
    tools.regionAt(g.world, g.ship).id === g.region
  ) {
    f[`called:${g.region}`] = true;
    const fight = tools.challenge(g, w.callers, "brig", ["guns", "muskets"], r.range, {
      alone: true,
      hands: r.callers,
    });
    f.boat = fight.id;
    return [log(w.boat), log(f.pair ? `${w.knock} ${w.rinky}` : w.knock), ...fight.events];
  }
  if (here.name !== SEA) {
    delete f.side;
    return events;
  }
  const danger = hazards(g);
  if (!danger) return events;
  const side = g.ship.x < here.x + r.offset;
  if (f.side !== undefined && f.side !== side) {
    f.blind = g.tick + ticksIn(r.blind);
    events.push(log(w.blind));
    const pilot = tools.deepPilot(g);
    if (
      pilot &&
      !f.stopped &&
      !g.ship.anchored &&
      Math.abs(g.ship.x - here.x - r.offset) < r.warning
    ) {
      f.stopped = true;
      Object.assign(g.ship, { speed: 0, sail: 0, rudder: 0, turn: 0 });
      delete g.course;
      events.push(
        log(DEEP.join(pilot.name) + (pilot === PILOTS["The Afterglow"] ? ` ${DEEP.hat}` : "")),
      );
    }
  }
  f.side = side;
  function warn(key: string, close: boolean, line: string) {
    if (close && !f?.[key]) events.push(log(line));
    if (f) f[key] = close;
  }
  warn("line", Math.abs(g.ship.x - here.x - r.offset) < r.warning, w.warning);
  const bats = danger.bats ? dist(g.ship, danger.bats) : Infinity;
  warn("wings", bats < r.warning, w.wings);
  if (bats < r.bite && !(Number(f.pale) > g.tick)) {
    f.pale = g.tick + ticksIn(r.rest);
    events.push(log(w.bite));
  }
  const sand = dist(g.ship, danger.bar);
  warn("sand", sand < r.warning, w.sand);
  if (sand > r.watch && g.tick % ticksIn(r.shift) === 0) f.bar = f.bar ? 0 : 1;
  if (sand < r.sand && !f.ground) {
    g.ship.hull = Math.max(0, g.ship.hull - r.scrape);
    g.ship.speed = 0;
    events.push(log(w.scrape));
    if (!g.ship.hull) {
      tools.loseShip(g, "sunk");
      return [...events, { type: "sunk" }];
    }
  }
  f.ground = sand < r.sand;
  return events;
};
