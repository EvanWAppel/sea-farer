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
  after?: string;
  /** A repeatable or intermediate action. Pays any costs and leaves the claim open. */
  act?: (
    game: Game,
    island: number,
    combat: {
      fitOut: typeof import("../sim/boats").fitOut;
      startBattle: typeof import("../sim/battle").startBattle;
    },
  ) => GameEvent[];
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
  hideButton?: boolean;
  /** Leave this optional card for the next opening of Claim. */
  deferAfterClaim?: boolean;
  /** Alternatives at other places while this step stays open. */
  elsewhere?: readonly Step[];
  /** Default to anchoring at the contact's own island. */
  where?: { island: string } | { sea: string } | "deep" | "anywhere";
  /** Game days from reaching this step. Add a race or other skill test as another gate here. */
  days?: number;
  instead?: (game: Game, island: number, actions: SeaActions) => Step | undefined;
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
  invitation?: string;
  /** Return null to defer, undefined for the opening card, or the current step. */
  stage?: (game: Game, here: boolean, actions: SeaActions) => Step | null | undefined;
}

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
  reply?: (game: Game) => string | undefined;
};
export type Sale = { level: number; name: string; about: string; coin: number; short?: string } & (
  | { drive: DriveId; fittedFirst?: boolean }
  | {
      item: string;
      gives:
        | { hull: import("./hulls").HullId }
        | { gear: import("./goods").Gear }
        | { fact: string; line: string };
    }
);
export type Ware = UrPurchase | Sale;
export type BattleOutcome = Extract<GameEvent, { type: "battle-over" }>["how"] | "spoils";
/** Passed at play time so registration never has to load the simulation. */
export interface SeaActions {
  perksOf: typeof import("../sim/sea-memory").perksOf;
  loseShip: typeof import("../sim/loss").loseShip;
  fight: (game: Game, island: number, name: string, build: Build) => GameEvent[];
}
/** Pass world services at play time to keep the chart and the registry independent at startup. */
export interface SeaTools {
  atCoast: typeof import("../sim/world").atCoast;
  crossingAt: typeof import("../sim/depths").crossingAt;
  newShip: typeof import("../sim/berth").newShip;
}
export interface SeaClaims {
  former?: string;
  chart?: (
    world: Game["world"],
    region: number,
    add: typeof import("../sim/story").raiseRock,
  ) => void;
  greeting?: (game: Game, island: number) => { line?: string; opening?: string };
  onAnchor?: (game: Game, island: number) => GameEvent[];
  contacts?: readonly IslandContact[];
  wares?: Record<string, readonly Ware[]>;
  /** The nameplate on the compass card, a harbour and a portrait. The words on it need 4.5 to 1. */
  colours?: { plate: string; words: string };
  plate?: "clay" | { wash: string; ink: string; opacity?: number; motifs: readonly string[] };
  /** A sea with no ruler needs every island, including the host of the conflict. */
  all?: boolean;
  peaceful?: boolean;
  localTerms?: boolean;
  home?: string;
  button?: Button;
  people?: Record<string, { why: Speech; letter: Speech; replies: readonly (readonly string[])[] }>;
  memories?: Record<string, Recollection>;
  perks?: Record<string, { name: string; does: string }>;
  contact?: (game: Game, person: IslandContact) => IslandContact;
  activities?: (
    game: Game,
    tools: SeaTools,
    here: import("../sim/world").Island | undefined,
  ) => { island: string | number; card: Step; replace?: boolean }[];
  challenge?: {
    text: string;
    says: string;
    name: string;
    build: Build;
    drive: DriveId;
    won: string;
    lost: string;
  };
  /** Story items given on a visit, outside the ordered problem steps. */
  gifts?: readonly string[];
  visit?: (game: Game, island: string, problem?: Step) => Step | undefined;
  beforeLanding?: "unrecorded" | "remember";
  first?: Speech | ((game: Game) => Speech);
  firstOnClaim?: "ashore" | "port";
  aboard?: (game: Game) => (Speech & { kind?: "encounter" }) | undefined;
  onBattle?: (
    game: Game,
    how: BattleOutcome,
    claim: typeof import("../sim/holdings").takeIsland,
  ) => GameEvent[];
  onAnswer?: (game: Game, answer: ClaimResponse, actions: SeaActions) => GameEvent[];
  valid?: (game: Game) => boolean;
  onTick?: (game: Game, tools: SeaTools) => GameEvent[];
  onTalk?: (
    game: Game,
    kind: string,
    island: number | undefined,
    choice: number | null,
    pass: typeof import("../sim/queue").passQueues,
  ) => void;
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
