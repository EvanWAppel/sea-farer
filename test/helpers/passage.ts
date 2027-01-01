import { HULLS, type HullId } from "../../src/content/hulls";
import { CROSSING, DISC, HULL, TICKS_PER_SECOND as S } from "../../src/content/tuning";
import { moor } from "../../src/sim/berth";
import { passDepth, passLeak, returningHome, sailingAccess, tooDeepAt } from "../../src/sim/deeps";
import { type Crossing, isWithin, sameWaters } from "../../src/sim/depths";
import type { Game } from "../../src/sim/game";
import { dist, polar, type Vec } from "../../src/sim/geometry";
import { handlingOf } from "../../src/sim/handling";
import { edgeRisk, LARGE, steerFor } from "../../src/sim/pilot";
import { sail } from "../../src/sim/sailing";
import { accessOf } from "../../src/sim/waterway";
import { islandById } from "../../src/sim/world";

function underway(game: Game, kind: HullId, at: Vec, heading: number, tick: number) {
  const ship = {
    ...game.ship,
    x: at.x,
    y: at.y,
    kind,
    heading,
    anchored: false,
    hands: HULLS[kind].minHands,
    sail: 2 as const,
  };
  return { ...game, ship, tick, world: { ...game.world } };
}

/** Measure the whole passage, stopping on a refusal just as the helm does. */
export function passage(
  game: Game,
  kind: HullId,
  tick: number,
  leg: Crossing | [number, number],
  reverse = false,
  timeout: number = CROSSING.timeoutSeconds,
) {
  const { world } = game;
  const islands = Array.isArray(leg);
  const from = islands ? islandById(world, leg[0]) : reverse ? leg.to : leg.from;
  const to = islands ? islandById(world, leg[1]) : reverse ? leg.from : leg.to;
  const heading = Math.atan2(to.y - from.y, to.x - from.x);
  const start = Array.isArray(leg)
    ? moor(islandById(world, leg[0]), heading, kind)
    : reverse
      ? leg.end
      : leg.start;
  const g = underway(game, kind, start, heading, tick);
  const { ship } = g;
  if (!islands) g.course = { x: to.x, y: to.y, speed: 2 };
  const draft = islands ? accessOf(ship) : sailingAccess(g.world, ship);
  let exposed = 0;
  let loss = 0;
  for (let i = 0; i < timeout * S; i++, g.tick++) {
    if (i % (S * CROSSING.refreshSeconds) === 0) {
      g.world.islands = world.islands.filter(
        (a) => a.reach >= LARGE || dist(a, ship) < CROSSING.nearby + a.reach,
      );
      sameWaters(world, g.world);
    }
    const time = g.tick / S;
    const how = handlingOf(g);
    if (i % CROSSING.steerEvery === 0)
      Object.assign(ship, steerFor({ world: g.world, ship, time, how, draft, leads: true }, to));
    const before = { x: ship.x, y: ship.y };
    sail(ship, g.world, time, how);
    const spare = ship.hull < HULL.holed && returningHome(g, before);
    if (tooDeepAt(g)) exposed++;
    const hull = ship.hull;
    if (passDepth(g, "in", before).some((e) => e.type === "turned-back"))
      return { seconds: exposed / S, loss, total: 100 - ship.hull, back: true };
    loss += hull - ship.hull;
    if (ship.hull < HULL.holed) passLeak(ship, spare);
    if (ship.hull <= 0) throw Error(`sunk on tick ${i} from ${from.region} to ${to.region}`);
    if (islands ? dist(ship, to) < to.reach + 300 : isWithin(to, ship.x, ship.y))
      return { seconds: exposed / S, loss, total: 100 - ship.hull };
  }
  throw Error(
    `unfinished ${kind} ${tick} ${reverse} ${JSON.stringify(Array.isArray(leg) ? leg : leg.roughness)}`,
  );
}

export function runOut(game: Game, kind: HullId, heading: number, tick: number, turn: boolean) {
  const g = underway(game, kind, polar(heading, DISC.radius - DISC.cautious), heading, tick);
  const { ship, world } = g;
  // A clear run at the fall, keeping the real soundings and weather.
  world.islands = [];
  sameWaters(game.world, world);
  ship.speed = HULLS[kind].speed;
  const risks: string[] = [];
  let nearest = Infinity;
  let warned = 0;
  const back = polar(heading, DISC.radius - DISC.cautious * 2);
  for (let i = 0; i < 600 * S; i++, g.tick++) {
    const gap = DISC.radius - Math.hypot(ship.x, ship.y);
    nearest = Math.min(nearest, gap);
    if (gap < 0 || (warned && gap >= DISC.cautious)) break;
    const risk = edgeRisk(g);
    if (risks.at(-1) !== risk) risks.push(risk);
    if (turn && risk === "near" && !warned) warned = gap;
    const time = g.tick / S;
    const how = handlingOf(g);
    if (warned && i % CROSSING.steerEvery === 0)
      Object.assign(
        ship,
        steerFor({ ship, world, time, how, leads: true, draft: accessOf(ship) }, back),
      );
    sail(ship, world, time, how);
  }
  return {
    risks,
    nearest,
    warned,
    returned: warned > 0 && DISC.radius - Math.hypot(ship.x, ship.y) >= DISC.cautious,
  };
}
