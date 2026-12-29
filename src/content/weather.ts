/** The weather that crosses the planet (PRD §4, D-074). Every number is a *start value*. */

/** Cloud dims the light under it. A storm is cloud that means it. */
export const WEATHER_KINDS = ["cloud", "storm"] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];

export const SKY = {
  /** The most systems there can be at once, */
  most: 40,
  /** how far one can reach from its middle, */
  widest: 4000,
  /** and how strong a storm can be, from 1. Cloud is always 1. */
  strengths: 3,
  /** The longest one lasts, in days. */
  lasts: 12,
} as const;

/** How one moves and wears, whatever kind it is. */
export const SYSTEM = {
  /** Units a second it goes on the strongest wind. Slower than a skiff that is trying. */
  pace: 45,
  /** Days it takes to gather to its full reach, and to come apart again at the end. */
  gathers: 0.25,
  /** How far in from its edge it is before all of it is felt, as a share of its reach. */
  edge: 0.3,
} as const;

/** Sunlight, from 0 to 1. */
export const SUN = {
  /** Below 1, more of the day is as bright as noon. */
  curve: 0.6,
  /** Share of it that cloud takes at its thickest, and a storm. */
  dims: { cloud: 0.6, storm: 0.85 },
} as const;
