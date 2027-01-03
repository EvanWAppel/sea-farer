import { STABILITY } from "./holdings";
import type { Tale, TaleChoice } from "./talk";
import { STORY } from "./ur-story";

export interface Speaker {
  name: string;
  portrait: string;
  description: string;
}
interface Card<T> extends Pick<Tale, "text"> {
  scene?: string;
  turns?: readonly string[];
  speaker?: Speaker;
  more?: string;
  choices: readonly [T] | readonly [T, T] | readonly [T, T, T];
}

export interface Answer extends Pick<TaleChoice, "says" | "costs"> {
  after?: string;
  who?: Speaker;
  log?: string;
  as?: string;
  give?: readonly string[];
  take?: readonly string[];
  /** Zero-based. Without a next step this settles the problem. */
  next?: number;
}

export interface Step extends Card<Answer> {
  /** Alternatives at other places while this step stays open. */
  elsewhere?: readonly Step[];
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

/** A passenger's step ends automatically when the ship leaves this sea's shelf. */
interface Passage {
  aboard: readonly string[];
  shoutDays: number;
  away: string;
}
export interface Problem extends Contact {
  steps: readonly [Step, ...(Step | Passage)[]];
  keepAsking?: boolean;
}

export interface Conflict extends Contact, Card<Answer> {}

export interface SeaClaims {
  sea: string;
  problems: readonly Problem[];
  conflict?: Conflict;
}

export const SEA_CLAIMS: readonly SeaClaims[] = [STORY];

// Dakku's opening runs two words over sixty before his marked break.
const WORDS_PER_TURN = 62;

/** Keep every authored break. Fit whole sentences between them. */
export function speechTurns(lines: readonly string[]): string[] {
  const turns: string[] = [];
  for (const line of lines) {
    for (const part of line.split(" / ")) {
      let turn = "";
      let words = 0;
      for (const sentence of part.split(/(?<=[.!?]["'”’]?)\s+/)) {
        const count = sentence.split(/\s+/).length;
        if (turn && words + count > WORDS_PER_TURN) {
          turns.push(turn);
          turn = "";
          words = 0;
        }
        turn = turn ? `${turn} ${sentence}` : sentence;
        words += count;
      }
      turns.push(turn);
    }
  }
  return turns;
}

export const PURCHASE = { least: 1000, timesCost: 3 };
export const CLAIM_WORDS = {
  other: (island: string) => `About ${island}`,
  continue: "Go on",
  buy: (name: string) => `Buy ${name} outright`,
  purchase: "Outright purchase",
  hurt: (name: string) => `${name} · Bruised and bandaged`,
  force: `They'll stay wary. The island loses ${Math.abs(STABILITY.resentful)} stability a day for good`,
  needs: (things: string) => `You still need ${things}.`,
  pending: "Unfinished business",
  conflict: (island: string) => `Decide the fate of ${island}`,
};
