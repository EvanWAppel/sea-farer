import { LOOKS } from "../content/boats";
import { ANSWER_IDS, ANSWERS, type AnswerId, WIN } from "../content/hub";
import { EPILOGUES, HUB_PAGE } from "../content/hub-words";
import { type PowerId, TREATY } from "../content/powers";
import { barDown, regionsHeld, type Waiting, whoWaits } from "../sim/hub";
import type { Game, Hub } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { shortOf } from "./powers";
import { whyNot } from "./trial";
import { daysUntil, wordsFor } from "./words";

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
      of: world.regions.filter((r) => r.ring !== "hub").length,
    },
    below: hub.stage === "open" ? belowNow(game) : null,
    bar: why && whyNot("go-down", why),
    shutFor: shut ? daysUntil(game, hub.ready) : null,
    settled: hub.answer && { ...answerFor(hub.answer), epilogue: EPILOGUES[hub.answer] },
  };
}

function belowNow(game: Game): Below {
  const { what, power, ships, yours } = whoWaits(game);
  const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0);
  const strength = sum(ships.map((s) => strengthOf(s))) / sum(yours);
  return {
    what,
    power,
    ships: ships.length,
    yours: yours.length,
    strength,
    who: power ? HUB_PAGE.rivals(shortOf(power), ships.length) : HUB_PAGE.machine(ships.length),
    looks: wordsFor(strength, LOOKS),
    but: power ? null : HUB_PAGE.built,
  };
}

function answerFor(id: AnswerId): Answer {
  const { does } = HUB_PAGE;
  const { keep, slow, share } = ANSWERS;
  const says: Record<AnswerId, string> = {
    keep: does.keep(keep.coin),
    slow: does.slow(Math.round(slow.current * 100)),
    share: does.share(share.view, TREATY.truce),
  };
  return { id, name: ANSWERS[id].name, about: ANSWERS[id].about, does: says[id] };
}

/** The three things it can be told. */
export const answersFor = (): Answer[] => ANSWER_IDS.map(answerFor);
