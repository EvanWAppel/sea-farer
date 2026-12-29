import { DAYLIGHT, TICKS_PER_SECOND } from "../content/tuning";
import { SUN, SYSTEM, type WeatherKind } from "../content/weather";
import { windAt } from "./fields";
import type { Vec } from "./geometry";
import { type Rng, seedRng } from "./rng";
import { type Game, ticksIn } from "./state";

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
}

/** What is overhead, everywhere. */
export interface Sky {
  /** The weather's own generator, so that what else happens doesn't change the forecast. */
  rng: Rng;
  systems: Weather[];
  /** The id the next one gets. */
  next: number;
}

/** A clear sky, with this game's weather still to come. */
export const clearSky = (seed: string): Sky => ({
  rng: seedRng(`sky:${seed}`),
  systems: [],
  next: 1,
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
function feltAt(system: Weather, at: Vec, tick: number): number {
  const [x, y] = [at.x - system.x, at.y - system.y];
  const far = x * x + y * y;
  // Asked of all of them, by every ship, so most are ruled out without a root.
  if (far >= system.reach * system.reach) return 0;
  const reach = reachAt(system, tick);
  if (reach === 0) return 0;
  return Math.max(0, Math.min(1, (1 - Math.sqrt(far) / reach) / SYSTEM.edge));
}

/** What is over a place now. Of two storms, the one that is felt more. */
export function weatherAt({ sky, tick }: Pick<Game, "sky" | "tick">, at: Vec): Overhead {
  const over: Overhead = { cloud: 0, strength: 0, force: 0 };
  for (const system of sky.systems) {
    const felt = feltAt(system, at, tick);
    if (felt === 0) continue;
    over.cloud = Math.max(over.cloud, felt);
    if (system.kind === "cloud" || felt * system.strength <= over.force * over.strength) continue;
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
export function lightAt(game: Pick<Game, "sky" | "tick">, at: Vec): number {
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
