import { HULLS } from "../content/hulls";
import {
  ENGINE,
  HAZARD_KINDS,
  HAZARDS,
  type HazardKind,
  LIGHT,
  RIM_SEA,
  WAVE,
} from "../content/rim";
import { DISC, HULL, TICKS_PER_SECOND } from "../content/tuning";
import { swim } from "./beasts";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { bandOf } from "./regions";
import { passRelics, swing } from "./relics";
import { int, next, pick, type Rng, range } from "./rng";
import type { Site } from "./sites";
import { type Game, type GameEvent, secondsOf } from "./state";
import { effectsOf } from "./trades";
import { type Region, regionAt, type World } from "./world";

export { feed, makeRelics, type Relic } from "./relics";

/** A place in the sea that does something to a ship. */
export interface Hazard extends Vec {
  id: number;
  kind: HazardKind;
  region: number;
  reach: number;
  /** Where in its round it was when the planet was made, from 0 to 1. For a wave, which way it lies. */
  phase: number;
  /** Whether it is on the chart, */
  known: boolean;
  /** and whether the ship has been near enough to be told what it does. */
  met: boolean;
  /** What it has done to the player's ship since it got hold of it, in points, or null if it hasn't. */
  held: number | null;
}

type Land = Pick<World, "regions" | "islands" | "home" | "sites" | "ports">;

const DT = 1 / TICKS_PER_SECOND;

// ---- Where they are

/** Tries at finding room for a hazard, and how many of them are beside the site it is for. */
const TRIES = 240;
const BESIDE = 180;

/** Each beside the best site at sea there is left in its region, or somewhere in it if there is no room there. */
export function makeHazards(rng: Rng, land: Land, spread: number): Hazard[] {
  const hazards: Hazard[] = [];
  for (const region of land.regions) {
    if (region.ring === "hub") continue;
    const [least, most] = RIM_SEA.hazards[bandOf(region)];
    const waters = land.sites
      .filter((s) => s.region === region.id && s.island === null)
      .sort((a, b) => b.max - a.max || a.id - b.id);
    const coasts = coastsNear(land, region, spread);
    const kinds: HazardKind[] = [...HAZARD_KINDS];
    for (let n = int(rng, least, most); n > 0; n--) {
      const kind = pick(rng, kinds);
      kinds.splice(kinds.indexOf(kind), 1);
      const place = roomFor(rng, { land, region, coasts, hazards, spread }, kind, waters.shift());
      const phase = next(rng);
      if (!place) continue;
      const fresh = { phase, known: false, met: false, held: null };
      hazards.push({ id: hazards.length, kind, region: region.id, ...place, ...fresh });
    }
  }
  return hazards;
}

/** A coast, as a circle to stay out of. */
type Coast = Vec & { room: number };

/** What there is to stay clear of in and around a region. */
interface Waters {
  land: Land;
  region: Region;
  coasts: Coast[];
  hazards: readonly Hazard[];
  /** How far from the middle of the region to look. */
  spread: number;
}

/** Every coast that a hazard in this region could come near. Going through them all takes ten times as long. */
function coastsNear({ islands, ports, home }: Land, region: Region, spread: number): Coast[] {
  const { clear } = RIM_SEA;
  const harbours = new Set([home, ...ports.map((p) => p.island)]);
  return islands
    .filter((i) => dist(i, region) < spread * 2)
    .map(({ id, x, y, reach }) => {
      return { x, y, room: reach + (harbours.has(id) ? clear.port : clear.coast) };
    });
}

function roomFor(
  rng: Rng,
  waters: Waters,
  kind: HazardKind,
  site: Site | undefined,
): (Vec & { reach: number }) | null {
  const [small, big] = HAZARDS[kind].reach;
  for (let tries = 0; tries < TRIES; tries++) {
    // The longer it takes to find room, the less it settles for.
    const reach = Math.round(big - (big - small) * Math.min(1, tries / BESIDE));
    const beside = site && tries < BESIDE;
    const off = polar(
      next(rng) * TAU,
      beside ? reach * range(rng, 0.3, 0.85) : Math.sqrt(next(rng)) * waters.spread,
    );
    const from = beside ? site : waters.region;
    const at = { x: from.x + off.x, y: from.y + off.y };
    if (isClear(waters, at, reach)) return { ...at, reach };
  }
  return null;
}

function isClear({ land, region, coasts, hazards }: Waters, at: Vec, reach: number): boolean {
  const { clear, between } = RIM_SEA;
  const out = Math.hypot(at.x, at.y);
  return (
    out - reach >= DISC.radius * between[0] &&
    out + reach <= DISC.radius * between[1] &&
    coasts.every((c) => dist(c, at) - c.room >= reach) &&
    hazards.every((o) => dist(o, at) - o.reach - reach >= clear.other) &&
    regionAt(land, at).id === region.id
  );
}

// ---- What they do, all of it by the clock

/** Which way the crest of a wave lies. */
export const crestOf = ({ phase }: Pick<Hazard, "phase">): number => phase * Math.PI;

/** Which way the beam of a light points, this many game seconds in. */
export const beamAt = ({ phase }: Pick<Hazard, "phase">, seconds: number): number =>
  wrap(((seconds / LIGHT.round + phase) % 1) * TAU);

/** How hard a tide engine works, this many game seconds in: 1 is all of it pushing out, -1 pulling in. */
export const tideAt = ({ phase }: Pick<Hazard, "phase">, seconds: number): number =>
  Math.sin(((seconds / ENGINE.round + phase) % 1) * TAU);

/** What the water does to the player's ship this tick. Everything here moves, so the rest does too. */
export function weather(game: Game): GameEvent[] {
  swing(game);
  swim(game);
  const { ship, world } = game;
  const events: GameEvent[] = [];
  for (const hazard of world.hazards) {
    const x = ship.x - hazard.x;
    const y = ship.y - hazard.y;
    // Asked of every hazard on the planet on every tick, so no roots.
    const isNear = x * x + y * y < hazard.reach * hazard.reach;
    if (isNear) events.push(...ACTS[hazard.kind](game, hazard, { x, y }));
    else if (hazard.held !== null) events.push(...release(hazard));
  }
  return events;
}

/** `from` is where the ship is, seen from the middle of the hazard. */
type Act = (game: Game, hazard: Hazard, from: Vec) => GameEvent[];

const ACTS: Record<HazardKind, Act> = {
  /** The farther through it goes at speed, the more it hurts. */
  wave(game, hazard, { x, y }) {
    const lies = crestOf(hazard);
    const across = Math.abs(y * Math.cos(lies) - x * Math.sin(lies));
    if (across > WAVE.wide / 2) return release(hazard);
    const { ship } = game;
    const force = (ship.speed - WAVE.slow) / (HULLS.skiff.speed - WAVE.slow);
    if (force <= 0) return [];
    const { hurt, hazards } = effectsOf(game);
    const share = (ship.speed * DT) / WAVE.wide;
    const harm = (WAVE.worst * force * share * hurt * hazards) / HULLS[ship.kind].tough;
    const was = ship.hull;
    ship.hull = Math.max(0, was - take(hazard, harm, WAVE.most));
    return was >= HULL.holed && ship.hull < HULL.holed && ship.hull > 0 ? [{ type: "holed" }] : [];
  },

  light(game, hazard, from) {
    const off = wrap(Math.atan2(from.y, from.x) - beamAt(hazard, secondsOf(game)));
    if (Math.abs(off) > LIGHT.half) return release(hazard);
    const { ship } = game;
    const { rigHurt, hazards } = effectsOf(game);
    const share = ship.sail === 0 ? LIGHT.furled : 1;
    const harm = (LIGHT.burns * DT * share * rigHurt * hazards) / HULLS[ship.kind].tough;
    ship.rig = Math.max(0, ship.rig - take(hazard, harm, LIGHT.most));
    return [];
  },

  /** Hardest halfway out. In the middle, and at the end of its reach, there is nothing to feel. */
  engine(game, hazard, from) {
    const { ship } = game;
    if (ship.anchored) return [];
    const far = Math.hypot(from.x, from.y);
    const pull = ENGINE.flow * tideAt(hazard, secondsOf(game)) * effectsOf(game).hazards;
    const move = far === 0 ? 0 : (pull * Math.sin((Math.PI * far) / hazard.reach) * DT) / far;
    ship.x += from.x * move;
    ship.y += from.y * move;
    if (hazard.held !== null) return [];
    hazard.held = 0;
    return [{ type: "hazard", hazard: hazard.id, hull: 0, rig: 0 }];
  },
};

/** Count what a hazard does, and stop at the most it does in one go. */
function take(hazard: Hazard, harm: number, most: number): number {
  const had = hazard.held ?? 0;
  hazard.held = Math.min(most, had + harm);
  return hazard.held - had;
}

/** It has let go of the ship. Say what it did, if that is worth saying. */
function release(hazard: Hazard): GameEvent[] {
  const { id, kind, held } = hazard;
  hazard.held = null;
  if (held === null || held < 1) return [];
  const harm = kind === "wave" ? { hull: held, rig: 0 } : { hull: 0, rig: held };
  return [{ type: "hazard", hazard: id, ...harm }];
}

/** Hazards and relics coming into sight, and relics running down. */
export function passRim(game: Game): GameEvent[] {
  const events: GameEvent[] = [];
  for (const hazard of game.world.hazards) {
    if (hazard.met) continue;
    if (dist(hazard, game.ship) > hazard.reach + RIM_SEA.sight.hazard) continue;
    // It may have been heard of before. Being told what it does is something else.
    Object.assign(hazard, { known: true, met: true });
    events.push({ type: "hazard-seen", hazard: hazard.id });
  }
  return [...events, ...passRelics(game)];
}
