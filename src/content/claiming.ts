import type { Build } from "../sim/boats";
import type { ClaimResponse, Game, GameEvent } from "../sim/state";
import type { Contact as IslandContact } from "./contacts";
import type { DriveId } from "./drives";
import { STABILITY } from "./holdings";
import * as registry from "./seas";
import type { Tale, TaleChoice } from "./talk";
import type { UrPurchase } from "./ur-goods";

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
  choices: readonly [T, ...T[]];
}

export interface Answer extends Pick<TaleChoice, "says" | "costs"> {
  /** An optional action alongside the island problem, never a claim. */
  act?: (game: Game, island: number) => GameEvent[];
  after?: string;
  /** A full night passes in this scene. */
  morning?: boolean;
  remember?: number;
  unseen?: boolean;
  who?: Speaker;
  log?: string;
  as?: string;
  give?: readonly string[];
  take?: readonly string[];
  /** Zero-based. Without a next step this settles the problem. */
  next?: number;
}

export interface Step extends Card<Answer> {
  pickup?: string;
  /** This performance must be heard to the end. Leaving restarts it. */
  skip?: string;
  /** Alternatives at other places while this step stays open. */
  elsewhere?: readonly Step[];
  /** Default to anchoring at the contact's own island. */
  where?: { island: string } | { sea: string } | "deep" | "anywhere";
  /** Game days from reaching this step. Add a race or other skill test as another gate here. */
  days?: number;
  instead?: (game: Game, island: number) => Step | undefined;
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
  afterClaim?: Step;
  mark?: "dust" | "sleeve";
}

export interface Conflict extends Contact, Card<Answer> {}

export interface Speech {
  speaker?: string;
  scene?: string;
  lines: readonly string[];
  answers?: readonly { label: string; reply: readonly string[] }[];
}
export interface Recollection {
  force?: readonly string[] | undefined;
  bought?: string | undefined;
  boughtOnlyWhileOpen?: boolean;
  grudge?: string | undefined;
  answers?: readonly string[] | undefined;
  second?: Record<string, Speech>;
  amends?: Speech & Pick<Answer, "costs"> & { label: string };
  topics?: Record<string, string>;
  greetings?: Record<string, string>;
}
export type Button = Pick<Answer, "as" | "says" | "log" | "after"> & {
  at: "altar" | "conflict" | { island: string; step: number };
  result: "refused" | "kills" | "works";
  untilWon?: boolean;
  reply?: (game: Game) => string;
};
export type Ware =
  UrPurchase | { drive: DriveId; level: number; name: string; about: string; coin: number };
/** Pass world services at play time to keep the chart and the registry independent at startup. */
export interface SeaTools {
  atCoast: typeof import("../sim/world").atCoast;
  crossingAt: typeof import("../sim/depths").crossingAt;
  newShip: typeof import("../sim/berth").newShip;
}
export interface SeaClaims {
  former?: string;
  contacts?: readonly IslandContact[];
  wares?: Record<string, readonly Ware[]>;
  /** The nameplate on the compass card, a harbour and a portrait. The words on it need 4.5 to 1. */
  colours?: { plate: string; words: string };
  plate?: "clay" | { wash: string; ink: string; motifs: readonly string[] };
  /** A sea with no ruler needs every island, including the host of the conflict. */
  all?: boolean;
  peaceful?: boolean;
  localTerms?: boolean;
  home?: string;
  button?: Button;
  people?: Record<string, { why: Speech; letter: Speech; replies: readonly (readonly string[])[] }>;
  memories?: Record<string, Recollection>;
  perks?: Record<string, { name: string; does: string }>;
  first?: Speech & { beforeClaim?: boolean };
  contact?: (game: Game, person: IslandContact) => IslandContact;
  activities?: (game: Game, tools: SeaTools) => { island: string; card: Step; replace?: boolean }[];
  challenge?: {
    text: string;
    says: string;
    name: string;
    build: Build;
    drive: DriveId;
    won: string;
    lost: string;
  };
  onAnswer?: (game: Game, answer: ClaimResponse) => GameEvent[];
  valid?: (game: Game) => boolean;
  onTick?: (game: Game, tools: SeaTools) => GameEvent[];
  /** Story items given on a visit, outside the ordered problem steps. */
  gifts?: readonly string[];
  visit?: (game: Game, island: string, problem?: Step) => Step | undefined;
  settleHere?: (game: Game) => boolean;
  encounter?: (game: Game) => Speech | undefined;
  beforeLanding?: "unrecorded" | "remember";
  onTalk?: (game: Game, kind: string, island: number | undefined, choice: number | null) => void;
  onClaim?: (game: Game, island: number) => void;
  canOffer?: (game: Game, island: number, step: number) => boolean;

  sea: string;
  problems: readonly Problem[];
  conflict?: Conflict;
}

export const SEA_CLAIMS: readonly SeaClaims[] = Object.values(registry);

// Dakku's opening runs two words over sixty before his marked break.
const WORDS_PER_TURN = 62;

export function needsGreetingPage(...parts: (string | undefined)[]) {
  return parts.filter(Boolean).join(" ").trim().split(/\s+/).length > WORDS_PER_TURN;
}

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

export const PLATE = { gap: 320, opacity: 0.18, scale: 4 };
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
