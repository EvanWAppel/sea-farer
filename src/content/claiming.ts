import { STABILITY } from "./holdings";
import type { Tale, TaleChoice } from "./talk";

/** Every card also has "Not now". Leaving is never a change to the game. */
interface Card<T> extends Pick<Tale, "text"> {
  choices: readonly [T] | readonly [T, T] | readonly [T, T, T];
}

export interface Answer extends Pick<TaleChoice, "says" | "costs"> {
  give?: readonly string[];
  take?: readonly string[];
  /** Zero-based. Without a next step this settles the problem. */
  next?: number;
}

export interface Step extends Card<Answer> {
  /** Default to anchoring at the contact's own island. */
  where?: { island: string } | { sea: string } | "deep" | "anywhere";
  /** Game days from reaching this step. Add a race or other skill test as another gate here. */
  days?: number;
}

interface Contact {
  island: string;
  /** Alternate portrait after force. Without one the ordinary portrait gets a plaster. */
  hurt?: string;
}

export interface Problem extends Contact {
  steps: readonly [Step, ...Step[]];
  keepAsking?: boolean;
}

export interface Conflict extends Contact, Card<Pick<TaleChoice, "says" | "as">> {}

export interface SeaClaims {
  sea: string;
  problems: readonly Problem[];
  conflict?: Conflict;
}

export const SEA_CLAIMS: readonly SeaClaims[] = [];

export const PURCHASE = { least: 1000, timesCost: 3 };
export const CLAIM_WORDS = {
  buy: (name: string) => `Buy ${name} outright`,
  purchase: "Outright purchase",
  hurt: (name: string) => `${name} · Bruised and bandaged`,
  force: `They'll stay wary. The island loses ${Math.abs(STABILITY.resentful)} stability a day for good`,
  needs: (things: string) => `You still need ${things}.`,
  pending: "Unfinished business",
  conflict: (island: string) => `Decide the fate of ${island}`,
};
