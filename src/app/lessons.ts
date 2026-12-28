import { TOGETHER } from "../content/company-words";
import { BATTLE } from "../content/fight-words";
import { AT_WORKS } from "../content/hub-words";
import {
  HEADING_IDS,
  HEADINGS,
  HELP,
  LESSON_IDS,
  LESSONS,
  type LessonId,
  TEACHING,
} from "../content/lessons";
import { SETTINGS } from "../content/settings-words";
import { KEYS } from "../content/text";
import { HULL, SIGHT } from "../content/tuning";
import { boardOdds, shotOdds } from "../sim/battle";
import { boatInReach, boatsInSight } from "../sim/boats";
import { capacity, weightOf } from "../sim/cargo";
import { mostHands } from "../sim/fittings";
import { dist } from "../sim/geometry";
import { windOver } from "../sim/handling";
import { claimsHere } from "../sim/holdings";
import { mastered } from "../sim/lessons";
import { atHome, inPort, openPortHere, portHere } from "../sim/port";
import { controls, landOf } from "../sim/regions";
import { offWind } from "../sim/sailing";
import { siteInReach } from "../sim/sites";
import type { Battle, Game } from "../sim/state";
import { isArmed } from "../sim/strength";
import { atCoast, islandById } from "../sim/world";
import { knowsCaptains } from "./captains";
import { edgeHere } from "./edge";
import { keyName } from "./keys";
import { ownerOf } from "./powers";
import { foodDays } from "./words";

/**
 * Teaching the player (T-901): which lesson is due, when, and how it is written. A lesson is due when
 * what it is about is about to be needed, or has just happened for the first time.
 */

/** What there is to see, with nothing opened over it. */
export interface Screen {
  /** Whether it is a fight, and then the player's turn, with nothing still playing back. */
  fight: boolean;
  turn: boolean;
  /** Whether the whole chart is open, an envoy is up, and how fast time goes. */
  chart: boolean;
  envoy: boolean;
  speed: number;
  /** Whether something urgent is being said. */
  alarm: boolean;
}

type Rule = (game: Game, screen: Screen) => boolean;
const { due: DUE } = TEACHING;

type SeaLesson = Exclude<LessonId, FightLesson>;
type FightLesson = "machine" | "fight" | "moving" | "firing" | "boarding" | "running";

// ---- At sea

const isAfloat = ({ ship }: Game): boolean => !ship.anchored && ship.sail > 0;
const awayFromHome = (game: Game): number => dist(game.ship, landOf(game, game.home));
const isNear = (game: Game, island: number): boolean =>
  atCoast(islandById(game.world, island), game.ship);

/** Degrees between the bow and straight into the wind. */
const degreesOff = (game: Game): number =>
  (Math.abs(offWind(game.ship, windOver(game, game.ship))) * 180) / Math.PI;

/** Something aboard that is of more use ashore. */
const hasCargo = ({ ship: { hold } }: Game): boolean =>
  hold.timber + hold.fibre + hold.ore + hold.salvage > 0;

/** An island that is there for the taking, with what it takes aboard. */
const couldClaim = (game: Game): boolean => claimsHere(game).some((c) => c.bar === null);

/**
 * When each is due, what matters soonest first: how to sail and what for, then what may be gone in a
 * minute, and then what will still be so.
 */
const AT_SEA: Record<SeaLesson, Rule> = {
  sail: () => true,
  envoys: (_, { envoy }) => envoy,
  raids: ({ holdings }) => holdings.some((h) => h.raid),
  edge: (game) => game.world.regions[game.region]?.ring === "rim",
  goal: isAfloat,
  creatures: (game) => edgeHere(game)?.kind === "beast",
  machinery: (game) => edgeHere(game)?.kind === "relic",
  hub: ({ hub }) => hub.stage === "open",
  pirates: (game) => boatsInSight(game).some((b) => b.kind === "pirate"),
  hazards: ({ world, ship }) =>
    world.hazards.some((h) => h.known && dist(h, ship) <= h.reach + SIGHT.island),
  boats: (game) => {
    const boat = boatInReach(game);
    // Talking to a pirate isn't free, and there is another lesson for that.
    return boat !== null && boat.captain === undefined && boat.kind !== "pirate";
  },
  food: (game) => game.ship.hungry || foodDays(game) < DUE.food,
  damage: ({ ship }) => ship.hull < DUE.hull,
  sites: (game) => game.ship.anchored && siteInReach(game) !== null,
  home: (game) => atHome(game) && hasCargo(game),
  ports: (game) => openPortHere(game) !== null && !atHome(game),
  // Before the boat goes by, and not while it is leaving home.
  anchor: (game) =>
    !game.ship.anchored &&
    (siteInReach(game) !== null || game.world.ports.some((p) => isNear(game, p.island))),
  wind: (game) => isAfloat(game) && degreesOff(game) < DUE.wind,
  offices: (game) => controls(game, game.region),
  unrest: ({ holdings }) => holdings.some((h) => h.stage !== "calm"),
  holding: ({ holdings }) => holdings.length > 0,
  claim: (game) => isArmed(game.ship) || couldClaim(game),
  // The long view, as soon as the first of it is done.
  regions: ({ ship, holdings }) => isArmed(ship) || holdings.length > 0,
  hold: (game) => weightOf(game.ship.hold) >= DUE.full * capacity(game),
  guards: ({ holdings }) => holdings.length > 0,
  landmarks: (game, { chart }) =>
    game.world.landmarks.some((l) => !l.told && (chart || isInSight(game, l.island))),
  crew: (game) => isArmed(game.ship) && inPort(game) && game.ship.hands < mostHands(game.ship),
  chart: (game) => isAfloat(game) && awayFromHome(game) > SIGHT.island,
  time: (game) => isAfloat(game) && awayFromHome(game) > DUE.far,
  powers: (game) =>
    boatsInSight(game).some((b) => b.flag) ||
    ownerOf(game, portHere(game)?.island ?? -1) !== null ||
    game.powers.some((p) => p.terms.kind === "war" || p.view >= DUE.view),
  captains: knowsCaptains,
  ship: ({ holdings, ship }) => isArmed(ship) && holdings.length > 1,
};

const isInSight = (game: Game, island: number): boolean => {
  const land = landOf(game, island);
  return land.seen && dist(land, game.ship) - land.reach < SIGHT.island;
};

// ---- In a fight

const enemies = ({ fighters }: Battle): number[] =>
  fighters.flatMap((f, i) => (f.side === "them" && f.out === null ? [i] : []));

/** Whether it is going badly for the player's own ship. */
function isLosing({ ship }: Game, { fighters }: Battle): boolean {
  const began = fighters[0]?.began ?? ship.hands;
  return !isArmed(ship) || ship.hands * 2 <= began || ship.hull < HULL.patch.upTo;
}

type FightRule = (game: Game, battle: Battle) => boolean;

/** The same for a fight, on the player's turn. Moving always matters; the rest only once they can. */
const IN_FIGHT: Record<FightLesson, FightRule> = {
  machine: (_, battle) => battle.works !== undefined,
  fight: () => true,
  running: (game, battle) => !battle.works && isLosing(game, battle),
  boarding: (game, battle) =>
    enemies(battle).some((at) => boardOdds(game, battle.turn, at) !== null),
  moving: () => true,
  firing: (game, battle) =>
    enemies(battle).some((at) => shotOdds(game, battle.turn, at, "crew") !== null),
};

// ---- Which one

/** What the player shows they know already, by what they have done or what they have open. */
export const known = (game: Game, { chart, speed }: Screen): LessonId[] => [
  ...mastered(game),
  ...(chart ? (["chart"] as const) : []),
  ...(speed > 1 ? (["time"] as const) : []),
];

/** The lesson to give now, if one is due that hasn't been given and isn't known. */
export function lessonDue(game: Game, screen: Screen): LessonId | null {
  if (screen.alarm || (screen.fight && !screen.turn)) return null;
  const done = new Set<LessonId>([...game.taught, ...known(game, screen)]);
  const { battle } = game;
  if (screen.fight)
    return battle ? firstOf(IN_FIGHT, (id) => !done.has(id) && IN_FIGHT[id](game, battle)) : null;
  return firstOf(AT_SEA, (id) => !done.has(id) && AT_SEA[id](game, screen));
}

const firstOf = <Id extends LessonId>(rules: Record<Id, unknown>, is: (id: Id) => boolean) =>
  (Object.keys(rules) as Id[]).find(is) ?? null;

/** Gives the lessons, one at a time and not too often. Times are real ones, in milliseconds. */
export class Teacher {
  #given: { id: LessonId; fight: boolean; at: number } | null = null;
  /** Nothing new is said before this. */
  #from: number;

  constructor(now: number) {
    this.#from = now + TEACHING.first * 1000;
  }

  /** The lesson to show on this screen now, if there is one. It stays until it is put away. */
  look(game: Game, screen: Screen, now: number): LessonId | null {
    // One about the sea is no use in a fight, nor the other way round. It can come up again.
    if (this.#given && this.#given.fight !== screen.fight) {
      this.#from = Math.max(this.#from, this.#given.at + TEACHING.rest * 1000);
      this.#given = null;
    }
    if (!this.#given && now >= this.#from) {
      const id = lessonDue(game, screen);
      if (id) this.#given = { id, fight: screen.fight, at: now };
    }
    return screen.alarm ? null : (this.#given?.id ?? null);
  }

  /** It has been read, or isn't wanted. The next one waits a while. */
  putAway(now: number): void {
    this.#given = null;
    this.#from = now + TEACHING.rest * 1000;
  }
}

// ---- The page of help

export interface Chapter {
  title: string;
  lessons: { id: LessonId; title: string; text: string }[];
}

/** Lessons under their headings, leaving out a heading with none. */
export function chaptersOf(ids: readonly LessonId[]): Chapter[] {
  const all = HEADING_IDS.map((under) => ({
    title: HEADINGS[under],
    lessons: LESSON_IDS.filter((id) => LESSONS[id].under === under && ids.includes(id)).map(
      (id) => ({ id, title: LESSONS[id].title, text: withKeys(LESSONS[id].text) }),
    ),
  }));
  return all.filter((c) => c.lessons.length > 0);
}

/** A key by itself in brackets, as it is in the words. */
const IN_BRACKETS = /\(([A-Z\d]|Space)\)/g;

/** A sentence with keys in it, as they are now. */
export const withKeys = (text: string): string =>
  text.replace(IN_BRACKETS, (_, key: string) => `(${keyName(key)})`);

const keysOf = (keys: readonly (readonly [string, string])[]): [string, string][] =>
  keys.map(([key, does]) => [
    key
      .split(" ")
      .map((name) => (name === "/" ? name : keyName(name)))
      .join(" "),
    does,
  ]);

/** Every key there is, at sea and in any sort of fight. */
export const allKeys = (): { title: string; keys: [string, string][] }[] => [
  { title: HELP.keys.sea, keys: keysOf([...KEYS, SETTINGS.sound.key]) },
  {
    title: HELP.keys.fight,
    keys: keysOf([...BATTLE.keys, ...TOGETHER.keys, AT_WORKS.key, SETTINGS.sound.key]),
  },
];
