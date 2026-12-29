import type { RoleId, TraitId } from "../content/crew";
import { ROLES, TRAITS } from "../content/crew";
import { DRIVE_IDS, DRIVES, type DriveId, REFITS } from "../content/drives";
import { inside, start } from "../content/empire-words";
import { FITTINGS } from "../content/fittings";
import {
  effectWords,
  FIGURES,
  FITTING,
  FLEET_WORDS,
  PLACES,
  REFIT,
  SENDING,
  SLOT_NAMES,
  YARD,
} from "../content/fleet-words";
import { type Gear, GOOD_IDS, GOODS, type Goods } from "../content/goods";
import { HULL_IDS, HULLS, type HullId, SLOTS, type Slot } from "../content/hulls";
import { SHIP } from "../content/text";
import type { Effects } from "../content/trades";
import { CREW } from "../content/tuning";
import { weightOf } from "../sim/cargo";
import { paceOf } from "../sim/drives";
import {
  barToFit,
  combine,
  countOf,
  fittingOf,
  freeSlots,
  mostHands,
  roomIn,
  slotsIn,
} from "../sim/fittings";
import { barToBuild, sendHome } from "../sim/fleet";
import { obey } from "../sim/game";
import { leastHands } from "../sim/handling";
import { depotHere } from "../sim/holdings";
import { barToRefit } from "../sim/refits";
import type { Ship } from "../sim/sailing";
import { boatById, type Command, type Game, type LaidUp, type Refusal } from "../sim/state";
import { effectsOf, effectsWith } from "../sim/trades";
import { lenderOf } from "./company";
import { goesBy, rigWords } from "./drives";
import { crewName, officialName } from "./places";
import { copyOf, whyNot } from "./trial";
import { daysUntil, lackOf, listed, wordsFor } from "./words";

/** Whatever does something for a ship, in words: what you gain by it, and what it costs you. */
export interface Doing {
  gains: string[];
  costs: string[];
}

function doing(effects: Partial<Effects>): Doing {
  const said = (Object.entries(effects) as [keyof Effects, number][]).flatMap(
    ([id, value]) => effectWords(id, value) ?? [],
  );
  const those = (good: boolean) => said.filter((s) => s.good === good).map((s) => s.says);
  return { gains: those(true), costs: those(false) };
}

/** What a fitting does aboard a ship of this hull. Arms say it in their descriptions. */
export function fittingDoes(id: Gear, kind: HullId): Doing {
  const bare = { kind, gear: [] };
  const fitted = { kind, gear: [id] };
  const { gains, costs } = doing(fittingOf(id).effects ?? {});
  const room = roomIn(fitted) - roomIn(bare);
  const berths = mostHands(fitted) - mostHands(bare);
  if (room > 0) gains.push(FITTING.room(room));
  if (berths > 0) gains.push(FITTING.berths(berths));
  return { gains, costs };
}

/** What somebody with a name does for the ship. */
export const personDoes = ({ role, trait }: { role: RoleId; trait: TraitId }): Doing =>
  doing(combine([ROLES[role].effects, TRAITS[trait].effects]));

/** All of it as a sentence or two. */
export function doingWords({ gains, costs }: Doing): string {
  const gain = gains.length > 0 ? `${start(listed(gains))}.` : "";
  const cost = costs.length > 0 ? `${FITTING.but} ${listed(costs)}.` : "";
  return [gain, cost].filter(Boolean).join(" ");
}

/** One thing about a ship, next to the same thing about the player's. */
export interface Compared {
  name: string;
  yours: string;
  theirs: string;
  /** How theirs is, or null if there is nothing in it. */
  is: "better" | "worse" | null;
}

/** With nothing said about what drives it, it sails, as any hull does when it is built. */
type Fitted = Pick<Ship, "kind" | "gear"> & { drive?: DriveId };
type Figure = keyof typeof FIGURES;
const FIGURE_IDS = Object.keys(FIGURES) as Figure[];

/** Every figure about a ship as it would be with the player and their company aboard. */
export function figuresOf(game: Game, ship: Fitted): Record<Figure, number> {
  const effects = effectsWith(game, ship);
  const { speed, turn, tough } = HULLS[ship.kind];
  const least = leastHands(ship.kind, effects);
  return {
    // With the wind where it likes it, or an engine with all that it needs.
    speed: (speed * effects.speed * (paceOf({ drive: ship.drive ?? "sail" }) || 1)) / 10,
    turn: (turn * effects.turn * 180) / Math.PI,
    room: roomIn(ship) + effects.hold,
    least,
    most: mostHands(ship),
    eats: least * CREW.eats * effects.appetite,
    tough,
  };
}

/** The ones it is better to have less of. */
const FEWER: ReadonlySet<Figure> = new Set<Figure>(["least", "eats"]);

/** The player's own ship's figures, in words. */
export const ownFigures = (game: Game): { name: string; says: string }[] =>
  FIGURE_IDS.map((id) => ({
    name: FIGURES[id].name,
    says: FIGURES[id].says(figuresOf(game, game.ship)[id]),
  }));

/** Another ship next to the player's: how each sails, and what each has places for. */
export function compare(game: Game, ship: Fitted): Compared[] {
  const [yours, theirs] = [figuresOf(game, game.ship), figuresOf(game, ship)];
  const row = (name: string, a: string, b: string, by: number): Compared => ({
    name,
    yours: a,
    theirs: b,
    // What reads the same is the same.
    is: a === b ? null : by > 0 ? "better" : "worse",
  });
  const figures = FIGURE_IDS.map((id) => {
    const { name, says } = FIGURES[id];
    const by = (theirs[id] - yours[id]) * (FEWER.has(id) ? -1 : 1);
    return row(name, says(yours[id]), says(theirs[id]), by);
  });
  const slots = SLOTS.map((slot) => {
    const [ours, its] = [slotsIn(game.ship, slot), slotsIn(ship, slot)];
    return row(PLACES(SLOT_NAMES[slot]), `${ours}`, `${its}`, its - ours);
  });
  return [...figures, ...slots];
}

/** What stands in the way of building a hull here, in words, or null if nothing does. */
export function buildBar(game: Game, hull: HullId): string | null {
  const why = barToBuild(game, hull);
  if (why === "short") return YARD.short(lackOf(game, HULLS[hull].needs));
  return why && whyNot("build-ship", why);
}

/** Something the ship could go by instead of what it does. */
export interface RefitOffer {
  drive: DriveId;
  name: string;
  about: string;
  needs: Partial<Goods>;
  /** What else it takes: how long, and how far up the player has to be. */
  takes: string;
  /** What stands in the way, in words, or null if nothing does. */
  bar: string | null;
}

/** Everything the ship here could be made to go by. */
export const refitsHere = (game: Game): RefitOffer[] =>
  DRIVE_IDS.filter((id) => id !== game.ship.drive).map((drive) => {
    const { name, about } = DRIVES[drive];
    const { needs, days, level, spaces } = REFITS[drive];
    const why = barToRefit(game, drive);
    const bar = why === "short" ? YARD.short(lackOf(game, needs)) : why && whyNot("refit", why);
    return { drive, name, about, needs, takes: REFIT.takes(days, level, spaces), bar };
  });

/** The biggest hull that could be built here now, if any could. */
export const canBuild = (game: Game): HullId | null =>
  HULL_IDS.findLast((id) => barToBuild(game, id) === null) ?? null;

/** Where a laid-up ship is in its life, in words. `there` is for looking at it from elsewhere. */
export function readiness(game: Game, { how, ready }: LaidUp, there = false): string {
  const left = daysUntil(game, ready);
  if (how === "coming") return (there ? FLEET_WORDS.coming : YARD.coming)(left);
  return YARD.ready;
}

export interface Berthed {
  /** Its place in the list of ships laid up. */
  which: number;
  called: string;
  hull: HullId;
  how: LaidUp["how"];
  standing: string;
  condition: string;
  aboard: string;
  fitted: string;
  /** The island it is at, or headed for, and what that is called. */
  island: number;
  place: string;
}

export const conditionOf = ({ hull, rig, drive }: Ship) =>
  YARD.state(wordsFor(hull, SHIP.hullWords), goesBy({ drive }), rigWords({ drive, rig }));

export function aboardOf({ hands, hold }: Ship): string {
  const crew = hands > 0 ? [SHIP.hands(hands)] : [];
  const goods = GOOD_IDS.filter((g) => hold[g] > 0).map(
    (g) => `${hold[g]} ${GOODS[g].name.toLowerCase()}`,
  );
  return start(listed([...crew, ...goods]) || YARD.nothing);
}

/** Fittings by name, with how many of each. */
export function gearWords(gear: readonly Gear[]): string {
  const names = [...new Set(gear)].map((id) => {
    const n = countOf({ gear }, id);
    return `${FITTINGS[id].name.toLowerCase()}${n > 1 ? ` (${n})` : ""}`;
  });
  return start(listed(names) || YARD.bare);
}

/** Every ship laid up anywhere, in the order they are kept in. */
export function fleetOf(game: Game): Berthed[] {
  const here = depotHere(game)?.island;
  return game.laidUp.map((laid, which) => ({
    which,
    called: laid.called,
    hull: laid.ship.kind,
    how: laid.how,
    standing: readiness(game, laid, laid.island !== here),
    condition: conditionOf(laid.ship),
    aboard: aboardOf(laid.ship),
    fitted: gearWords(laid.ship.gear),
    island: laid.island,
    place: placeName(game, laid.island),
  }));
}

/**
 * Home is home. Everywhere else has a name. Either way it is for the middle of a sentence.
 * This is the chart's name, for lists, labels and orders: the working parts.
 */
export const placeName = (game: Game, island: number): string =>
  island === game.home ? FLEET_WORDS.home : inside(officialName(game, island));

/** The same in the crew's words, for what the log says of somewhere. */
export const crewPlace = (game: Game, island: number): string =>
  island === game.home ? FLEET_WORDS.home : inside(crewName(game, island));

/** The ones in the harbour the player is in. */
export const fleetHere = (game: Game): Berthed[] => {
  const here = depotHere(game)?.island;
  return fleetOf(game).filter((b) => b.island === here);
};

export interface SlotReport {
  slot: Slot;
  name: string;
  filled: string;
  free: number;
  items: { id: Gear; aboard: number; locker: number }[];
}

/** Every kind of place aboard, and what is in it or could be. */
export function slotsOf({ ship, locker }: Pick<Game, "ship" | "locker">): SlotReport[] {
  const ids = [...new Set([...ship.gear, ...locker])];
  // In the order of the list of fittings, so that nothing moves when it is put on or taken off.
  const known = (Object.keys(FITTINGS) as Gear[]).filter((id) => ids.includes(id));
  return SLOTS.map((slot) => {
    const all = slotsIn(ship, slot);
    const free = freeSlots(ship, slot);
    const items = known
      .filter((id) => fittingOf(id).slot === slot)
      .map((id) => ({
        id,
        aboard: countOf(ship, id),
        locker: countOf({ gear: locker }, id),
      }));
    return { slot, name: SLOT_NAMES[slot], filled: FITTING.filled(all - free, all), free, items };
  });
}

/** How many of a fitting there are, aboard and in the locker. */
export function haveWords({ ship, locker }: Pick<Game, "ship" | "locker">, id: Gear): string {
  const [aboard, spare] = [countOf(ship, id), countOf({ gear: locker }, id)];
  return [
    ...(aboard > 0 ? [FITTING.aboard(aboard)] : []),
    ...(spare > 0 ? [FITTING.locker(spare)] : []),
  ].join(", ");
}

/** What becomes of a fitting that the ship can't put on once it is made, or null if it can. */
export function waits({ ship }: Pick<Game, "ship">, id: Gear): string | null {
  const why = barToFit(ship, id);
  return why && `${whyNot("fit", why)} ${FITTING.toLocker}`;
}

/** How many of the things in the locker the ship could put on now. */
export const fittable = ({ ship, locker }: Pick<Game, "ship" | "locker">): number =>
  new Set(locker.filter((id) => barToFit(ship, id) === null)).size;

/** What changing to a ship laid up here would leave behind, in words, or why it can't be done. */
export function changing(game: Game, which: number): { can: boolean; says: string } {
  // Tried out on a copy, so that what is promised is what happens.
  const copy = copyOf(game);
  const refused = obey(copy, { type: "take-ship", which }).find((e) => e.type === "refused");
  if (refused) return { can: false, says: whyNot("take-ship", refused.why) };
  const { hands, hold } = (copy.laidUp[which] as LaidUp).ship;
  const { ship } = copy;
  const least = leastHands(ship.kind, effectsOf(copy));
  const leaves = YARD.changeAbout(game.called, hands, weightOf(hold));
  const short = ship.hands < least ? ` ${YARD.changeShort(ship.hands, least)}` : "";
  return { can: true, says: leaves + short };
}

/** What sending a beaten boat home would come to, or why it can't be done. */
export type Sending =
  { why: Refusal } | { why: null; hands: number; left: number; place: string; days: number };

export function sendingOf(game: Game, boat: number): Sending {
  // Tried out on a copy, so that what is promised is what happens.
  const copy = copyOf(game);
  const why = sendHome(copy, boatById(copy, boat));
  if (why) return { why };
  const sent = copy.laidUp.at(-1);
  if (!sent) throw new Error("the ship was sent home and isn't on its way");
  return {
    why: null,
    hands: sent.ship.hands,
    left: copy.ship.hands,
    place: sent.island === game.home ? SENDING.home : officialName(game, sent.island),
    days: daysUntil(game, sent.ready),
  };
}

/** The captain's ship that the hands to send a beaten boat home would come off, if not the player's own. */
export function lenderFor(game: Game, boat: number): { ship: string; left: number } | null {
  const sending = sendingOf(game, boat);
  if (sending.why !== null || sending.left !== game.ship.hands) return null;
  return lenderOf(game, sending.hands);
}

/** The same, for whichever beaten ship an order is about, and only by name. */
export function lenderOn(game: Game, command: Command): string | null {
  if (command.type !== "spoils" || command.choose !== "send") return null;
  const beaten = game.battle?.fighters.find((f) => f.side === "them" && f.out === "struck");
  return beaten ? (lenderFor(game, beaten.boat as number)?.ship ?? null) : null;
}
