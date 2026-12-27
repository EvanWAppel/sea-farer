import { CAPTAIN_NEWS } from "../content/captain-words";
import { captainById, daysBehind, moodOf } from "../sim/captains";
import type { Captain, CaptainMood, Command, Game, GameEvent } from "../sim/state";
import { orderWords } from "./captains";
import { shortOf } from "./powers";
import { placeName } from "./ships";
import { listed } from "./words";

/** What is said about captains as things happen to them: a notice for each kind of thing, whoever it is about. */

type Kind = "sour" | "less-sour" | "for-sale" | "content" | "gone" | "sunk" | "won" | "lost";

/** One thing that has happened to one captain. */
export interface Telling {
  kind: Kind;
  name: string;
  /** Set if it is about their mood, which can change again: who, and to what. */
  mood?: { id: number; is: CaptainMood };
  /** The whole of it, if there is nothing else like it to tell, */
  alone: string;
  /** and as one of several. */
  among: string;
}

/** The captains as they were before the last thing that happened. Whoever is gone can't be asked. */
export type Known = Pick<Captain, "id" | "name" | "island"> & { mood: CaptainMood };
export const muster = (game: Game): Known[] =>
  game.captains.map((c) => ({ id: c.id, name: c.name, island: c.island, mood: moodOf(c) }));

const MANY: Record<Kind, (names: string) => string> = {
  sour: CAPTAIN_NEWS.sourMany,
  "less-sour": (names) => CAPTAIN_NEWS.lessSour(names, true),
  "for-sale": CAPTAIN_NEWS.forSaleMany,
  content: (names) => CAPTAIN_NEWS.content(names, true),
  gone: CAPTAIN_NEWS.goneMany,
  sunk: CAPTAIN_NEWS.sunkMany,
  won: CAPTAIN_NEWS.wonMany,
  lost: CAPTAIN_NEWS.lostMany,
};
/** What the player will want to do something about, or would have. */
const BAD: ReadonlySet<Kind> = new Set<Kind>(["sour", "for-sale", "gone", "sunk"]);

export const captainNews = (all: readonly Telling[]): { text: string; urgent: boolean } => {
  const [first, ...rest] = all as readonly [Telling, ...Telling[]];
  const text = rest.length === 0 ? first.alone : MANY[first.kind](listed(all.map((t) => t.among)));
  return { text, urgent: BAD.has(first.kind) };
};

/** Whether it is still so. */
export const isStill = (game: Game, { mood }: Telling): boolean =>
  !mood || game.captains.some((c) => c.id === mood.id && moodOf(c) === mood.is);

function whySour(captain: Captain): string {
  const { idle, unpaid, fight } = CAPTAIN_NEWS.because;
  if (captain.owed >= 1) return unpaid(daysBehind(captain));
  return captain.order === null ? idle : fight;
}

function moodTelling(captain: Captain, is: CaptainMood, was: CaptainMood | undefined): Telling {
  const { id, name } = captain;
  const about = { name, among: name, mood: { id, is } };
  const { sour, lessSour, forSale, content } = CAPTAIN_NEWS;
  if (is === "content") return { ...about, kind: "content", alone: content(name, false) };
  if (is === "for-sale")
    return { ...about, kind: "for-sale", alone: forSale(name, whySour(captain)) };
  return was === "for-sale"
    ? { ...about, kind: "less-sour", alone: lessSour(name, false) }
    : { ...about, kind: "sour", alone: sour(name, whySour(captain)) };
}

/** Everything there is to tell of what has just happened. An offer is told by whoever made it. */
export function tellingsOf(
  game: Game,
  events: readonly GameEvent[],
  before: readonly Known[],
  fighting: boolean,
): Telling[] {
  const nameOf = (id: number) => before.find((k) => k.id === id)?.name ?? "";
  return events.flatMap((event, i): Telling | [] => {
    switch (event.type) {
      case "captain-mood": {
        const captain = game.captains.find((c) => c.id === event.id);
        const was = before.find((k) => k.id === event.id)?.mood;
        return captain ? moodTelling(captain, event.mood, was) : [];
      }
      case "captain-raid": {
        const { id, won, coin, on } = event;
        const name = nameOf(id);
        const them = shortOf(on);
        if (won)
          return {
            kind: "won",
            name,
            alone: CAPTAIN_NEWS.won(name, them, coin),
            among: CAPTAIN_NEWS.wonOne(name, coin),
          };
        const next = events[i + 1];
        // That is told with what came of it.
        if (next?.type === "captain-sunk" && next.name === name) return [];
        return { kind: "lost", name, alone: CAPTAIN_NEWS.lost(name, them), among: name };
      }
      case "captain-sunk": {
        const { name, called } = event;
        const last = events[i - 1];
        const alone =
          last?.type === "captain-raid" && nameOf(last.id) === name
            ? CAPTAIN_NEWS.sunkRaiding(name, called, shortOf(last.on))
            : CAPTAIN_NEWS.sunk(name, called);
        return { kind: "sunk", name, alone, among: name };
      }
      case "captain-gone": {
        const { name, called, by, ship } = event;
        const { island = game.home } = before.find((k) => k.name === name) ?? {};
        const alone = !ship
          ? CAPTAIN_NEWS.quit(name, called, placeName(game, island))
          : by && !fighting
            ? CAPTAIN_NEWS.boughtOff(name, shortOf(by), called)
            : CAPTAIN_NEWS.taken(name, called);
        return { kind: "gone", name, alone, among: name };
      }
      default:
        return [];
    }
  });
}

/** Orders about a captain, which are answered at once. Whatever comes of them is in the answer. */
const LETTERS = ["hire-captain", "order-captain", "match-offer", "promote", "pay-off"] as const;
type Letter = Extract<Command, { type: (typeof LETTERS)[number] }>;
export const isLetter = (command: Command): command is Letter =>
  (LETTERS as readonly string[]).includes(command.type);

/** What is said to an order that has been carried out. */
export function answerTo(game: Game, letter: Letter, before: readonly Known[]): string {
  if (letter.type === "hire-captain") {
    const { name, called } = game.captains.at(-1) as Captain;
    return CAPTAIN_NEWS.hired(name, called);
  }
  if (letter.type === "pay-off") {
    const { name, island } = before.find((k) => k.id === letter.id) as Known;
    const { called } = game.laidUp.at(-1) as Game["laidUp"][number];
    return CAPTAIN_NEWS.paidOff(name, called, placeName(game, island));
  }
  const { name, called, order } = captainById(game, letter.id);
  if (letter.type === "match-offer") return CAPTAIN_NEWS.matched(name);
  if (letter.type === "promote") return CAPTAIN_NEWS.moved(name, called);
  return order ? CAPTAIN_NEWS.ordered(name, orderWords(game, order)) : CAPTAIN_NEWS.idle(name);
}
