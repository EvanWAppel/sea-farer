import { MACHINERY, RELIC_KINDS, RELICS, type RelicKind, RIM_SEA } from "../content/rim";
import { SEA as PLEASURE } from "../content/seas/pleasure-words";
import { DISC, TICKS_PER_SECOND } from "../content/tuning";
import { type Wind, windAt } from "./fields";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { following, windFor } from "./reasonableSea";
import { findPart } from "./refits";
import { bandOf } from "./regions";
import type { Hazard } from "./rim";
import { int, next, pick, type Rng } from "./rng";
import { isPassing } from "./sites";
import { type Game, type GameEvent, type Refusal, refuse, secondsOf, ticksIn } from "./state";
import { regionAt, type World } from "./world";

/** Old machinery in the water. It works while it is fed. */
export interface Relic extends Vec {
  id: number;
  kind: RelicKind;
  region: number;
  /** The tick it stops, if it is going. */
  until: number | null;
  known: boolean;
  /** Which way the bellows blow. */
  toward: number;
}

/** Tries at finding room for one. */
const TRIES = 200;

/** No two of a kind in one region, and all of them in open water, clear of the hazards. */
export function makeRelics(
  rng: Rng,
  land: Pick<World, "regions" | "islands" | "sites"> & { hazards: readonly Hazard[] },
  spread: number,
): Relic[] {
  const { apart, between } = RIM_SEA;
  const relics: Relic[] = [];
  const isClear = (at: Vec, region: number) => {
    const out = Math.hypot(at.x, at.y);
    return (
      out >= between[0] &&
      out <= DISC.radius - between[1] &&
      regionAt(land, at).id === region &&
      land.islands.every((i) => dist(i, at) - i.reach >= apart.coast) &&
      land.sites.every((s) => dist(s, at) >= apart.site) &&
      land.hazards.every((h) => dist(h, at) - h.reach >= apart.coast) &&
      relics.every((r) => dist(r, at) >= apart.relic)
    );
  };
  for (const region of land.regions) {
    if (region.ring === "hub") continue;
    const kinds: RelicKind[] = [...RELIC_KINDS];
    const [least, most] = RIM_SEA.relics[bandOf(region)];
    for (let n = int(rng, least, most); n > 0; n--) {
      const kind = pick(rng, kinds);
      kinds.splice(kinds.indexOf(kind), 1);
      for (let tries = 0; tries < TRIES; tries++) {
        const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * spread);
        const at = { x: region.x + off.x, y: region.y + off.y };
        if (!isClear(at, region.id)) continue;
        const fresh = { until: null, known: false, toward: 0 };
        relics.push({ id: relics.length, kind, region: region.id, ...at, ...fresh });
        break;
      }
    }
  }
  return relics;
}

type Machines = Pick<World, "regions" | "relics">;

/** The machine of this kind that is going in the region a place is in, if one is. */
export function going(world: Machines, kind: RelicKind, at: Vec): Relic | null {
  // Asked several times a tick, and nearly always there is none going.
  let here: number | null = null;
  for (const relic of world.relics) {
    if (relic.until === null || relic.kind !== kind) continue;
    here ??= regionAt(world, at).id;
    if (relic.region === here) return relic;
  }
  return null;
}

/** Share of the current there is at a place, with what the stiller does about it. */
export function currentShare({ world, tick }: Pick<Game, "world" | "tick">, at: Vec): number {
  const until = going(world, "stiller", at)?.until;
  if (!until) return 1;
  const { still, fades } = MACHINERY;
  const left = Math.min(1, Math.max(0, (until - tick) / ticksIn(fades)));
  return 1 - (1 - still) * left;
}

/** The wind at a place, whoever is in charge of it there. */
export function windIn(world: World, at: Vec, seconds: number, heading?: number): Wind {
  const wind = windAt(world.wind, at, seconds);
  if (heading !== undefined && regionAt(world, at).name === PLEASURE)
    return { ...wind, to: wrap(heading + Math.PI) };
  const bellows = going(world, "bellows", at);
  const local = bellows
    ? { to: bellows.toward, strength: Math.max(wind.strength, MACHINERY.blows) }
    : wind;
  return heading === undefined ? local : windFor(local, heading, following(world, at));
}

/** The wind from the bellows comes round after the player's ship. */
export function swing(game: Game): void {
  const { ship, world } = game;
  const bellows = going(world, "bellows", ship);
  if (!bellows) return;
  const most = MACHINERY.comesRound / TICKS_PER_SECOND;
  const off = wrap(ship.heading - bellows.toward);
  bellows.toward = wrap(bellows.toward + Math.min(most, Math.max(-most, off)));
}

/** The relic the ship is close enough to for feeding it, if there is one. */
export const relicInReach = ({ ship, world }: Pick<Game, "ship" | "world">): Relic | null =>
  world.relics.find((r) => dist(r, ship) <= MACHINERY.reach) ?? null;

/** Why the ship can't feed this now, or null if it can. It never has more in it than so many meals. */
export function barToFeed(game: Game, relic: Relic): Refusal | null {
  const { ship, tick } = game;
  const { eats, amount, days } = RELICS[relic.kind];
  if (relic !== relicInReach(game)) return "too-far";
  if (!ship.anchored) return "not-stopped";
  const left = (relic.until ?? tick) - tick;
  if (left > ticksIn(days * (MACHINERY.meals - 1))) return "not-now";
  // Nothing takes goods in a test game.
  return !game.testing && ship.hold[eats] < amount ? "short" : null;
}

export function feed(game: Game, id: number): GameEvent[] {
  const { ship, tick, world } = game;
  const relic = world.relics.find((r) => r.id === id);
  if (!relic) throw new Error(`no relic ${id}`);
  const bar = barToFeed(game, relic);
  if (bar) return refuse(bar);
  const { eats, amount, days } = RELICS[relic.kind];
  if (!game.testing) ship.hold[eats] -= amount;
  // It starts from the wind there is.
  if (relic.until === null) relic.toward = wrap(windAt(world.wind, relic, secondsOf(game)).to);
  relic.until = (relic.until ?? tick) + ticksIn(days);
  relic.known = true;
  listen(game);
  const events: GameEvent[] = [{ type: "relic-fed", relic: id }];
  if (next(game.rng) < MACHINERY.part) events.push(...findPart(game));
  return events;
}

/** What the ears that are going have heard. It stays on the chart. */
function listen(game: Game): void {
  const { world } = game;
  for (const { kind, until, region } of world.relics) {
    if (kind !== "ear" || until === null) continue;
    for (const island of world.islands) if (island.region === region) island.seen = true;
    for (const site of world.sites)
      if (site.region === region && !isPassing(game, site)) site.known = true;
    for (const hazard of world.hazards) if (hazard.region === region) hazard.known = true;
    for (const relic of world.relics) if (relic.region === region) relic.known = true;
  }
}

/** Relics coming into sight, and running down. */
export function passRelics(game: Game): GameEvent[] {
  const events: GameEvent[] = [];
  listen(game);
  for (const relic of game.world.relics) {
    if (!relic.known && dist(relic, game.ship) <= RIM_SEA.sight.relic) {
      relic.known = true;
      events.push({ type: "relic-seen", relic: relic.id });
    }
    if (relic.until !== null && game.tick >= relic.until) {
      relic.until = null;
      events.push({ type: "relic-stopped", relic: relic.id });
    }
  }
  return events;
}
