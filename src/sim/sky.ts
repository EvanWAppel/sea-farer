import { DAYLIGHT, DISC, TICKS_PER_SECOND } from "../content/tuning";
import { BREWS, SUN, SYSTEM, type WeatherKind } from "../content/weather";
import { windAt } from "./fields";
import { dist, polar, TAU, type Vec } from "./geometry";
import { reasonable } from "./reasonableSea";
import { bandOrHub } from "./regions";
import { next, type Rng, range, seedRng } from "./rng";
import { weighted } from "./sites";
import { type Game, ticksIn } from "./state";
import { islandById, regionAt } from "./world";

/** A patch of cloud, or a storm. It goes where the wind takes it. */
export interface Weather extends Vec {
  id: number;
  kind: WeatherKind;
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

/** What is over a place now. Of two storms, the one that is felt more. */
export function weatherAt(
  { sky, tick, world }: Pick<Game, "sky" | "tick" | "world">,
  at: Vec,
): Overhead {
  const over: Overhead = { cloud: 0, strength: 0, force: 0 };
  for (const system of sky.systems) {
    const felt = feltAt(system, at, tick);
    if (felt === 0) continue;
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
export function lightAt(game: Pick<Game, "sky" | "tick" | "world">, at: Vec): number {
  const sun = sunAt(game.tick);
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

const TARGETS = Object.entries(BREWS.most) as [WeatherKind, number][];

/** The kind there is least of, for what there should be, or null if there is enough of each. */
function wanted({ systems }: Sky): WeatherKind | null {
  let [kind, least]: [WeatherKind | null, number] = [null, 1];
  for (const [each, most] of TARGETS) {
    const share = systems.filter((s) => s.kind === each).length / most;
    if (share < least) [kind, least] = [each, share];
  }
  return kind;
}

/** Make one more, somewhere on the disc. What is there from the start is some way through already. */
function brew(game: Above, kind: WeatherKind, fromTheStart = false): void {
  const { sky, tick, world } = game;
  const { rng } = sky;
  let at: Vec;
  do {
    at = polar(next(rng) * TAU, next(rng) ** BREWS.out * DISC.radius);
  } while (kind === "storm" && reasonable(world, at));
  const chances = BREWS.strengths[bandOrHub(regionAt(world, at))];
  const strength = kind === "cloud" ? 1 : Number(weighted<string>(rng, chances));
  const [lasts, reach] = [BREWS.lasts[kind], BREWS.reach[kind]];
  const whole = ticksIn(range(rng, lasts[0], lasts[1]));
  const system: Weather = {
    id: sky.next++,
    kind,
    strength,
    ...at,
    reach: Math.round(range(rng, reach[0], reach[1])),
    since: tick,
    until: tick + (fromTheStart ? Math.ceil(whole * range(rng, 0.2, 1)) : whole),
    told: false,
    ridden: 0,
  };
  if (strength > 1 && spoilsTheStart(game, system)) system.strength = 1;
  sky.systems.push(system);
}

/** How far apart, in ticks, the looks are at where one will have got to. */
const STRIDE = TICKS_PER_SECOND;

/** Whether it will come too close to home while the game is new. */
function spoilsTheStart({ world, home, tick }: Above, system: Weather): boolean {
  const { days, clear } = BREWS.gentle;
  const island = islandById(world, home);
  const room = island.reach + system.reach + clear;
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
const MOVES = TICKS_PER_SECOND / 2;

/** Where one is this very tick, between two moves, for drawing it. */
export function nowAt({ world, tick }: Pick<Game, "world" | "tick">, { x, y }: Weather): Vec {
  const at = { x, y };
  blow(world, at, tick - (tick % MOVES), tick % MOVES);
  return at;
}

/** All of it moves along. What is spent, or has gone over the edge, is gone, and there may be more. */
export function passSky(game: Above): void {
  const { sky, world, tick } = game;
  if (tick % MOVES !== 0) return;
  let isOver = false;
  for (const system of sky.systems) {
    blow(world, system, tick - MOVES, MOVES);
    if (system.kind === "storm" && reasonable(world, system)) system.until = tick;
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
