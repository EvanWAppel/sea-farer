import type { Build } from "../sim/boats";
import type { SeaTools } from "../sim/sea-tools";
import type { Boat, ClaimResponse, Game, GameEvent, Refusal } from "../sim/state";
import type { World } from "../sim/world";
import type { Contact as IslandContact } from "./contacts";
import type { DriveId } from "./drives";
import type { Good, Goods } from "./goods";
import { STABILITY } from "./holdings";
import * as registry from "./seas";
import type { Thing } from "./seas/things";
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

export interface OutcomePicture {
  path: string;
  description: string;
}
export interface Answer extends Pick<TaleChoice, "says" | "costs"> {
  quiet?: boolean;
  /** Independent business or one leg of an errand. Does not settle a claim. */
  load?: { good: Good; amount: number; coin: number };
  bar?: (game: Game) => Refusal | null;
  after?: string;
  picture?: OutcomePicture;
  /** Nobody speaks and no later page shows the picture, so it gets a page of its own. */
  pictureOnly?: boolean;
  /** A repeatable or intermediate action. Pays any costs and leaves the claim open. */
  act?: (game: Game, island: number, tools: SeaTools) => GameEvent[];
  /** A full night passes in this scene. */
  morning?: boolean;
  remember?: number;
  unseen?: boolean;
  who?: Speaker;
  log?: string;
  as?: string;
  /** Leave the conflict open. A challenge also requires a fight in the host sea. */
  defer?: boolean | "challenge";
  use?: Thing;
  give?: readonly string[];
  take?: readonly string[];
  /** Zero-based. Without a next step this settles the problem. */
  next?: number;
}

export interface Step extends Card<Answer> {
  /** Leaving after hearing the last line can change the next visit. */
  onLeave?: (game: Game) => void;
  tilt?: number;
  /** Stay on this card through its last turn. */
  locked?: boolean;
  pickup?: string;
  /** This performance must be heard to the end. Leaving restarts it. */
  skip?: string;
  hideButton?: boolean;
  /** Leave this optional card for the next opening of Claim. */
  deferAfterClaim?: boolean;
  /** Alternatives at other places while this step stays open. */
  elsewhere?: readonly Step[];
  /** Default to anchoring at the contact's own island. */
  where?: { island: string } | { sea: string } | "deep" | "anywhere";
  /** Game days from reaching this step. Add a race or other skill test as another gate here. */
  days?: number;
  instead?: (game: Game, island: number, tools: SeaTools) => Step | undefined;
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

export interface Conflict extends Contact, Card<Answer>, Pick<Step, "where"> {
  invitation?: string | ((game: Game) => string | undefined);
  /** A home port can fall before the final answer. */
  occupied?: (game: Game, island: number) => boolean;
  /** Return no card when the current leg cannot be offered here. */
  prepare?: (
    game: Game,
    conflict: Conflict,
    perks: readonly string[],
    shore: string | undefined,
    tools: SeaTools,
  ) => Step | undefined;
  /** Without an ending, force takes the island and leaves the decision open. */
  force?: { as?: string; name: string; log: string };
}

export interface Speech {
  speaker?: string;
  /** Illustration for the main speaker, even when the heading names a place or group. */
  face?: Pick<Speaker, "portrait" | "description">;
  /** Optional speaker for each original line, before splitting into turns. */
  speakers?: readonly string[];
  scene?: string;
  lines: readonly string[];
  answers?: readonly {
    label: string;
    reply: readonly string[];
    picture?: OutcomePicture;
    backAboard?: boolean;
  }[];
}
export type TalkKind =
  | "why"
  | "letter"
  | "reply"
  | "first"
  | "landing"
  | "encounter"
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
export type Button = Pick<Answer, "as" | "says" | "log" | "after" | "unseen" | "picture"> & {
  at: "altar" | "conflict" | { island: string; step: number };
  result: "refused" | "kills" | "works";
  untilWon?: boolean;
  reply?: (game: Game) => string | undefined;
};
export type Sale = {
  level: number;
  name: string;
  about: string;
  coin: number;
  short?: string;
  showLevel?: boolean;
  goods?: Partial<Goods>;
  available?: (game: Game) => boolean;
} & (
  | { drive: DriveId; fittedFirst?: boolean }
  | {
      item: string;
      gives:
        | { hull: import("./hulls").HullId }
        | { gear: import("./goods").Gear }
        | { good: Good; line: string }
        | { thing: Thing; line: string }
        | { fact: string; line: string };
    }
  | {
      item: string;
      fitted: (game: Game) => boolean;
      fit: (game: Game, tools: SeaTools) => GameEvent[];
    }
);
export type Ware = UrPurchase | Sale;
export type BattleOutcome = Extract<GameEvent, { type: "battle-over" }>["how"] | "spoils" | "round";
export interface SeaClaims {
  sea: string;
  former?: string;
  /** Decision number for chart additions with former. Earlier charts run first. */
  chartOrder?: number;
  /** With former, also update older frozen charts. Only saves supply existing holdings. */
  chart?: (
    world: World,
    add: typeof import("../sim/story").raiseRock,
    holdings?: Game["holdings"],
  ) => void;
  /** Added with former on new charts, relative to the sea centre. */
  islets?: readonly { name: string; nick: string; x: number; y: number; radius: number }[];
  combineShores?: { from: string; onto: string } | { landmark: MarkId; onto: string };
  home?: string;
  /** The nameplate on the compass card, a harbour and a portrait. The words on it need 4.5 to 1. */
  colours?: { plate: string; words: string };
  /** Chart art only. The HUD and pages use colours. */
  plate?: "clay" | { wash: string; ink: string; opacity?: number; motifs: readonly string[] };

  contacts?: readonly IslandContact[];
  /** People who speak in this sea's conversations without being island contacts. */
  speakers?: readonly Speaker[];
  /** Choose the speaker before looking up memories. */
  contact?: (game: Game, person: IslandContact) => IslandContact;
  /** A visitor from another story can take over for the usual contact. */
  standIn?: (game: Game, person: IslandContact) => IslandContact | undefined;
  /** Adjust the opening and remembered line for the chosen speaker. */
  welcome?: (
    game: Game,
    contact: IslandContact,
    perks: readonly string[],
    island: number,
  ) => Partial<IslandContact>;
  first?: Speech | ((game: Game, tools: SeaTools) => Speech);
  firstAtAnchor?: boolean;
  landing?: (game: Game, island: number) => Speech | undefined;
  /** Use "always" to speak even when a conflict is open. */
  beforeClaim?: "quiet" | "ashore" | "always";
  /** Extra conversations can use the same saved cursor and words-only page. */
  visit?: (
    game: Game,
    island: number,
    tools: SeaTools,
  ) => (Speech & { label: string; kind?: "inspect" }) | undefined;
  aboard?: (game: Game, tools: SeaTools) => (Speech & { kind?: "encounter" }) | undefined;
  /** A passenger can keep a named encounter from interrupting the voyage. */
  safePassage?: (game: Game, speaker: string) => boolean;
  message?: (game: Game) => Speech | undefined;
  replyToMessage?: (game: Game, choice: number | null, tools: SeaTools) => GameEvent[];
  onTalk?: (
    game: Game,
    kind: TalkKind,
    island: number | undefined,
    choice: number | null,
    tools: SeaTools,
  ) => undefined | GameEvent[];

  problems: readonly Problem[];
  conflict?: Conflict;
  challenge?: {
    text: string;
    says: string;
    name: string;
    build: Build;
    drive: DriveId;
    won: string;
    lost: string;
  };
  /** A sea with no ruler needs every island, including the host of the conflict. */
  all?: boolean;
  peaceful?: boolean;
  /** Away from the helm. Return the sole card first in activities with no shore. */
  away?: (game: Game) => boolean;
  /** Lost goods on a surviving ship, for remembered seas. */
  onCargoLoss?: (game: Game, cargo: Partial<Goods>) => void;
  localTerms?: boolean;
  button?: Button;
  /** Story items given on a visit, outside the ordered problem steps. */
  gifts?: readonly string[];
  /** The local seller can be reached without entering a shut market. */
  visitWhenShut?: boolean;
  /** An item sold at open markets throughout the disc. */
  marketWare?: Sale;
  wares?: Record<string, readonly Ware[]>;
  canOffer?: (game: Game, island: number, step: number, tools: SeaTools) => boolean;
  /** Overrules the chart's quest mark for an island, where its steps and its conflict don't say enough. */
  quest?: (game: Game, island: string) => import("../sim/quests").Quest | null | undefined;
  /** Offer extra cards or choices, including away from shore. */
  activities?: (
    game: Game,
    tools: SeaTools,
    here: import("../sim/world").Island | undefined,
  ) => { island: string | number; card: Step; replace?: boolean }[];
  /** Return the whole local card at anchor, including any choices to keep. */
  business?: (game: Game, island: string, problem?: Step) => Step | undefined;
  onAnswer?: (game: Game, answer: ClaimResponse, tools: SeaTools) => GameEvent[];
  onClaim?: (game: Game, island: number, tools: SeaTools) => void;
  /** A problem left open by a perk, including the wait before it returns. */
  unfinished?: (
    game: Game,
    id: number,
  ) => { waiting: boolean; coin: number; text: string } | undefined;
  /** Witness a completed problem anywhere, including a passenger leaving. */
  onSolved?: (game: Game, id: number, tools: SeaTools, answer?: Answer) => void;

  people?: Record<string, { why: Speech; letter: Speech; replies: readonly (readonly string[])[] }>;
  whyAt?: string;
  memories?: Record<string, Recollection>;
  perks?: Record<string, { name: string; does: string; active?: (game: Game) => boolean }>;
  loyal?: (game: Game) => boolean;
  loyalEverywhere?: (game: Game) => boolean;
  /** Local even before landing, worldwide once remembered. */
  effects?: (game: Game, effects: Effects) => void;
  wary?: (game: Game, island: number) => boolean;
  markup?: (game: Game, island: number) => number;
  recruit?: (game: Game, origin: number, n: number) => number | undefined;

  onFish?: (game: Game) => GameEvent[];
  onSail?: (game: Game) => GameEvent[];
  /** Foreign islands that start this sea's memory on arrival. */
  rememberAt?: readonly string[];
  /** Called once for each remembered sea, even at a foreign island. */
  onAnchor?: (game: Game, island: number, tools: SeaTools) => GameEvent[] | undefined;
  sheltered?: (game: Game) => boolean;
  absorbHit?: (game: Game) => boolean;
  opposition?: (game: Game, boat: Boat, effects: Effects) => void;
  victory?: (game: Game, boat: Boat) => void;
  /** Every ship lost, even before the first visit, if the conflict host exists. */
  onLoss?: (
    game: Game,
    cause: string,
    remember: () => import("../sim/sea-memory").SeaMemory,
  ) => void;
  leak?: (game: Game, events: GameEvent[]) => number;
  /** Ordinary encounters only. A challenge, defence or story fight must still run. */
  parley?: (game: Game) => boolean;
  honest?: (game: Game) => boolean;
  beforeFight?: (
    game: Game,
    boat: number,
    relativeStrength: number,
  ) => { withdraw: boolean; line: string } | undefined;
  lateShot?: (game: Game) => boolean;
  /** Multiplier for the flagship's boarding strength. All sources stack. */
  boarding?: (game: Game) => number;
  onBattle?: (game: Game, how: BattleOutcome, tools: SeaTools) => GameEvent[];
  /** Before a record exists, run globally, run locally unrecorded, or remember the sea locally. */
  beforeLanding?: "global" | "unrecorded" | "remember";
  onTick?: (game: Game, tools: SeaTools) => GameEvent[];
  valid?: (game: Game) => boolean;
}

export const SEA_CLAIMS: readonly SeaClaims[] = Object.values(registry);
// Keep chart additions in the same order on fresh and saved planets, independent of export names.
export const SEA_CHARTS = SEA_CLAIMS.filter((s) => s.chart).sort(
  (a, b) => (a.chartOrder ?? 0) - (b.chartOrder ?? 0),
);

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
      for (const sentence of part.split(/(?<=[.!?]["'”’]?) +|(?=\n)/)) {
        // Count the former separator too, so old saves still open on the same turn.
        const count = sentence.trim().split(/\s+/).length + Number(sentence.includes("\t"));
        if (turn && words + count > WORDS_PER_TURN) {
          turns.push(turn);
          turn = "";
          words = 0;
        }
        turn = turn
          ? turn + (sentence.startsWith("\n") ? sentence : ` ${sentence}`)
          : sentence.replace(/^\n/, "");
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
