/** Captains in company with the player, and the company other people keep because of it (M7). */

/** *Start values*, tuned with `pnpm fights`. */
export const COMPANY = {
  /** The most ships there can be on a side in a fight. */
  side: 3,
  /** How many hexes nearer the enemy than the player captains start: losing the player loses the fight. */
  van: 1,
  /** Anybody this near either ship when a fight begins is in it. */
  joins: 1000,
  /** Where an escort keeps: this far astern and to the side, and this much farther for each pair. */
  station: 230,
  rows: 130,
  /** Farther from there than this, it is behind, */
  slack: 70,
  /** and sails this many times as fast as whoever it is with. */
  hurry: 1.3,
  /** How far ahead it looks, in seconds. */
  ahead: 3,
  /** Within this of a ship at anchor, it anchors as well. */
  beside: 420,
  /** Days of food an escort or a raider takes aboard in a harbour of the player's. */
  packs: 6,
  /** Chance of getting away from a fight that is lost, or that the player has left, */
  away: 0.85,
  /** and with somebody's grapnels in them. */
  hooked: 0.4,
} as const;

/**
 * Pirates in company. Each captain with the player brings out one more with this chance, about as
 * strong as the captain. Where it is 0 they hunt alone, and so they always do for a player alone.
 */
export const PACK = { hub: 0, easy: 0, middling: 0.7, hard: 0.9 } as const;

/** What isn't in RAIDING about captains who go raiding. */
export const FORAY = {
  /** Share of a hull that being beaten by an equal costs. Enough of that, and it is lost. */
  beaten: 0.6,
  /** Hull there must be to set out from a harbour. */
  sound: 90,
  /** They turn for home with less food than this many days'. */
  food: 2,
} as const;
