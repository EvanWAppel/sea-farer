import { RESORT, TOWN } from "../content/seas/mai-tai-words";
import { SEA as divided, rules as join } from "../content/seas/over-my-dead-body-words";
import { DAYLIGHT, DISC, TICKS_PER_SECOND } from "../content/tuning";
import { DUST } from "../content/ur-dangers";
import { UR_GAMESH } from "../content/ur-gamesh";
import { BREWS, STORM, SUN, SYSTEM, type WeatherKind } from "../content/weather";
import { windAt } from "./fields";
import { dist, polar, TAU, type Vec } from "./geometry";
import { reasonable } from "./reasonableSea";
import { bandOrHub } from "./regions";
import { next, type Rng, range, seedRng } from "./rng";
import { weighted } from "./sites";
import { type Game, longNight, ticksIn } from "./state";
import { inUr } from "./temples";
import { islandById, regionAt } from "./world";

/** A patch of cloud, or a storm. It goes where the wind takes it. */
export interface Weather extends Vec {
  id: number;
  kind: WeatherKind;
  dust?: true;
  /** From 1 to `SKY.strengths`. Cloud is always 1. */
  strength: number;
  /** How far it gets from its middle at its height. */
  reach: number;
  /** The ticks it began, and will be gone by. */
  since: number;
  until: number;
  /** Whether the player has been told that it is coming. Never so of cloud. */
  told: boolean;
  /** Ticks the player's ship has been under way in it. Null once they have learnt all it has to teach. */
  ridden: number | null;
}

/** What is overhead, everywhere. */
export interface Sky {
  /** The weather's own generator, so that what else happens doesn't change the forecast. */
  rng: Rng;
  systems: Weather[];
  /** The id the next one gets. */
  next: number;
  /** The tick before which no more of it is made. */
  brews: number;
  /** What storms have taken off the player's ship since one came over it, or null under none. */
  took: { rig: number; hull: number } | null;
}

/** A clear sky, with this game's weather still to come. */
export const clearSky = (seed: string): Sky => ({
  rng: seedRng(`sky:${seed}`),
  systems: [],
  next: 1,
  brews: 0,
  took: null,
});

/** What there is over one place. */
export interface Overhead {
  dust?: true;
  /** How thick the cloud is, from 0 to 1. A storm is cloud as well. */
  cloud: number;
  /** The strength of the storm, or 0 if there is none, */
  strength: number;
  /** and how much of it is felt there, from 0 at its edge to 1. */
  force: number;
}

// ---- Where it is, and what is under it

/** How far it reaches at a tick. What was there when the planet began needs no time to gather. */
export function reachAt({ reach, since, until }: Weather, tick: number): number {
  const gathers = ticksIn(SYSTEM.gathers);
  const grown = since === 0 ? 1 : (tick - since) / gathers;
  return reach * Math.max(0, Math.min(1, grown, (until - tick) / gathers));
}

/** How much of one is felt at a place, from 0 to 1. */
export function feltAt(system: Weather, at: Vec, tick: number): number {
  const [x, y] = [at.x - system.x, at.y - system.y];
  const far = x * x + y * y;
  // Asked of all of them, by every ship, so most are ruled out without a root.
  if (far >= system.reach * system.reach) return 0;
  const reach = reachAt(system, tick);
  if (reach === 0) return 0;
  return Math.max(0, Math.min(1, (1 - Math.sqrt(far) / reach) / SYSTEM.edge));
}

// Nearby boats usually ask about the same stretch of water between moves.
// Keep an inclusive shortlist in sky order (ties matter), never a forecast.
interface Nearby extends Vec {
  count: number;
  systems: Weather[];
}
const local = new WeakMap<Weather[], Nearby>();

export function nearbyWeather(systems: Weather[], at: Vec): Weather[] {
  const radius = BREWS.near;
  const saved = local.get(systems);
  if (
    saved &&
    saved.count === systems.length &&
    Math.abs(saved.x - at.x) <= radius &&
    Math.abs(saved.y - at.y) <= radius
  )
    return saved.systems;
  const around: Weather[] = [];
  for (const s of systems) {
    const room = radius + s.reach;
    if (
      (Math.abs(s.x - at.x) <= room && Math.abs(s.y - at.y) <= room) ||
      (s.ridden ?? 0) >= STORM.teaches * TICKS_PER_SECOND
    )
      around.push(s);
  }
  local.set(systems, { x: at.x, y: at.y, count: systems.length, systems: around });
  return around;
}

/** What is over a place now. Of two storms, the one that is felt more. */
export function weatherAt(
  { sky, tick, world }: Pick<Game, "sky" | "tick" | "world">,
  at: Vec,
): Overhead {
  const over: Overhead = { cloud: 0, strength: 0, force: 0 };
  const time = tick % ticksIn(1);
  if (
    time >= ticksIn(RESORT.squall) &&
    time < ticksIn(RESORT.clears) &&
    regionAt(world, at).name === TOWN
  )
    return { cloud: 1, strength: RESORT.strength, force: 1 };
  for (const system of nearbyWeather(sky.systems, at)) {
    const felt = feltAt(system, at, tick);
    if (felt === 0) continue;
    if (system.dust) {
      if (inUr(world, at)) over.dust = true;
      continue;
    }
    over.cloud = Math.max(over.cloud, felt);
    if (
      system.kind === "cloud" ||
      reasonable(world, at) ||
      felt * system.strength <= over.force * over.strength
    )
      continue;
    over.strength = system.strength;
    over.force = felt;
  }
  return over;
}

/** How high the sun is, from 0 to 1, whatever is in front of it. */
export function sunAt(tick: number): number {
  const hour = (tick / ticksIn(1)) % 1;
  return hour >= DAYLIGHT ? 0 : Math.sin((Math.PI * hour) / DAYLIGHT) ** SUN.curve;
}

/** Sunlight at a place now, from 0 to 1. */
export function lightAt(
  game: Pick<Game, "sky" | "tick" | "world"> & Partial<Pick<Game, "seas">>,
  at: Vec,
): number {
  const region = regionAt(game.world, at);
  if (longNight(game, region.name)) return 0;
  const sun = region.name === divided ? Number(at.x >= region.x + join.offset) : sunAt(game.tick);
  if (sun === 0) return 0;
  const { cloud, force } = weatherAt(game, at);
  return sun * (1 - Math.max(SUN.dims.cloud * cloud, SUN.dims.storm * force));
}

/** Which way it is heading now, and how fast, in units a second. */
export function aheadOf(
  { world, tick }: Pick<Game, "world" | "tick">,
  at: Vec,
): { to: number; pace: number } {
  // The planet's own wind, not what somebody has made of it, or nobody could say what is coming.
  const { to, strength } = windAt(world.wind, at, tick / TICKS_PER_SECOND);
  return { to, pace: SYSTEM.pace * strength };
}

// ---- How it comes and goes

type Above = Pick<Game, "sky" | "world" | "tick" | "home">;

/** The kind there is least of, for what there should be, or null if there is enough of each. */
function wanted({ systems }: Sky): WeatherKind | null {
  let clouds = 0;
  for (const s of systems) if (s.kind === "cloud") clouds++;
  const storms = systems.length - clouds;
  const { cloud, storm } = BREWS.most;
  if (systems.length >= cloud + storm) return null;
  if (clouds < cloud && clouds * storm <= storms * cloud) return "cloud";
  return storms < storm ? "storm" : null;
}

/** Make one more, somewhere on the disc. What is there from the start is some way through already. */
function brew(game: Above, kind: WeatherKind, fromTheStart = false): void {
  const { sky, tick, world } = game;
  const { rng } = sky;
  let at: Vec;
  do {
    at = polar(next(rng) * TAU, next(rng) ** BREWS.out * DISC.radius);
  } while (kind === "storm" && reasonable(world, at));
  const region = regionAt(world, at);
  const chances = BREWS.strengths[bandOrHub(region)];
  const strength = kind === "cloud" ? 1 : Number(weighted<string>(rng, chances));
  const [lasts, reach] = [BREWS.lasts[kind], BREWS.reach[kind]];
  const whole = ticksIn(range(rng, lasts[0], lasts[1]));
  const system: Weather = {
    id: sky.next++,
    kind,
    strength,
    ...at,
    reach: Math.round(range(rng, reach[0], reach[1])),
    // The opening sky is already formed, even when a test game begins at noon.
    since: fromTheStart ? 0 : tick,
    until: tick + (fromTheStart ? Math.ceil(whole * range(rng, 0.2, 1)) : whole),
    told: false,
    ridden: 0,
  };
  if (strength > 1 && spoilsTheStart(game, system)) system.strength = 1;
  // Branch from this storm's luck without shifting any later weather.
  if (kind === "storm" && region.name === UR_GAMESH && next(seedRng(`dust:${rng.s}`)) < DUST.share)
    system.dust = true;
  sky.systems.push(system);
}

/** How far apart, in ticks, the looks are at where one will have got to. */
const STRIDE = TICKS_PER_SECOND;

/** Whether it will come too close to home while the game is new. */
function spoilsTheStart({ world, home, tick }: Above, system: Weather): boolean {
  const { days, clear } = BREWS.gentle;
  const island = islandById(world, home);
  const room = island.reach + system.reach + clear;
  const left = Math.min(ticksIn(days), system.until) - tick;
  if (left <= 0 || dist(system, island) > room + (SYSTEM.pace * left) / TICKS_PER_SECOND)
    return false;
  const at = { x: system.x, y: system.y };
  for (let t = tick; t < Math.min(ticksIn(days), system.until); t += STRIDE) {
    if (dist(at, island) < room) return true;
    blow(world, at, t, STRIDE);
  }
  return false;
}

/** Move it along by so many ticks of wind. */
function blow(world: Above["world"], at: Vec, tick: number, ticks: number): void {
  const { to, pace } = aheadOf({ world, tick }, at);
  const far = (pace * ticks) / TICKS_PER_SECOND;
  at.x += Math.cos(to) * far;
  at.y += Math.sin(to) * far;
}

/** A sky with everything in it that there usually is, for a new game. */
export function fillSky(game: Above): void {
  for (;;) {
    const kind = wanted(game.sky);
    if (!kind) break;
    brew(game, kind, true);
  }
}

/** It is moved this often, in ticks: a step of its is nothing beside its size. */
const MOVES = TICKS_PER_SECOND * BREWS.move;

/** Where one is this very tick, between two moves, for drawing it. */
export function nowAt(
  { world, tick }: Pick<Game, "world" | "tick">,
  { x, y, since }: Weather,
): Vec {
  const at = { x, y };
  const start = Math.max(since, tick - (tick % MOVES));
  blow(world, at, start, tick - start);
  return at;
}

/** All of it moves along. What is spent, or has gone over the edge, is gone, and there may be more. */
export function passSky(game: Above): void {
  const { sky, world, tick } = game;
  if (tick % (TICKS_PER_SECOND / 2) !== 0) return;
  const moves = tick % MOVES === 0;
  if (moves) local.delete(sky.systems);
  let isOver = false;
  for (const system of sky.systems) {
    if (moves && !isGone(system, tick)) {
      const start = Math.max(system.since, tick - MOVES);
      blow(world, system, start, tick - start);
    }
    // The bank carries on across the border as harmless cloud.
    if (
      system.kind === "storm" &&
      (reasonable(world, system) || (system.dust && !inUr(world, system)))
    ) {
      delete system.dust;
      system.kind = "cloud";
      system.strength = 1;
      system.told = false;
      system.ridden = 0;
    }
    isOver ||= isGone(system, tick);
  }
  if (isOver) sky.systems = sky.systems.filter((s) => !isGone(s, tick));
  if (tick < sky.brews) return;
  sky.brews = tick + ticksIn(range(sky.rng, ...BREWS.every));
  const kind = wanted(sky);
  if (kind) brew(game, kind);
}

function isGone({ x, y, reach, until }: Weather, tick: number): boolean {
  const room = DISC.radius + reach;
  return tick >= until || x * x + y * y > room * room;
}
