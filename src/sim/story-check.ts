import { EVENTS } from "../content/events";
import { GOOD_IDS } from "../content/goods";
import { POWER_IDS } from "../content/powers";
import { STORY_MOST } from "../content/story-places";
import { LANDMARKS } from "../content/tales";
import { TRADES } from "../content/trades";

/**
 * What is wrong with a place put on the planet by hand, before anybody looks at where it goes. Whoever
 * wrote it may not program, so it says what to change, and takes nothing for granted about the shape.
 */

type Loose = Record<string, unknown>;

const isLoose = (value: unknown): value is Loose =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isEmpty = (value: unknown) => typeof value !== "string" || value.trim() === "";
const listed = (names: readonly string[]) => names.join(", ");

/** The first thing any of these finds wrong. */
function firstOf<T>(some: Iterable<T>, look: (one: T) => string | null): string | null {
  for (const one of some) {
    const why = look(one);
    if (why) return why;
  }
  return null;
}

/** Anything there that nothing reads, which is as good as a spelling mistake. */
function strange(what: string, has: Loose, known: readonly string[]): string | null {
  const odd = Object.keys(has).find((key) => !known.includes(key));
  return odd === undefined
    ? null
    : `${what} has "${odd}", which means nothing. It can have: ${listed(known)}`;
}

/** What to call it in a complaint: by its id, or its name, or else by where it is in the list. */
export function calledIn(place: unknown, index: number): string {
  const { id, name } = isLoose(place) ? place : {};
  if (!isEmpty(id)) return `"${id}"`;
  return isEmpty(name) ? `number ${index + 1}` : `"${name}"`;
}

/** Why a place can't be used as it is written, or null if it can. */
export function faultInStory(place: unknown): string | null {
  if (!isLoose(place)) return "it isn't a place: copy one that is, and change that";
  const { id, choices } = place;
  return (
    strange("it", place, ["id", "at", "name", "nick", "note", "title", "text", "choices"]) ??
    faultInId(id) ??
    faultInAt(place.at) ??
    firstOf(["name", "nick", "note", "title", "text"], (key) =>
      isEmpty(place[key]) ? `its ${key} is empty: write something there` : null,
    ) ??
    faultInChoices(choices)
  );
}

function faultInId(id: unknown): string | null {
  if (typeof id !== "string" || id.trim() === "") return "its id is empty: give it a short word";
  if (!/^[a-z0-9-]+$/.test(id))
    return "its id can only have small letters, digits and dashes in it, and no spaces";
  if (id in EVENTS) return "an event in events.ts has that id already: give it another";
  if (id in LANDMARKS) return "a landmark in tales.ts has that id already: give it another";
  return null;
}

function faultInAt(at: unknown): string | null {
  if (at === undefined || at === "")
    return "it has no `at`: say which island it is on, or where at sea";
  if (typeof at === "string") return null;
  if (!isLoose(at))
    return "its `at` has to be an island's name, or a point as { x: 1200, y: -3400 }";
  return (
    strange("its `at`", at, ["x", "y"]) ??
    firstOf(["x", "y"], (key) => {
      if (at[key] === undefined)
        return `its \`at\` has no ${key}: a point at sea takes both x and y`;
      return Number.isFinite(at[key]) ? null : `the ${key} of its \`at\` isn't a number`;
    })
  );
}

function faultInChoices(choices: unknown): string | null {
  const [least, most] = STORY_MOST.choices;
  if (!Array.isArray(choices)) return `it has no choices: it takes from ${least} to ${most}`;
  if (choices.length < least || choices.length > most)
    return `it has ${choices.length} ${choices.length === 1 ? "choice" : "choices"}: it takes from ${least} to ${most}`;
  const bad = firstOf(choices.entries(), ([i, choice]) => faultInChoice(`choice ${i + 1}`, choice));
  if (bad) return bad;
  const isFree = ({ costs, gives, or }: Loose) => !costs && !gives && !or;
  return choices.some(isFree)
    ? null
    : "every choice does something: one of them has to have no `costs`, no `gives` and no `or`, for Escape";
}

function faultInChoice(which: string, choice: unknown): string | null {
  if (!isLoose(choice)) return `${which} isn't one: it takes \`says\` and \`after\` at least`;
  const { costs, gives, or, promised } = choice;
  return (
    strange(which, choice, ["says", "after", "costs", "promised", "gives", "or"]) ??
    firstOf(["says", "after"], (key) =>
      isEmpty(choice[key]) ? `the \`${key}\` of ${which} is empty: write something there` : null,
    ) ??
    (promised === undefined || promised === true
      ? null
      : `the \`promised\` of ${which} can only be true, or left out`) ??
    (costs === undefined ? null : faultInCosts(`the \`costs\` of ${which}`, costs)) ??
    (gives === undefined ? null : faultInGives(`the \`gives\` of ${which}`, gives)) ??
    (or === undefined ? null : faultInOr(which, or))
  );
}

function faultInOr(which: string, or: unknown): string | null {
  const what = `the \`or\` of ${which}`;
  if (!isLoose(or)) return `${what} takes a \`chance\` and an \`after\``;
  const { chance, after, gives } = or;
  return (
    strange(what, or, ["chance", "after", "gives"]) ??
    (typeof chance === "number" && chance > 0 && chance < 1
      ? null
      : `${what} needs a \`chance\` between 0 and 1: 0.25 is one time in four`) ??
    (isEmpty(after) ? `the \`after\` of ${what} is empty: write something there` : null) ??
    (gives === undefined ? null : faultInGives(`the \`gives\` of ${what}`, gives))
  );
}

/** An amount there can be. A cost is what is paid, so it is never less than nothing. */
function faultInAmount(what: string, by: unknown, most: number, least = -most): string | null {
  if (Number.isInteger(by) && by !== 0 && (by as number) >= least && (by as number) <= most)
    return null;
  return `${what} is ${by}: it takes a whole number from ${least} to ${most}${least < 0 ? ", and not 0" : ""}`;
}

/** Amounts of several things, by name. */
function faultInAmounts(
  what: string,
  some: unknown,
  kind: string,
  names: readonly string[],
  most: number,
  least?: number,
): string | null {
  if (!isLoose(some)) return `${what} takes ${kind}s and how many: { ${names[0]}: 2 }`;
  return firstOf(Object.entries(some), ([name, by]) =>
    names.includes(name)
      ? faultInAmount(`${name} in ${what}`, by, most, least)
      : `${what} has "${name}", and there is no such ${kind}. There are: ${listed(names)}`,
  );
}

function faultInCosts(what: string, costs: unknown): string | null {
  if (!isLoose(costs)) return `${what} takes \`goods\`, \`coin\` or both`;
  const { goods, coin } = costs;
  return (
    strange(what, costs, ["goods", "coin"]) ??
    (goods === undefined
      ? null
      : faultInAmounts(`the goods in ${what}`, goods, "good", GOOD_IDS, STORY_MOST.goods, 1)) ??
    (coin === undefined ? null : faultInAmount(`coin in ${what}`, coin, STORY_MOST.coin, 1))
  );
}

const PLAIN = ["coin", "hull", "rig", "hands", "loyalty", "goodwill", "stability"] as const;

function faultInGives(what: string, gives: unknown): string | null {
  if (!isLoose(gives)) return `${what} takes what it gives, by name: { coin: 2 }`;
  const { goods, view, trade } = gives;
  return (
    strange(what, gives, [...PLAIN, "goods", "view", "trade", "gadget", "charts"]) ??
    firstOf(PLAIN, (key) =>
      gives[key] === undefined
        ? null
        : faultInAmount(`${key} in ${what}`, gives[key], STORY_MOST[key]),
    ) ??
    (goods === undefined
      ? null
      : faultInAmounts(`the goods in ${what}`, goods, "good", GOOD_IDS, STORY_MOST.goods)) ??
    (view === undefined
      ? null
      : faultInAmounts(
          `the view in ${what}`,
          view,
          "power",
          ["all", ...POWER_IDS],
          STORY_MOST.view,
        )) ??
    (trade === undefined || (typeof trade === "string" && trade in TRADES)
      ? null
      : `${what} has the trade "${trade}", and there is no such trade. There are: ${listed(Object.keys(TRADES))}`) ??
    firstOf(["gadget", "charts"], (key) =>
      gives[key] === undefined || gives[key] === true
        ? null
        : `the \`${key}\` in ${what} can only be true, or left out`,
    )
  );
}
