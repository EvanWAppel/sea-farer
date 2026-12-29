import type { WeatherKind } from "../content/weather";
import type { Vec } from "./geometry";
import { type Rng, seedRng } from "./rng";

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
