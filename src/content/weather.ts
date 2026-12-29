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
