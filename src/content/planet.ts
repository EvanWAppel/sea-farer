/**
 * The planet every new game is on (D-071). What is on it was frozen by `pnpm freeze` and is in
 * `planet-data.ts`, which nobody edits by hand. Places added to it by hand are in `story-places.ts`.
 */
export const PLANET = {
  /**
   * What the player sees it called, everywhere, in games already begun as well. Change it here and
   * nowhere else: it has nothing to do with the name it was made from.
   */
  name: "Brim Adjacent Again",
  /** How the seed of a game on it begins. The rest is that game's luck. Never change it: saves have it. */
  mark: "planet#1:",
} as const;

/** Whether a seed is marked as being on a planet that is kept, but not on one there is. */
export const isLost = (seed: string): boolean =>
  seed.startsWith("planet#") && !seed.startsWith(PLANET.mark);

/** What the planet a game is on is called. One from before there was only this one is called by its seed. */
export const planetNamed = (seed: string): string =>
  seed.startsWith(PLANET.mark) ? PLANET.name : seed;
