import type { Answer, Step } from "../../content/claiming";
import { DEEP } from "../../content/deep";
import { GOOD_IDS, GOODS } from "../../content/goods";
import { W as wards } from "../../content/seas/asylum-words";
import { SEA, terms as T, W } from "../../content/seas/finders-words";
import { DISC } from "../../content/tuning";
import { dist, polar, TAU, type Vec } from "../geometry";
import type { SeaTools } from "../sea-tools";
import type { Game, GameEvent } from "../state";
import { launchAt } from "./asylum-water";
import { local, log, memory, unattended } from "./finders-ledger";

export function air(g: Game) {
  const f = g.seas[SEA]?.facts;
  if (typeof f?.airX === "number" && typeof f.airY === "number") return { x: f.airX, y: f.airY };
}
export function landFlight(g: Game) {
  const f = memory(g).facts;
  delete f.airX;
  delete f.airY;
  delete f.fuel;
  delete f.shelter;
}
function spot(g: Game, at: Vec) {
  for (const i of g.world.islands)
    if (i.region === g.region && dist(at, i) < T.sight) i.seen = true;
  for (const h of g.world.hazards)
    if (h.region === g.region && dist(at, h) < T.sight) h.known = true;
}
export function launch(g: Game, t: SeaTools) {
  const f = memory(g).facts;
  delete g.course;
  g.work = null;
  Object.assign(g.ship, { anchored: true, speed: 0, sail: 0, rudder: 0, turn: 0 });
  Object.assign(f, { airX: g.ship.x, airY: g.ship.y, fuel: T.fuel });
  spot(g, g.ship);
  const events = unattended(g, t);
  return [...events, ...watchStorm(g, t)];
}
function beyondLine(g: Game, to: Vec) {
  return Math.hypot(g.ship.x, g.ship.y) >= DEEP.line && Math.hypot(to.x, to.y) < DEEP.line;
}
export function shelter(g: Game, at: Vec) {
  const fuel = Number(memory(g).facts.fuel);
  return g.world.islands
    .filter((i) => i.region === g.region && !beyondLine(g, i) && dist(at, i) <= fuel)
    .sort((a, b) => dist(at, a) - dist(at, b))[0];
}
export function watchStorm(g: Game, t: SeaTools) {
  const f = memory(g).facts;
  const at = air(g);
  if (!at) return [];
  if (typeof f.shelter === "number") {
    const i = local(g, f.shelter);
    if (!t.weatherAt(g, i).strength && !t.weatherAt(g, at).strength) {
      landFlight(g);
      return [log(W.down)];
    }
    return [];
  }
  if (t.weatherAt(g, at).strength < T.heavy) return [];
  const nearest = shelter(g, at);
  if (!nearest) {
    landFlight(g);
    delete f[`gyro:${g.called}`];
    return [log(W.sea)];
  }
  f.shelter = nearest.id;
  nearest.seen = true;
  return [log(`${W.shelter} · ${nearest.name}`)];
}

export function flight(g: Game, t: SeaTools): Step {
  const f = memory(g).facts;
  const at = air(g);
  if (!at) throw Error("Gyrocopter is down");
  const fuel = Number(f.fuel);
  if (typeof f.shelter === "number") {
    const i = local(g, f.shelter);
    const choices: [Answer, ...Answer[]] = [{ says: W.sit, act: () => watchStorm(g, t) }];
    if (g.world.regions[i.region]?.name === SEA && !g.holdings.some((h) => h.island === i.id))
      choices.push({
        says: W.stretch,
        act() {
          delete f[`gyro:${g.called}`];
          f.auction = true;
          landFlight(g);
          return [log(W.legs)];
        },
      });
    return { text: `${i.name} · ${W.held}`, choices };
  }
  const near = shelter(g, at);
  const visible = (p: Vec) => dist(p, at) < T.sight;
  const ships = g.boats.filter((b) => visible(b.ship));
  const notes = [W.gauge(fuel, near?.name ?? W.none)];
  const round = launchAt(g);
  if (round && visible(round)) notes.push(wards.round);
  if (fuel - dist(at, g.ship) <= T.leg) notes.push(W.turn);
  for (const b of ships)
    notes.push(b.lead !== undefined || b.mood === "chasing" ? `${W.ambush} · ${b.name}` : b.name);
  for (const wreck of g.wrecks.filter(visible)) notes.push(`${W.wreck} · ${wreck.name}`);
  for (const storm of g.sky.systems.filter((s) => s.kind === "storm" && visible(s)))
    notes.push(`${W.storm} ${storm.strength}`);
  const choices: [Answer, ...Answer[]] = [
    {
      says: W.down,
      act() {
        landFlight(g);
        return [log(W.down)];
      },
    },
  ];
  for (const [n, says] of W.directions.entries()) {
    const delta = polar((n * TAU) / W.directions.length, T.leg);
    const to = { x: at.x + delta.x, y: at.y + delta.y };
    if (
      dist(to, g.ship) > fuel - T.leg ||
      Math.hypot(to.x, to.y) > DISC.radius ||
      beyondLine(g, to) ||
      t.regionAt(g.world, to).id !== g.region
    )
      continue;
    choices.push({
      says,
      act() {
        Object.assign(f, { airX: to.x, airY: to.y, fuel: fuel - T.leg });
        spot(g, to);
        return watchStorm(g, t);
      },
    });
  }
  for (const b of ships)
    if (dist(at, b.ship) <= T.low)
      choices.push({
        says: `${W.low} · ${b.name}`,
        act() {
          const events: GameEvent[] = GOOD_IDS.filter((k) => b.ship.hold[k] > 0).map((k) =>
            log(W.count(b.ship.hold[k], GOODS[k].name)),
          );
          if (b.ship.gear.includes("guns") && b.mood === "chasing") {
            landFlight(g);
            delete f[`gyro:${g.called}`];
            events.push(log(W.shot), log(W.sea));
          }
          return events;
        },
      });
  return { text: notes.join(" "), choices };
}
