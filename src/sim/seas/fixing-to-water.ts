import { dwight, OURS, rules as R, SEA, W } from "../../content/seas/fixing-to-words";
import { HULL, TICKS_PER_SECOND as second } from "../../content/tuning";
import { dist, TAU, type Vec, wrap } from "../geometry";
import { type Game, type GameEvent, ticksIn } from "../state";
import { patch } from "./fittings";
import { log, memory } from "./fixing-to";
import { graffiti } from "./free-frunkle";

export const dresser = (ours: Vec) => ({ x: ours.x + R.dresserX, y: ours.y + R.dresserY });

function mend(g: Game) {
  const f = memory(g).facts;
  f.rudder = g.called;
  f.repair = g.tick + R.repairs * second;
  return [log(W.fixedShip)];
}
export function message(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (!f?.rowing || g.battle || g.world.regions[g.region]?.name !== SEA) return;
  return {
    speaker: dwight,
    lines: [f.end === "corrected" ? W.permission : W.boat],
    answers: [
      { label: W.meant, reply: [] },
      { label: W.let, reply: [W.fixedShip] },
    ],
  };
}
export function reply(g: Game, choice: number | null) {
  delete memory(g).facts.rowing;
  return choice === 1 ? mend(g) : [];
}
export function sail(g: Game) {
  const { ship, tick } = g,
    f = memory(g).facts;
  if (ship.anchored) return [];
  const ours = g.world.islands.find((i) => i.name === OURS);
  if (!ours) throw Error(OURS);
  const d = dist(ship, ours);
  if (typeof f.angle === "number") {
    const angle = Math.atan2(ship.y - ours.y, ship.x - ours.x);
    const arc = Number(f.arc) + wrap(angle - f.angle);
    if (
      ship.speed > R.ropeSpeed ||
      ship.aground !== null ||
      d > ours.reach + R.slack ||
      arc < -R.backtrack
    ) {
      delete f.angle;
      delete f.arc;
      return [log(W.snag)];
    }
    if (arc >= TAU * R.turn) {
      delete f.angle;
      delete f.arc;
      f.safe = true;
      f.steps = R.restored;
      return [log(graffiti(g, W.lift).join(" ")), log(W.nineSteps)];
    }
    f.angle = angle;
    f.arc = arc;
    return [];
  }
  const events: GameEvent[] = [];
  const hit = (amount: number, text: string) => {
    ship.hull -= amount;
    events.push(log(text));
  };
  const gap = dist(ship, dresser(ours));
  if (gap < R.warning && !f.near) {
    f.near = true;
    events.push(log(W.furniture));
  }
  if (gap < R.collision && !f.bump) {
    f.bump = true;
    hit(R.damage, W.bump);
  }
  if (gap >= R.warning) {
    delete f.near;
    delete f.bump;
  }
  if (typeof f.fire === "number" && tick >= f.fire) {
    if (dist(ship, { x: Number(f.x), y: Number(f.y) }) < R.blast) hit(R.shot, W.hit);
    delete f.fire;
  }
  if (d <= R.range && tick >= Number(f.salute ?? 0)) {
    f.salute = tick + R.cooldown * second;
    if (f.end === "corrected") events.push(log(W.empty));
    else {
      f.x = ship.x;
      f.y = ship.y;
      f.fire = tick + R.salute * second;
      events.push(log(W.cannon));
    }
  }
  if (ship.speed > R.slow) delete f.rowing;
  else if (typeof f.rowing === "number" && tick >= f.rowing) {
    if (f.end !== "corrected") events.push(...mend(g));
    delete f.rowing;
  } else if (tick >= Number(f.nextBoat ?? 0)) {
    f.rowing = tick + R.approach * second;
    f.nextBoat = tick + R.cooldown * second;
    events.push(log(W.boat), log(W.warn));
  }
  return events;
}
export function tick(g: Game) {
  const f = memory(g).facts;
  if (f.mat === g.called && (g.ship.hull >= HULL.holed || g.tick >= Number(f.until))) {
    delete f.mat;
    delete f.until;
  }
  if (typeof f.repair === "number" && g.tick >= f.repair) {
    delete f.rudder;
    delete f.repair;
  }
  if (g.world.regions[g.region]?.name !== SEA || g.ship.anchored) {
    delete f.fire;
    delete f.rowing;
  }
  if (typeof f.band === "number" && f.end !== "corrected") {
    const verse = 1 + Math.floor((g.tick - f.band) / (R.verseSeconds * second));
    if (verse > R.verses) delete f.band;
    else if (verse !== f.verse) {
      f.verse = verse;
      const line = R.sung[verse];
      if (line) return [log(line)];
    }
  }
  return [];
}
export function leak(g: Game, events: GameEvent[]) {
  const f = memory(g).facts;
  if (f.mat === g.called && Number(f.until) > g.tick) return R.leak;
  if (!patch.fitted(g)) return 1;
  patch.remove(g);
  f.mat = g.called;
  f.until = g.tick + ticksIn(R.patchDays);
  events.push(log(W.using));
  return R.leak;
}
