import type { SeaTools } from "../sim/sea-tools";
import type { ClaimResponse, Game, GameEvent, Refusal } from "../sim/state";
import type { withRock } from "../sim/story";
import type { World } from "../sim/world";
import type { Contact as IslandContact } from "./contacts";
import type { DriveId } from "./drives";
import type { Good, Goods } from "./goods";
import { STABILITY } from "./holdings";
import * as registry from "./seas";
import type { MarkId } from "./tales";
import type { Tale, TaleChoice } from "./talk";
import type { Effects } from "./trades";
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
  /** Independent business or one leg of an errand. Does not settle a claim. */
  load?: { good: Good; amount: number; coin: number };
  action?: (game: Game) => GameEvent[];
  bar?: (game: Game) => Refusal | null;
  after?: string;
  /** A full night passes in this scene. */
  morning?: boolean;
  remember?: number;
  unseen?: boolean;
  who?: Speaker;
  log?: string;
  as?: string;
  /** Leave the conflict open. A challenge also requires a fight in the host sea. */
  defer?: boolean | "challenge";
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

export interface Conflict extends Contact, Card<Answer> {
  /** Return no card when the current leg cannot be offered here. */
  prepare?: (
    game: Game,
    conflict: Conflict,
    perks: readonly string[],
    shore: string | undefined,
    tools: SeaTools,
  ) => Step | undefined;
  force?: { as: string; name: string; log: string };
}

export interface Speech {
  speaker?: string;
  scene?: string;
  lines: readonly string[];
  answers?: readonly { label: string; reply: readonly string[] }[];
}
export type TalkKind =
  | "why"
  | "letter"
  | "reply"
  | "first"
  | "landing"
  | "visit"
  | "inspect"
  | "force"
  | "bought"
  | "second"
  | "amends";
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
export type Button = Pick<Answer, "as" | "says" | "log" | "after" | "unseen"> & {
  at: "altar" | "conflict" | { island: string; step: number };
  result: "refused" | "kills" | "works";
  untilWon?: boolean;
};
export type Ware =
  | UrPurchase
  | ({
      level: number;
      name: string;
      about: string;
      coin: number;
      goods?: Partial<Goods>;
      available?: (game: Game) => boolean;
    } & (
      | { drive: DriveId }
      | {
          item: string;
          fitted: (game: Game) => boolean;
          fit: (game: Game, tools: SeaTools) => GameEvent[];
        }
    ));
export interface SeaClaims {
  combineShores?: { from: string; onto: string } | { landmark: MarkId; onto: string };
  onFish?: (game: Game) => GameEvent[];
  business?: (game: Game, island: string) => Step | undefined;
  welcome?: (
    game: Game,
    contact: IslandContact,
    perks: readonly string[],
  ) => Partial<IslandContact>;
  prepare?: (world: World, add: typeof withRock) => void;
  onSail?: (game: Game) => GameEvent[];
  onAnchor?: (game: Game, island: number) => GameEvent[] | undefined;
  firstAtAnchor?: boolean;
  onBattle?: (game: Game, events: GameEvent[], tools: SeaTools) => GameEvent[];
  /** Extra conversations can use the same saved cursor and words-only page. */
  visit?: (
    game: Game,
    island: number,
  ) => (Speech & { label: string; kind?: "inspect" }) | undefined;
  landing?: (game: Game, island: number) => Speech | undefined;
  /** Use "always" to speak even when a conflict is open. */
  beforeClaim?: boolean | "always";
  message?: (game: Game) => Speech | undefined;
  replyToMessage?: (game: Game, choice: number | null, tools: SeaTools) => GameEvent[];
  loyal?: (game: Game) => boolean;
  effects?: (game: Game, effects: Effects) => void;
  wary?: (game: Game, island: number) => boolean;
  markup?: (game: Game, island: number) => number;
  recruit?: (game: Game, origin: number, n: number) => number | undefined;
  former?: string;
  /** Small round islands added on new charts, relative to the sea centre. */
  islets?: readonly { name: string; nick: string; x: number; y: number; radius: number }[];
  beforeLanding?: boolean;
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
  first?: Speech;
  onAnswer?: (game: Game, answer: ClaimResponse, tools: SeaTools) => GameEvent[];
  valid?: (game: Game) => boolean;
  onTick?: (game: Game, tools: SeaTools) => GameEvent[];
  onTalk?: (
    game: Game,
    kind: TalkKind,
    island: number | undefined,
    choice: number | null,
    tools: SeaTools,
  ) => undefined | GameEvent[];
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
