import { LOOKS } from "../content/boats";
import { TOGETHER } from "../content/company-words";
import { start } from "../content/empire-words";
import { ANSWER_IDS, ANSWERS, type AnswerId, CONTEST, WIN } from "../content/hub";
import { ANSWER_DID, ANSWER_DOES, BELOW, EPILOGUES, HUB_CARD, OPENING } from "../content/hub-words";
import { type PowerId, TREATY } from "../content/powers";
import { captainById } from "../sim/captains";
import {
  barDown,
  hubIsland,
  regionsHeld,
  type Waiting,
  whoMinds,
  whoWaits,
  withYouBelow,
} from "../sim/hub";
import { countsAsSea } from "../sim/regions";
import type { Game, Hub } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { atCoast } from "../sim/world";
import { stretch, wayWords } from "./edge";
import { shortOf } from "./powers";
import { whyNot } from "./trial";
import { daysUntil, listed, wordsFor } from "./words";

/** Everything the pages about the hub have to say, from the island to the epilogue (M8). */

/** One of the things the machine can be told. */
export interface Answer {
  id: AnswerId;
  name: string;
  about: string;
  /** What it does, in numbers. */
  does: string;
}

/** Whoever is in the way. */
export interface Below {
  what: Waiting["what"];
  /** Whose ships they are, or null for the machine's. */
  power: PowerId | null;
  /** How many of them, against how many of the player's. */
  ships: number;
  yours: number;
  /** All of theirs next to all of the player's: 1 is as strong. */
  strength: number;
  /** Who they are, and how they look, in words. */
  who: string;
  looks: string;
  /** Something that the looks don't tell, if there is anything. */
  but: string | null;
  /** Which captains would be there too, in words, if any would. */
  joins: string | null;
}

export interface HubReport {
  stage: Hub["stage"];
  /** Regions the player controls, of how many there are, and how many it takes to open it. */
  regions: { held: number; needed: number; of: number };
  /** Who is waiting, while it is open and there is something to go down for. */
  below: Below | null;
  /** Why the player can't go down now, in words, or null. */
  bar: string | null;
  /** Days until it opens again after a failure, or null if it isn't shut. */
  shutFor: number | null;
  /** What was answered, and what is said about it. Null until it was. */
  settled: (Answer & { epilogue: string }) | null;
}

export function hubReport(game: Game): HubReport {
  const { hub, world, tick } = game;
  const why = barDown(game);
  const shut = hub.stage === "open" && hub.ready > tick;
  return {
    stage: hub.stage,
    regions: {
      held: regionsHeld(game),
      needed: WIN.regions,
      of: world.regions.filter(countsAsSea).length,
    },
    below: hub.stage === "open" ? belowNow(game) : null,
    bar: shut ? HUB_CARD.shut(stretch(daysUntil(game, hub.ready))) : why && whyNot("go-down", why),
    shutFor: shut ? daysUntil(game, hub.ready) : null,
    settled: hub.answer && settledBy(hub.answer),
  };
}

function belowNow(game: Game): Below {
  const { what, power, ships, yours } = whoWaits(game);
  const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
  const strength = sum(ships.map((s) => strengthOf(s))) / sum(yours);
  const captains = withYouBelow(game).map((b) => captainById(game, b.captain as number).name);
  return {
    what,
    power,
    ships: ships.length,
    yours: yours.length,
    strength,
    who: power ? BELOW.rivals(shortOf(power), ships.length) : BELOW.machine(ships.length),
    looks: wordsFor(strength, LOOKS),
    but: power ? null : BELOW.built,
    joins: captains.length > 0 ? TOGETHER.would.you(listed(captains)) : null,
  };
}

function answerFor(id: AnswerId): Answer {
  const does = ANSWER_DOES;
  const { keep, slow, share } = ANSWERS;
  const says: Record<AnswerId, string> = {
    keep: does.keep(keep.coin),
    slow: does.slow(Math.round(slow.current * 100)),
    share: does.share(share.view, TREATY.truce),
  };
  return { id, name: ANSWERS[id].name, about: ANSWERS[id].about, does: says[id] };
}

/** What was answered, as it is told from then on. */
function settledBy(id: AnswerId): NonNullable<HubReport["settled"]> {
  const answer = { ...answerFor(id), epilogue: EPILOGUES[id] };
  if (id !== "share") return answer;
  return { ...answer, does: ANSWER_DID.share(ANSWERS.share.view, TREATY.truce) };
}

/** The three things it can be told. */
export const answersFor = (): Answer[] => ANSWER_IDS.map(answerFor);

// ---- The card for the island

/** What the island in the middle can be opened up to. */
type Opens = "below" | "epilogue";

export interface HubCard {
  name: string;
  about: string;
  /** How things stand with it, a line each. */
  now: string[];
  /** What there is to do about it, and why not, if it can't be done yet. */
  go: { opens: Opens; says: string; bar: string | null } | null;
  /** Whether what it needs first is for the ship to stop. */
  anchor: boolean;
}

/** What there is to say beside the island in the middle, or null anywhere else. */
export function hubCard(game: Game): HubCard | null {
  const island = hubIsland(game);
  if (!atCoast(island, game.ship)) return null;
  const { stage, cleared } = game.hub;
  const { regions, below, bar, shutFor, settled } = hubReport(game);
  const about = HUB_CARD.about[shutFor === null ? stage : "closed"];
  const card = { name: island.name, about, now: [], go: null, anchor: false };
  if (stage === "sealed")
    return { ...card, now: [HUB_CARD.regions(regions.needed, regions.of, regions.held)] };
  if (settled) {
    const go = { opens: "epilogue", says: HUB_CARD.again, bar: null } as const;
    return { ...card, now: [HUB_CARD.told(settled.name), settled.does], go };
  }
  if (!below) return card;
  const now = [
    ...(cleared ? [HUB_CARD.gone] : []),
    below.who,
    `${below.looks}.`,
    ...(below.but ? [below.but] : []),
  ];
  const anchor = barDown(game) === "too-far";
  return {
    ...card,
    now,
    go: anchor ? null : { opens: "below", says: HUB_CARD.down, bar },
    anchor,
  };
}

/** What the key for it does here: open something, or say why not. Shut, it has only that to say. */
export function seeAbout(game: Game): { opens: Opens; says: null } | { opens: null; says: string } {
  const card = hubCard(game);
  if (!card) return { opens: null, says: HUB_CARD.nothing };
  const says = card.go ? card.go.bar : hubReport(game).bar;
  if (says !== null) return { opens: null, says };
  if (!card.go) throw new Error("nothing is in the way, and there is nothing to do");
  return { opens: card.go.opens, says };
}

// ---- What comes up by itself

/** News with a page of its own. */
export type News = "opening" | "epilogue";

/**
 * What nobody has read yet, in a game just opened. Time stops until it is read, so if none has passed
 * since it happened, it hasn't been.
 */
export function unread({ hub, tick }: Game): News | null {
  if (hub.stage === "open" && hub.tries === 0 && hub.ready === tick) return "opening";
  return hub.settled === tick ? "epilogue" : null;
}

export interface Opening {
  text: string;
  /** Who minds, and what that costs. */
  minds: string;
  where: string;
  island: number;
}

/** What is said when the hub opens. */
export function openingOf(game: Game): Opening {
  const { id, name, x, y } = hubIsland(game);
  const { regions } = hubReport(game);
  const who = whoMinds(game).map(shortOf);
  const { ship } = game;
  const way = atCoast(hubIsland(game), ship)
    ? OPENING.beside
    : OPENING.way(wayWords(Math.atan2(y - ship.y, x - ship.x)));
  return {
    text: OPENING.text(regions.held, regions.of),
    minds:
      who.length > 0
        ? OPENING.minds(start(listed(who)), who.length, -CONTEST.alarm)
        : OPENING.nobody,
    where: OPENING.where(name, way),
    island: id,
  };
}
