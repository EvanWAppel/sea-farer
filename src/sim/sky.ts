import { DAYLIGHT } from "../content/tuning";
import type { WeatherKind } from "../content/weather";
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

/** Sunlight at a place now, from 0 to 1. By the hour only, until there are clouds to ask about. */
export function lightAt({ tick }: Pick<Game, "sky" | "tick">, _at: Vec): number {
  const hour = (tick / ticksIn(1)) % 1;
  return hour >= DAYLIGHT ? 0 : Math.sin((Math.PI * hour) / DAYLIGHT);
}
