import type { RoleId, TraitId } from "../content/crew";
import { ROLES, TRAITS } from "../content/crew";
import { CROSSINGS, crossingWords } from "../content/crossings";
import type { DriveId } from "../content/drives";
import { inside, start } from "../content/empire-words";
import { FITTINGS } from "../content/fittings";
import {
  CUT_OFF,
  effectWords,
  FIGURES,
  FITTING,
  FLEET_WORDS,
  PLACES,
  SENDING,
  SLOT_NAMES,
  WATER,
  YARD,
} from "../content/fleet-words";
import { type Gear, GOOD_IDS, GOODS } from "../content/goods";
import { HULLS, type HullId, SLOTS, type Slot } from "../content/hulls";
import { LOCAL_WORDS } from "../content/reasonable";
import { STANDING_WORDS, type Standing } from "../content/standing";
import { SHIP } from "../content/text";
import type { Effects } from "../content/trades";
import { CREW, DEPTHS, type Depth } from "../content/tuning";
import { UR_SHOP } from "../content/ur-goods";
import { bunker, weightOf } from "../sim/cargo";
import { nextStanding, standingOf } from "../sim/crews";
import { crossingNeeded } from "../sim/deeps";
import { canReach, draftOf } from "../sim/depths";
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
import { sendHome } from "../sim/fleet";
import { obey } from "../sim/game";
import { leastHands } from "../sim/handling";
import { depotHere } from "../sim/holdings";
import type { Ship } from "../sim/sailing";
import { boatById, type Command, type Game, type LaidUp, type Refusal } from "../sim/state";
import { effectsOf, effectsWith } from "../sim/trades";
import { accessOf, fitness } from "../sim/waterway";
import { islandById } from "../sim/world";
import { lenderOf } from "./company";
import { bunkerWords, goesBy, rigWords } from "./drives";
import { crewName, officialName } from "./places";
import { official, remote } from "./the-united";
import { copyOf, whyNot } from "./trial";
import { daysUntil, listed, wordsFor } from "./words";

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
  if (
    id === "strakes" &&
    fitness({ ...fitted, drive: "sail" }) > fitness({ ...bare, drive: "sail" })
  )
    gains.push(CROSSINGS.strakes);
  if (room > 0) gains.push(FITTING.room(room));
  if (berths > 0) gains.push(FITTING.berths(berths));
  return { gains, costs };
}

/** What somebody with a name does for the ship. */
export const personDoes = ({ role, trait }: { role: RoleId; trait: TraitId }): Doing =>
  doing(combine([ROLES[role].effects, TRAITS[trait].effects]));

type Crewed = Pick<Ship, "xp">;

/** How good a ship's crew is at it (T-1203), what that does for the ship, and how far it is to being better. */
export function crewStanding(ship: Crewed): { name: string; does: string; next: string } {
  const { name, effects } = standingOf(ship);
  const ahead = nextStanding(ship);
  return {
    name,
    does: doingWords(doing(effects)) || `${STANDING_WORDS.nothing}.`,
    // Rounded down: nobody is told they are all the way there before they are.
    next: ahead
      ? STANDING_WORDS.toNext(Math.floor(ahead.share * 100), ahead.next.name)
      : STANDING_WORDS.top,
  };
}

/** What the crew counts as in the first ship and in the second, or null if that is the same. */
export function crewBetween(one: Crewed, other: Crewed): { was: Standing; is: Standing } | null {
  const [was, is] = [standingOf(one), standingOf(other)];
  return was === is ? null : { was, is };
}

/**
 * What to say of another ship that couldn't get home from here, when the one the player has could.
 * Null if it could as well, or if neither can.
 */
export function cutOff(game: Game, other: Fitted): string | null {
  const { world, home, ship } = game;
  const island = islandById(world, home);
  const gets = (s: Fitted) => canReach(world, ship, island, accessOf({ drive: "sail", ...s }));
  if (!gets(ship) || gets(other)) return null;
  const n = crossingNeeded(world, ship, island);
  if (n) return crossingWords("battered", n - fitness({ drive: "sail", ...other }));
  const draft = draftOf(other);
  // A hull fit for the ocean gets anywhere, so there is always a deeper one than this.
  return CUT_OFF(DEPTHS[DEPTHS.indexOf(draft) + 1] as Depth, inside(officialName(game, home)));
}

/** The same, for a ship that an order would move the player into in the middle of a fight. */
export function cutOffBy(game: Game, command: Command): string | null {
  if (command.type !== "spoils" || command.choose !== "commandeer") return null;
  const beaten = beatenIn(game);
  return beaten ? cutOff(game, boatById(game, beaten.boat as number).ship) : null;
}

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
type Fitted = Pick<Ship, "kind" | "gear"> & { drive?: DriveId; xp?: number };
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
export const ownFigures = (game: Game): { name: string; says: string }[] => [
  {
    name: CROSSINGS.name,
    says: [CROSSINGS.fit(fitness(game.ship)), game.ship.tarred && UR_SHOP.tarred]
      .filter(Boolean)
      .join(" · "),
  },
  ...(game.ship.drive === "steam"
    ? [{ name: LOCAL_WORDS.bunker, says: bunkerWords(bunker(game.ship)) }]
    : []),
  ...FIGURE_IDS.map((id) => ({
    name: FIGURES[id].name,
    says: FIGURES[id].says(figuresOf(game, game.ship)[id]),
  })),
];

/**
 * Another ship next to the player's: how each sails, and in how deep water, what each has places
 * for, and what the crew counts as in it. One that isn't built yet has had no crew to say anything of.
 */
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
  const [ours, its] = [draftOf(game.ship), draftOf(ship)];
  const deeper = DEPTHS.indexOf(its) - DEPTHS.indexOf(ours);
  const water = row(WATER.name, WATER.says[ours], WATER.says[its], deeper);
  const slots = SLOTS.map((slot) => {
    const [ours, its] = [slotsIn(game.ship, slot), slotsIn(ship, slot)];
    return row(PLACES(SLOT_NAMES[slot]), `${ours}`, `${its}`, its - ours);
  });
  const a = fitness(game.ship),
    b = fitness({ drive: "sail", ...ship });
  const all = [
    ...figures,
    water,
    row(CROSSINGS.name, CROSSINGS.fit(a), CROSSINGS.fit(b), b - a),
    ...slots,
  ];
  if (ship.xp === undefined) return all;
  const [was, is] = [standingOf(game.ship), standingOf({ xp: ship.xp })];
  return [...all, row(YARD.crew, was.name, is.name, is.from - was.from)];
}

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

export const conditionOf = ({ hull, rig, drive, tarred }: Ship) =>
  [
    YARD.state(wordsFor(hull, SHIP.hullWords), goesBy({ drive }), rigWords({ drive, rig })),
    tarred && UR_SHOP.tarred,
  ]
    .filter(Boolean)
    .join(" ");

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
    standing: remote(game, laid.island) ? official() : readiness(game, laid, laid.island !== here),
    condition: remote(game, laid.island)
      ? official()
      : `${conditionOf(laid.ship)} ${STANDING_WORDS.brief(standingOf(laid.ship).name)}`,
    aboard: remote(game, laid.island) ? official() : aboardOf(laid.ship),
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
  const cut = cutOff(game, ship);
  const leaves = YARD.changeAbout(game.called, hands, weightOf(hold));
  const crew = crewBetween(game.ship, ship);
  const counts = crew ? ` ${YARD.changeCrew(crew.was.name, crew.is.name)}` : "";
  const short = ship.hands < least ? ` ${YARD.changeShort(ship.hands, least)}` : "";
  return { can: true, says: (cut ? `${cut} ` : "") + leaves + counts + short };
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

/** The beaten ship that is next to be decided about. */
const beatenIn = ({ battle }: Game) =>
  battle?.fighters.find((f) => f.side === "them" && f.out === "struck");

/** The same, for whichever beaten ship an order is about, and only by name. */
export function lenderOn(game: Game, command: Command): string | null {
  if (command.type !== "spoils" || command.choose !== "send") return null;
  const beaten = beatenIn(game);
  return beaten ? (lenderFor(game, beaten.boat as number)?.ship ?? null) : null;
}
