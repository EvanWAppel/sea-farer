import { COMPANY } from "../content/company";
import { FOUGHT_TOGETHER, type Party, TELLING, TOGETHER } from "../content/company-words";
import { AT_WORKS } from "../content/hub-words";
import { HULLS } from "../content/hulls";
import { HULL } from "../content/tuning";
import { isHooked } from "../sim/battle";
import { captainById } from "../sim/captains";
import { crewFor, type Foe, sidesFor } from "../sim/company";
import { type Facing, facingTo, hexDistance } from "../sim/hex";
import {
  type BattleNote,
  type Boat,
  boatById,
  type Captain,
  type Game,
  type Side,
} from "../sim/state";
import { worksOf } from "./drives";
import type { Joined, Scene, SceneNote, Shown } from "./replay";
import { listed } from "./words";

/** Fights with more than two ships in them (M7). What is said and shown of two is in log.ts and orders.ts. */

/** Whether anybody has company. If not, everything is as it is for one ship against one. */
export const isCompany = (scene: Scene): boolean => scene.fighters.length > 2;

const at = (scene: Scene, who: number): Shown => {
  const ship = scene.fighters[who];
  if (!ship) throw new Error(`no fighter ${who}`);
  return ship;
};

/** What a ship is called. The player's own isn't called anything: it is "you". */
export const calledIn = (scene: Scene, who: number): string => at(scene, who).name ?? "";

/** Places in the list of the ships on a side, in or out of the fight. */
export const shipsOf = (scene: Scene, side: Side): number[] =>
  scene.fighters.flatMap((f, i) => (f.side === side ? [i] : []));

export const stillAt = (scene: Scene, side: Side): number[] =>
  shipsOf(scene, side).filter((i) => at(scene, i).out === null);

/** The beaten ship being decided about, which is always the first, and how many there are after it. */
export function beatenIn(scene: Scene): { first: number; more: number } {
  const beaten = shipsOf(scene, "them").filter((i) => at(scene, i).out === "struck");
  const [first] = beaten;
  if (first === undefined) throw new Error("nobody is beaten");
  return { first, more: beaten.length - 1 };
}

/** Whether somebody's grapnels are in a ship, as far as has been shown. */
export function isHeld(scene: Scene, who: number): boolean {
  const { side, at: here, out } = at(scene, who);
  return (
    out === null &&
    scene.fighters.some(
      (f) =>
        f.side !== side &&
        f.out === null &&
        f.gear.includes("grapnels") &&
        hexDistance(f.at, here) === 1,
    )
  );
}

export type State = keyof typeof TOGETHER.states;

/** Everything worth a word about how a ship is, the worst first. */
export function statesOf(scene: Scene, who: number): State[] {
  const { out, braced, hull } = at(scene, who);
  if (out !== null) return [out];
  const states: State[] = [];
  if (isHeld(scene, who)) states.push("hooked");
  if (braced) states.push("braced");
  if (hull < HULL.holed) states.push("holed");
  return states;
}

/** A ship in one line, for a card with no room for more. */
export const briefly = ({ kind, hull, rig, hands, look, drive }: Shown): string => {
  const [name, sound, left] = [HULLS[kind].name, Math.ceil(hull), Math.round(rig)];
  return look === "warden"
    ? AT_WORKS.brief(name, sound, left)
    : TOGETHER.brief(name, sound, worksOf({ drive }), left, hands);
};

// ---- Playing it back

/** Whoever a note is the doing of. Going down and giving up are done to a ship, and neither the current nor the machine is anybody. */
function doerOf(note: SceneNote | undefined): number | null {
  switch (note?.what) {
    case "moved":
    case "turned":
    case "fired":
    case "braced":
    case "mended":
    case "boarded":
    case "fled":
    case "tended":
      return note.who;
    default:
      return null;
  }
}

/**
 * Give the turn to whoever does the next thing. Nobody stays behind the rail past the start of their
 * own turn, and that goes for those who had one and did nothing with it.
 */
export function passTurn(scene: Scene, pending: readonly SceneNote[]): void {
  const next = doerOf(pending[pending[0]?.what === "round" ? 1 : 0]);
  if (next === null || next === scene.turn) return;
  const { side } = at(scene, next);
  const from = at(scene, scene.turn).side === side && scene.turn < next ? scene.turn : -1;
  scene.fighters.forEach((ship, i) => {
    if (ship.side === side && i > from && i <= next) ship.braced = false;
  });
  scene.turn = next;
}

/** What moves everybody at once. */
const MOVES_ALL = ["drifted", "pushed"];

/** Whether a note is shown together with the one before: a new round, and everybody moved along at once. */
export function goesWithLast(scene: Scene, next: SceneNote | undefined): boolean {
  if (next?.what === "round") return true;
  if (next?.what === "fired") {
    const last = scene.log.findLast((n) => n.what !== "lost");
    return last?.what === "fired" && last.who === next.who && last.at === next.at;
  }
  if (next?.what === "lost" && scene.log.at(-1)?.what === "fired") return true;
  if (!next || !isCompany(scene) || !MOVES_ALL.includes(next.what)) return false;
  return scene.log.at(-1)?.what === next.what;
}

/** How long to leave up what is shown now, in ms. The more ships there are, the less for each. */
export function paceOf(scene: Scene): number {
  const { each, least } = TELLING;
  if (!isCompany(scene)) return each;
  const still = scene.fighters.filter((f) => f.out === null).length;
  const share = Math.min(each, (each * 2) / Math.max(1, still));
  switch (scene.log.at(-1)?.what) {
    case "fired":
    case "boarded":
    case "struck":
    case "sank":
    case "fled":
    case "lost":
      return Math.max(share, least);
    default:
      return share;
  }
}

// ---- In words

const partyIn = (scene: Scene, who: number): Party => ({
  you: at(scene, who).boat === null,
  name: calledIn(scene, who),
});

const percent = (n: number) => Math.max(1, Math.round(n));

/**
 * A note as a sentence with both ships named, or null if it is the same sentence as when there were
 * two. `run` is how many hexes a ship has gone ahead.
 */
export function toldTogether(scene: Scene, note: BattleNote, run: number): string | null {
  const said = FOUGHT_TOGETHER;
  switch (note.what) {
    case "moved":
      return said.sailed(partyIn(scene, note.who), run);
    case "drifted":
      return said.drifted;
    case "mended":
      return said.mended(
        partyIn(scene, note.who),
        note.part === "rig" ? worksOf(at(scene, note.who)) : note.part,
        note.by,
      );
    case "boarded": {
      const { who, at, won, lost, felled } = note;
      return said.boarded(partyIn(scene, who), partyIn(scene, at), won, lost, felled);
    }
    case "fired": {
      const { hits, shots, lost, aim, by = "muskets", felled = 0 } = note;
      const [who, target] = [partyIn(scene, note.who), partyIn(scene, note.at)];
      if (hits === 0) return said.missed(who, target, shots, by);
      if (aim === "crew")
        return lost === 0 ? said.grazed(who, target, hits) : said.felled(who, target, lost);
      if (aim === "hull") {
        const worse = said.hull(who, target, hits, shots, percent(lost), by);
        return felled > 0 ? worse + said.splinters(target, felled) : worse;
      }
      const works = worksOf(at(scene, note.at));
      return lost === 0
        ? said.bare[works](who, target, hits, shots, by)
        : said[works](who, target, hits, shots, percent(lost), by);
    }
    default:
      return null;
  }
}

/** The map in words, for whoever can't see it: the ship with the orders, and everybody else from there. */
export function lookAroundAll(
  scene: Scene,
  who: number,
  aimed: number,
  facings: readonly string[],
): string[] {
  const words = TOGETHER.around;
  const facing = (to: Facing) => facings[to] as string;
  const here = at(scene, who);
  const first = here.name === null ? [] : [words.ship(here.name, facing(here.facing))];
  const others = scene.fighters.flatMap((ship, i) => {
    if (i === who || ship.out !== null) return [];
    const far = words.far(hexDistance(here.at, ship.at));
    const way = facing(facingTo(here.at, ship.at));
    if (ship.name === null) return [words.you(far, way, facing(ship.facing))];
    const whose = i === aimed ? words.aimed : words.whose[ship.side];
    return [words.other(ship.name, whose, far, way, facing(ship.facing))];
  });
  return [...first, ...others];
}

// ---- The start

/** A captain as they were before anything happened: one lost in the first turn is gone from the game. */
export type Commander = Pick<Captain, "name" | "called" | "order">;

export const commandersOf = ({ captains }: Game): Commander[] =>
  captains.map(({ name, called, order }) => ({ name, called, order }));

const captainOf = (game: Game, { captain }: Boat): string | null =>
  captain === undefined ? null : captainById(game, captain).name;

/** The captain of each ship in a fight, or null for everybody else's. */
export const captainsIn = (game: Game): (string | null)[] =>
  (game.battle?.fighters ?? []).map(({ boat }) =>
    boat === null ? null : captainOf(game, boatById(game, boat)),
  );

/** The same, for a fight as it began. No two ships of the player's have the same name. */
export const captainsAt = ({ ships }: Joined, commanders: readonly Commander[]) =>
  ships.map(({ boat }) => commanders.find((c) => c.called === boat?.name)?.name ?? null);

/** Several of them by name, for after "the". */
const ships = (names: readonly string[]): string =>
  listed(names.map((n, i) => (i > 0 ? `the ${n}` : n)));

/**
 * Who would join in on each side if this one were fought now, or null for a side that nobody would.
 * By name, as nobody is ever near enough to join in and too far off to be seen.
 */
export function joinersAgainst(game: Game, foe: Foe): Record<Side, string | null> {
  const { you, them } = sidesFor(game, foe);
  const { would } = TOGETHER;
  return {
    you: you.length > 0 ? would.you(listed(you.map((b) => captainOf(game, b) ?? b.name))) : null,
    them: them.length > 0 ? would.them(ships(them.map((b) => b.name))) : null,
  };
}

/** What ends a crowded fight, for its first round. The rest run once the one it began with is out. */
export function ruleIn(scene: Scene): string {
  const { rule } = TOGETHER;
  const [first] = shipsOf(scene, "them");
  const [lead, ...rest] = stillAt(scene, "them");
  const isLed = rest.length > 0 && lead === first;
  return isLed ? `${rule.them(calledIn(scene, lead as number))} ${rule.you}` : rule.you;
}

/** Who has joined in on each side, in a few words for the caption. Nothing, if nobody has. */
export function companyLine(scene: Scene): string {
  const theirs = shipsOf(scene, "them").slice(1);
  const ours = shipsOf(scene, "you").slice(1);
  const { them, you } = TOGETHER.with;
  const said: string[] = [];
  if (theirs.length > 0) {
    const names = theirs.map((i) => calledIn(scene, i));
    said.push(them(ships(names), names.length));
  }
  if (ours.length > 0) {
    const names = ours.map((i) => at(scene, i).captain ?? calledIn(scene, i));
    said.push(you(listed(names), names.length));
  }
  return said.join(" ");
}

/** The same with why each of them is here, to be written down. */
export function joinedNotes(
  game: Game,
  scene: Scene,
  commanders: readonly Commander[],
): SceneNote[] {
  const { why, them, you } = TOGETHER.joined;
  const [first, ...rest] = shipsOf(scene, "them");
  const lead = game.boats.find((b) => b.id === at(scene, first as number).boat);
  const theirs = rest.map((i) => {
    const { boat: id, name } = at(scene, i);
    const boat = game.boats.find((b) => b.id === id);
    if (boat?.kind === "warden") return AT_WORKS.another(name as string);
    if (boat?.flag) return (lead?.kind === "patrol" ? why.patrol : why.flag)(name as string);
    const hunts = boat && lead && (boat.lead === lead.id || lead.lead === boat.id);
    return (hunts ? why.pack : why.passing)(name as string);
  });
  const ours = shipsOf(scene, "you")
    .slice(1)
    .map((i) => {
      const { name, captain } = at(scene, i);
      const kind = commanders.find((c) => c.called === name)?.order?.kind;
      const says = kind === "patrol" ? why.onPatrol : why.escort;
      return says(captain ?? "", name ?? "");
    });
  const notes: SceneNote[] = [];
  if (theirs.length > 0) notes.push({ what: "joined", side: "them", text: them(listed(theirs)) });
  if (ours.length > 0) notes.push({ what: "joined", side: "you", text: you(listed(ours)) });
  return notes;
}

// ---- The end

export interface Fate {
  side: Side;
  text: string;
}

/** The player has left the fight, or lost it: the captains still in it got away, except for these. */
export function scatter(scene: Scene, sunk: readonly string[]): void {
  for (const ship of scene.fighters)
    if (ship.captain !== null) ship.out ??= sunk.includes(ship.name ?? "") ? "sunk" : "fled";
}

/** What became of each captain and each enemy. `held` is whether the player saw the fight out. */
export function fatesOf(scene: Scene, held: boolean): Fate[] {
  const { you, them } = TOGETHER.fate;
  const ours = shipsOf(scene, "you")
    .slice(1)
    .map((i): Fate => {
      const { out, name, captain } = at(scene, i);
      const [who, ship] = [captain ?? "", name ?? ""];
      const how = (): keyof typeof you => {
        if (out === "sunk") return "sunk";
        if (out === "struck") return held ? "back" : "taken";
        if (!held) return "away";
        return out === "fled" ? "left" : "safe";
      };
      return { side: "you", text: you[how()](who, ship) };
    });
  const theirs = shipsOf(scene, "them").map(
    (i): Fate => ({ side: "them", text: them[at(scene, i).out ?? "stayed"](calledIn(scene, i)) }),
  );
  return [...ours, ...theirs];
}

/** The captains' chances of getting away if the player leaves now, best first, each said once. */
export function chasesOf(game: Game): number[] {
  const { battle } = game;
  if (!battle) throw new Error("there is no fight to leave");
  const chances = battle.fighters
    .filter((f) => f.side === "you" && f.boat !== null && f.out === null)
    .map((f) => (isHooked(game, "you", f.at) ? COMPANY.hooked : COMPANY.away));
  return [...new Set<number>(chances)].sort((a, b) => b - a);
}

/** The captains' ships that have struck, which are lost if the player leaves now. */
export const takenOnLeaving = (game: Game): string =>
  ships(
    (game.battle?.fighters ?? []).flatMap(({ side, boat, out }) =>
      side === "you" && boat !== null && out === "struck" ? [boatById(game, boat).name] : [],
    ),
  );

/** The captain's ship that the hands for a prize would come off, and how many that leaves aboard. */
export function lenderOf(game: Game, hands: number): { ship: string; left: number } {
  const crew = crewFor(game, hands);
  const boat = game.boats.find((b) => b.ship === crew);
  if (!boat) throw new Error("nobody has the hands");
  return { ship: boat.name, left: boat.ship.hands - hands };
}
