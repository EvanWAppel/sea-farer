import type { Good, Goods, RecipeId } from "../content/goods";
import type { TradeId } from "../content/trades";
import { DAY_SECONDS, DAYLIGHT, TICKS_PER_SECOND } from "../content/tuning";
import type { Rng } from "./rng";
import type { Rudder, Sail, Ship } from "./sailing";
import type { World } from "./world";

/** The whole game. Plain data, so it can be saved as it stands. */
export interface Game {
  seed: string;
  rng: Rng;
  tick: number;
  world: World;
  home: number;
  ship: Ship;
  /** The region the ship is in. */
  region: number;
  /** Ships lost so far. */
  losses: number;
  /** What is kept at the home port. */
  stores: Goods;
  /** What the workshop is making, and the tick it will be ready. */
  job: { recipe: RecipeId; ready: number } | null;
  /** The site being worked, and how far along the next load is (0 to 1). */
  work: { site: number; progress: number } | null;
  /** Strange trades not yet dealt with. */
  trades: HeldTrade[];
}

export interface HeldTrade {
  id: TradeId;
  /** The tick it ends by itself, if it does. */
  until: number | null;
  /** The island it wants to be taken to, if it does. */
  to: number | null;
}

export type Command =
  | { type: "rudder"; to: Rudder }
  | { type: "sail"; set: Sail }
  | { type: "anchor"; down: boolean }
  | { type: "work"; on: boolean }
  | { type: "patch" }
  | { type: "jettison"; good: Good; amount: number }
  | { type: "store"; good: Good; amount: number }
  | { type: "load"; good: Good; amount: number }
  | { type: "craft"; recipe: RecipeId }
  | { type: "repair" }
  | { type: "hire" }
  | { type: "settle"; trade: TradeId };

/** Why an order couldn't be carried out. */
export type Refusal =
  | "not-in-port"
  | "short"
  | "busy"
  | "fitted"
  | "crew-full"
  | "no-site"
  | "site-shut"
  | "not-stopped"
  | "sound-enough";

export type Mood = 0 | 1 | 2;

export type GameEvent =
  | { type: "aground"; island: number; damage: number }
  | { type: "anchor-dragged" }
  | { type: "entered-region"; region: number }
  | { type: "lost-over-rim" }
  | { type: "sunk" }
  | { type: "holed" }
  | { type: "hungry" }
  | { type: "refused"; why: Refusal }
  | { type: "hold-full" }
  | { type: "site-empty"; site: number }
  | { type: "site-mood"; site: number; mood: Mood }
  | { type: "site-shut"; site: number }
  | { type: "find"; good: Good }
  | { type: "trade"; trade: TradeId }
  | { type: "trade-over"; trade: TradeId }
  | { type: "job-done"; recipe: RecipeId };

export const refuse = (why: Refusal): GameEvent[] => [{ type: "refused", why }];

export function secondsOf(game: Pick<Game, "tick">): number {
  return game.tick / TICKS_PER_SECOND;
}

const daysOf = (game: Pick<Game, "tick">) => secondsOf(game) / DAY_SECONDS;

export function dayOf(game: Pick<Game, "tick">): number {
  return Math.floor(daysOf(game)) + 1;
}

export function isNight(game: Pick<Game, "tick">): boolean {
  return daysOf(game) % 1 >= DAYLIGHT;
}

export function ticksIn(days: number): number {
  return Math.round(days * DAY_SECONDS * TICKS_PER_SECOND);
}
