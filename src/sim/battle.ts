import {
  BOARD,
  BRACE,
  FIELD,
  FOE,
  GRAPNELS,
  LOG,
  LOST_WRECKAGE,
  MEND,
  MOVE,
  MUSKETS,
  STRIKE,
  WEAPONS,
  WRECKAGE,
} from "../content/battle";
import { BOATS, type BoatClass, TRAFFIC } from "../content/boats";
import { BLOCKADE } from "../content/breaking-in";
import { SEA_CLAIMS } from "../content/claiming";
import { COMPANY } from "../content/company";
import { DRIVING } from "../content/drives";
import { GOOD_IDS, type Goods } from "../content/goods";
import { HULLS } from "../content/hulls";
import { LEVELS } from "../content/levels";
import { rules as blue } from "../content/seas/blue-murder-words";
import { labels as court, SEA as MUCH, rules as nobles } from "../content/seas/much-obliged-words";
import { sea as hours, rules as monsters } from "../content/seas/small-hours-words";
import { T, TENA } from "../content/seas/tena";
import type { Effects } from "../content/trades";
import { HULL, RIG } from "../content/tuning";
import { newName } from "./boats";
import { captainById } from "./captains";
import { addedWeight, capacity, cargoWeight, noGoods, roomFor, roomIn } from "./cargo";
import { regroup, sidesFor, standDown } from "./company";
import { countLosses, loseFleet } from "./convoy";
import { hasFought, thinOut } from "./crews";
import { isSailing, paceOf, supplyOf } from "./drives";
import { gain } from "./experience";
import { clearWaterNear, fieldAround, fieldBelow, placesBeside } from "./field";
import { barToFit, mostHands } from "./fittings";
import { sendHome } from "./fleet";
import { chooseAct } from "./foe";
import { gunsServed } from "./guns";
import { handsShare, rigShare } from "./handling";
import {
  ahead,
  atEdge,
  between,
  type Facing,
  facingOf,
  type Hex,
  hexDistance,
  hexKey,
  hexPoint,
  isAbeam,
  isAhead,
  linesBetween,
  onMap,
  sameHex,
  turned,
} from "./hex";
import { loseShip } from "./loss";
import { mourn } from "./people";
import { savePart } from "./refits";
import { next, type Rng } from "./rng";
import type { Ship } from "./sailing";
import { beatenAdmiral, frunkle } from "./seas/admiral";
import { getUp } from "./seas/afterglow";
import { luckyShot } from "./seas/bleeding-edge";
import { painted, rested, seeingBlue } from "./seas/blue-effects";
import { bite } from "./seas/breathes-out-water";
import { air, landFlight } from "./seas/finders-flight";
import { lance } from "./seas/fittings";
import { luck } from "./seas/join";
import { fire as firedInMourning } from "./seas/not-amused";
import { drifting } from "./seas/pleasure";
import {
  type Aim,
  type Battle,
  type BattleAct,
  type BattleNote,
  type Boat,
  boatById,
  type Entrant,
  type Fighter,
  type Game,
  type GameEvent,
  type Part,
  type Refusal,
  refuse,
  type Side,
  type Spoils,
  type Step,
  type Target,
  ticksIn,
  type Weapon,
} from "./state";
import { strengthOf } from "./strength";
import { effectsAboard, effectsOf, effectsWith } from "./trades";
import { canTend, nextPush, pushesNow } from "./works";

export { isArmed } from "./strength";

/** Where a ship is and which way it points. */
export type Pose = Pick<Fighter, "at" | "facing">;

/** The real ship behind a fighter. */
export function shipOf(game: Game, fighter: Fighter): Ship {
  return fighter.boat === null ? game.ship : boatById(game, fighter.boat).ship;
}

/** A ship in a fight, and everything in force aboard it. */
export interface Party {
  ship: Ship;
  effects: Effects;
}

export function partyOf(game: Game, fighter: Fighter): Party {
  const ship = shipOf(game, fighter);
  const visit = game.seas[hours]?.facts;
  if (fighter.boat === null) {
    const effects = effectsOf(game);
    return {
      ship,
      effects:
        Number(visit?.soreUntil) > game.tick
          ? { ...effects, aim: effects.aim * monsters.crew }
          : effects,
    };
  }
  const base = effectsAboard(ship);
  base.aim *= luck(game, fighter.boat);
  if (fighter.side === "you") rested(game, base);
  const effects =
    visit?.enemy === fighter.boat && Number(visit.weakerUntil) > game.tick
      ? { ...base, hurt: base.hurt / monsters.weak }
      : base;
  if (fighter.side === "them")
    for (const sea of SEA_CLAIMS) sea.opposition?.(game, boatById(game, fighter.boat), effects);
  const { built } = classOf(game, fighter.boat);
  if (!built) return { ship, effects };
  return { ship, effects: { ...effects, fells: 0, hurt: effects.hurt * built.hurt } };
}

const classOf = (game: Game, boat: number): BoatClass => BOATS[boatById(game, boat).kind];

/** Whether it sails itself, with nobody aboard to be hit, thrown back or taken. */
export const isBuilt = (game: Game, { boat }: Pick<Fighter, "boat">): boolean =>
  boat !== null && classOf(game, boat).built !== undefined;

/** The same ship, with who sails it. */
export function entrantOf(game: Game, fighter: Fighter): Entrant {
  const ship = shipOf(game, fighter);
  if (fighter.boat === null) return { ship, boat: null, ...(painted(game) && { painted: true }) };
  const { name, kind } = boatById(game, fighter.boat);
  return { ship, boat: { name, kind } };
}

const copyOf = ({ ship, ...rest }: Entrant): Entrant => ({
  ship: { ...ship, hold: { ...ship.hold }, gear: [...ship.gear] },
  ...rest,
});

/** The fight going on. Asking for one when there is none is a mistake in the code. */
export function battleOf(game: Game): Battle {
  if (!game.battle) throw new Error("there is no battle");
  return game.battle;
}

export function fighterAt(battle: Battle, who: number): Fighter {
  const fighter = battle.fighters[who];
  if (!fighter) throw new Error(`no fighter ${who}`);
  return fighter;
}

/** Places in the list of the ships still fighting on this side. */
export function stillIn(battle: Battle, side: Side): number[] {
  return battle.fighters.flatMap((f, i) => (f.side === side && f.out === null ? [i] : []));
}

export const enemyOf = (side: Side): Side => (side === "you" ? "them" : "you");

/** Fled or sunk: not on the map any more. A beaten ship still is. */
const isGone = ({ out }: Fighter) => out === "fled" || out === "sunk";

// Starting

/**
 * Turn a meeting, or a refusal to have one, into a fight on the sea around the two ships, with
 * whoever is near enough to join in on either side. `below` is a fight about the machine, and beside it.
 */
export function startBattle(
  game: Game,
  boat: number,
  first: Side,
  below = false,
  { alone, guard }: { alone?: boolean; guard?: number } = {},
): GameEvent[] {
  const { ship } = game;
  const foe = boatById(game, boat);
  if (first === "them") {
    if (SEA_CLAIMS.some((sea) => sea.sheltered?.(game))) return [];
    const rescue = frunkle(game, foe);
    if (rescue) return rescue;
  }
  if (air(game)) landFlight(game);
  const theirs = foe.ship;
  const { you: mine, them: pack } = alone ? { you: [], them: [] } : sidesFor(game, foe);
  if (guard !== undefined) pack.unshift(boatById(game, guard));
  const { places, ...field } = below
    ? fieldBelow(game, 1 + mine.length)
    : fieldAround(game, ship, theirs);
  const [here, there] = places;
  const packAt = placesBeside(field.land, [there, here], places, pack.length);
  const mineAt = placesBeside(field.land, places, [...places, ...packAt], mine.length, COMPANY.van);
  for (const s of [ship, theirs, ...[...mine, ...pack].map((b) => b.ship)])
    Object.assign(s, { anchored: false, sail: 0, speed: 0, turn: 0 });
  game.meeting = null;
  game.work = null;
  const fighter = (side: Side, id: number | null, s: Ship, at: Hex): Fighter => ({
    side,
    boat: id,
    at,
    facing: facingOf(s.heading),
    moves: 0,
    most: 0,
    acted: false,
    target: "ship",
    // Whoever goes second saw it coming, which takes the edge off going first.
    braced: side !== first,
    began: s.hands,
    out: null,
  });
  const joining = (side: Side, boats: Boat[], at: Hex[]) =>
    boats.map((b, i) => fighter(side, b.id, b.ship, at[i] as Hex));
  const battle: Battle = {
    ...field,
    fighters: [
      fighter("you", null, ship, here),
      fighter("them", boat, theirs, there),
      ...joining("them", pack, packAt),
      ...joining("you", mine, mineAt),
    ],
    turn: 0,
    round: 1,
    stage: "fight",
    log: [],
  };
  game.battle = battle;
  for (const f of battle.fighters) f.moves = f.most = movesFor(game, f);
  const start = {
    ...battle,
    fighters: battle.fighters.map((f) => ({ ...f })),
    ...(battle.works && { works: { ...battle.works } }),
  };
  const ships = battle.fighters.map((f) => copyOf(entrantOf(game, f)));
  const events: GameEvent[] = [{ type: "battle-joined", boat, first, start, ships }];
  tell(battle, events, { what: "round", round: 1 });
  if (first === "them" && playSide(game, "them", events)) return events;
  takeTurn(game, 0);
  return events;
}

// Movement

/**
 * What there is to go by, next to a good wind for a ship under sail. An engine is as good as that
 * whatever the wind does. The player's can be out of anything to run on, and is rowed, as at sea:
 * nobody asks it of anybody else.
 */
function drivenBy(game: Game, { boat }: Fighter, ship: Ship): number {
  if (isSailing(ship)) return battleOf(game).wind.strength;
  return boat === null && supplyOf(ship) === "out" ? DRIVING.rowed / paceOf(ship) : MOVE.steady;
}

/** The movement this ship gets in a turn, in the state it is in. */
export function movesFor(game: Game, fighter: Fighter, mendRig = 0): number {
  const { ship, effects } = partyOf(game, fighter);
  const driven = drivenBy(game, fighter, ship);
  const hull =
    ship.hull < HULL.holed && !(fighter.side === "you" && seeingBlue(game)) ? HULL.drag : 1;
  const own = fighter.boat === null ? 1 : (classOf(game, fighter.boat).built?.moves ?? 1);
  const share =
    rigShare({ rig: ship.rig + mendRig }) * handsShare(ship, effects) * driven * hull * own;
  return Math.max(1, Math.floor(HULLS[ship.kind].moves * share));
}

/**
 * What it costs a ship to go one hex ahead on this facing. Null is straight into the wind, which only
 * matters to one under sail.
 */
export function aheadCost(
  { wind }: Pick<Battle, "wind">,
  facing: Facing,
  ship: Pick<Ship, "drive">,
): number | null {
  return isSailing(ship) ? MOVE.ahead[between(facing, turned(wind.to, 3))] : MOVE.engine;
}

/** Land and other ships. A beaten ship is still in the way; one that has fled or sunk isn't. */
function takenBy(battle: Battle, who: number): (at: Hex) => boolean {
  const ships = battle.fighters.filter((f, i) => i !== who && !isGone(f));
  const taken = new Set([...battle.land, ...ships.map((f) => f.at)].map(hexKey));
  return (at) => taken.has(hexKey(at));
}

export interface Place extends Pose {
  cost: number;
  /** The last step on the way here, and where it was taken from. */
  by: Step | null;
  from: Place | null;
}

const STEP_ORDER: readonly Step[] = ["ahead", "port", "starboard"];

/** One step of a ship from a place, or null if it can't be taken with this much movement in hand. */
function stepFrom(
  battle: Battle,
  ship: Pick<Ship, "drive">,
  taken: (at: Hex) => boolean,
  from: Place,
  by: Step,
  { moves, most }: Pick<Fighter, "moves" | "most">,
): Place | null {
  if (by !== "ahead") {
    const cost = from.cost + MOVE.turn;
    const facing = turned(from.facing, by === "port" ? -1 : 1);
    return cost <= moves ? { at: from.at, facing, cost, by, from } : null;
  }
  const at = ahead(from.at, from.facing);
  if (!onMap(at) || taken(at)) return null;
  const sailed = aheadCost(battle, from.facing, ship);
  if (sailed !== null && from.cost + sailed <= moves)
    return { at, facing: from.facing, cost: from.cost + sailed, by, from };
  // A ship that hasn't moved can always be rowed one hex, so nobody is ever stuck.
  const fresh = from.cost === 0 && moves === most;
  return fresh ? { at, facing: from.facing, cost: moves, by, from } : null;
}

/** Everywhere a fighter could get to with this much movement, cheapest first. */
export function placesFor(
  game: Game,
  who: number,
  budget: Pick<Fighter, "moves" | "most">,
): Place[] {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const { at, facing } = fighter;
  const ship = shipOf(game, fighter);
  const taken = takenBy(battle, who);
  const start: Place = { at, facing, cost: 0, by: null, from: null };
  const wide = 2 * FIELD.radius + 1;
  const done = new Set<number>();
  const byCost: Place[][] = Array.from({ length: budget.moves + 1 }, () => []);
  byCost[0]?.push(start);
  const out: Place[] = [];
  for (const places of byCost)
    for (const place of places) {
      const key =
        ((place.at.q + FIELD.radius) * wide + place.at.r + FIELD.radius) * 6 + place.facing;
      if (done.has(key)) continue;
      done.add(key);
      out.push(place);
      for (const by of STEP_ORDER) {
        const to = stepFrom(battle, ship, taken, place, by, budget);
        if (to) byCost[to.cost]?.push(to);
      }
    }
  return out;
}

/** The steps that lead to a place. */
export function pathTo(place: Place): Step[] {
  const path: Step[] = [];
  for (let p: Place | null = place; p?.by; p = p.from) path.unshift(p.by);
  return path;
}

/** Somewhere a fighter can get to this turn, and the cheapest way there. */
export interface Reach {
  at: Hex;
  facing: Facing;
  cost: number;
  path: Step[];
}

/** Everywhere this fighter can still get to, including where it is, once for each facing. */
export function reachOf(game: Game, who: number): Reach[] {
  const battle = battleOf(game);
  return placesFor(game, who, fighterAt(battle, who)).map((place) => ({
    at: place.at,
    facing: place.facing,
    cost: place.cost,
    path: pathTo(place),
  }));
}

/** Whether a ship in this pose would sail off the map by going ahead. */
export const facesOut = ({ at, facing }: Pose): boolean => atEdge(at) && !onMap(ahead(at, facing));

/** Whether a ship here would be on the end of an enemy's grapnels, and so unable to leave. */
export function isHooked(game: Game, side: Side, at: Hex): boolean {
  const battle = battleOf(game);
  return stillIn(battle, enemyOf(side)).some((i) => {
    const enemy = fighterAt(battle, i);
    return hexDistance(enemy.at, at) === 1 && hasGrapnels(shipOf(game, enemy));
  });
}

/** Whether the ship is at the edge of the map, free, with the movement and the action to leave. */
export function canFlee(game: Game, who: number): boolean {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  if (fighter.side === "you" && seeingBlue(game)) return false;
  if (fighter.out !== null || fighter.acted || !facesOut(fighter)) return false;
  if (isHooked(game, fighter.side, fighter.at)) return false;
  const { moves, most } = fighter;
  const hex = aheadCost(battle, fighter.facing, shipOf(game, fighter));
  return moves > 0 && (moves === most || moves >= (hex ?? most));
}

// Odds

export interface ShotOdds {
  /** Muskets or guns that bear. */
  shots: number;
  /** Chance that each one hits. */
  chance: number;
  /** Hull, rig or hands the target loses on average, whichever is aimed at. */
  expect: number;
}

/** Whether land is in the way. Where the line runs between two hexes, one of them open is enough. */
function isScreened(battle: Battle, a: Hex, b: Hex): boolean {
  if (battle.land.length === 0) return false;
  return linesBetween(a, b).every((line) =>
    line.some((h) => battle.land.some((land) => sameHex(land, h))),
  );
}

type Crew = Pick<Ship, "hands" | "gear">;

/** How many of a weapon a ship can fire at a hex, going by which way it points. */
function shotsAt(crew: Crew, by: Weapon, from: Pose, at: Hex): number {
  if (by === "chaser") return isAhead(from.at, from.facing, at) ? gunsServed(crew, by) : 0;
  const abeam = isAbeam(from.at, from.facing, at);
  if (by === "guns") return abeam ? gunsServed(crew, by) : 0;
  if (!hasMuskets(crew)) return 0;
  return abeam ? crew.hands : Math.max(1, Math.floor(crew.hands * MUSKETS.ends));
}

/** Shots that bear on a hex from a pose, and the chance of each. Null if none do. */
export function bearing(
  battle: Battle,
  crew: Crew,
  by: Weapon,
  from: Pose,
  at: Hex,
  braced: boolean,
): Pick<ShotOdds, "shots" | "chance"> | null {
  const d = hexDistance(from.at, at);
  if (d < 1 || d > WEAPONS[by].range) return null;
  const shots = shotsAt(crew, by, from, at);
  if (shots === 0 || isScreened(battle, from.at, at)) return null;
  // How squarely the smoke blows at them: 1 is right in their faces, -1 is right in ours.
  const line = hexPoint({ q: at.q - from.at.q, r: at.r - from.at.r });
  const wind = hexPoint(ahead({ q: 0, r: 0 }, battle.wind.to));
  const smoke = (line.x * wind.x + line.y * wind.y) / Math.sqrt(line.x ** 2 + line.y ** 2);
  const chance = (WEAPONS[by].chance[d - 1] as number) + MUSKETS.smoke * smoke;
  return { shots, chance: chance * (braced ? BRACE.shelter : 1) };
}

/** The average of what `n` tries at `chance` take away, `each` a time, when only `most` is there. */
function averageLost(n: number, chance: number, each: number, most: number): number {
  return averageOverHits(n, chance, (hits) => Math.min(most, hits * each));
}

function averageOverHits(n: number, chance: number, given: (hits: number) => number): number {
  if (chance === 1) return given(n);
  let ways = (1 - chance) ** n;
  let sum = ways * given(0);
  for (let k = 1; k <= n; k++) {
    ways *= ((n - k + 1) / k) * (chance / (1 - chance));
    sum += ways * given(k);
  }
  return sum;
}

/** Points one hit takes off a part of this ship. */
export const perHit = ({ ship, effects }: Party, by: Weapon, part: Part): number =>
  (WEAPONS[by][part] / HULLS[ship.kind].tough) * (part === "hull" ? effects.hurt : effects.rigHurt);

const canAim = (by: Weapon, aim: Aim) => (WEAPONS[by].aims as readonly Aim[]).includes(aim);

/** What firing would do, from where `who` is or from `from`. Null if nothing bears. */
export function shotOdds(
  game: Game,
  who: number,
  at: number,
  aim: Aim,
  from?: Pose,
  by: Weapon = "muskets",
): ShotOdds | null {
  const battle = battleOf(game);
  const [shooter, target] = [fighterAt(battle, who), fighterAt(battle, at)];
  const parties = [partyOf(game, shooter), partyOf(game, target)] as const;
  return oddsBetween(battle, ...parties, target, aim, from ?? shooter, by);
}

/** The same, for when it is known who is aboard. */
export function oddsBetween(
  battle: Battle,
  ours: Party,
  theirs: Party,
  { at, braced }: Pick<Fighter, "at" | "braced">,
  aim: Aim,
  from: Pose,
  by: Weapon,
): ShotOdds | null {
  if (!canAim(by, aim) || (aim === "crew" && theirs.effects.fells === 0)) return null;
  const shot = bearing(battle, ours.ship, by, from, at, braced);
  if (!shot) return null;
  const { shots } = shot;
  const { ship, effects } = theirs;
  const chance = Math.min(1, shot.chance * ours.effects.aim * effects.dodge);
  const expect =
    aim === "crew"
      ? averageLost(shots, chance * MUSKETS.fells * effects.fells, 1, ship.hands)
      : averageLost(shots, chance, perHit(theirs, by, aim), ship[aim]);
  return { shots, chance, expect };
}

export interface Shot extends ShotOdds {
  by: Weapon;
  aim: Aim;
}

/** Decide the whole volley before anyone is hit. A warden has no crew for muskets to hit. */
export function volleyBetween(
  battle: Battle,
  ours: Party,
  theirs: Party,
  enemy: Fighter,
  target: Exclude<Target, "hold">,
  from: Pose,
): Shot[] {
  const shots: Shot[] = [];
  for (const by of ["muskets", "guns", "chaser"] as const) {
    if (!ours.ship.gear.includes(by)) continue;
    const aim = target === "rig" ? "rig" : by === "muskets" ? "crew" : "hull";
    const odds = oddsBetween(battle, ours, theirs, enemy, aim, from, by);
    if (odds) shots.push({ by, aim, ...odds });
  }
  return shots;
}

export function volleyFor(
  game: Game,
  who: number,
  at: number,
  target: Exclude<Target, "hold">,
  from?: Pose,
): Shot[] {
  const battle = battleOf(game);
  const us = fighterAt(battle, who);
  const them = fighterAt(battle, at);
  if (us.boat === null && battle.round === 1 && SEA_CLAIMS.some((s) => s.lateShot?.(game)))
    return [];
  return volleyBetween(battle, partyOf(game, us), partyOf(game, them), them, target, from ?? us);
}

/** The guns and the muskets may damage the same rig or hit the same crew.
 * Condition on the gun hits first so the preview never spends the same point twice.
 * The chaser and the side guns have disjoint arcs. */
export function volleyDamage(game: Game, at: number, shots: readonly Shot[]) {
  const enemy = partyOf(game, fighterAt(battleOf(game), at));
  const gun = shots.find((s) => s.by !== "muskets");
  const muskets = shots.find((s) => s.by === "muskets");
  const hull = gun?.aim === "hull" ? gun.expect : 0;
  const rig = shots[0]?.aim === "rig";
  const most = rig ? enemy.ship.rig : enemy.ship.hands;
  const chance = (s: Shot) => s.chance * (rig ? 1 : WEAPONS[s.by].fells * enemy.effects.fells);
  const each = (s: Shot) => (rig ? perHit(enemy, s.by, "rig") : 1);
  const combined = () => {
    if (!gun) return muskets?.expect ?? 0;
    const p = chance(gun);
    if (!muskets) return rig ? gun.expect : averageLost(gun.shots, p, 1, most);
    const given = (hits: number) => {
      const lost = Math.min(most, hits * each(gun));
      return lost + averageLost(muskets.shots, chance(muskets), each(muskets), most - lost);
    };
    return averageOverHits(gun.shots, p, given);
  };
  return { hull, rig: rig ? combined() : 0, hands: rig ? 0 : combined() };
}

/** Stay with the chosen enemy. Otherwise prefer a shot while ending the turn can fire. */
export function aimedAt(game: Game, who: number): number {
  const battle = battleOf(game);
  const us = fighterAt(battle, who);
  const foes = stillIn(battle, enemyOf(us.side));
  if (us.enemy !== undefined && foes.includes(us.enemy)) return us.enemy;
  const far = (i: number) => hexDistance(us.at, fighterAt(battle, i).at);
  foes.sort((a, b) => far(a) - far(b));
  const { target } = us;
  if (!us.acted && target !== "hold") {
    const shot = foes.find((i) => volleyFor(game, who, i, target).length > 0);
    if (shot !== undefined) return shot;
  }
  return (
    foes.find(
      (i) => boardOdds(game, who, i) !== null || volleyFor(game, who, i, "rig").length > 0,
    ) ??
    foes[0] ??
    -1
  );
}

const hasMuskets = ({ gear }: Pick<Ship, "gear">) => gear.includes("muskets");
const hasGrapnels = ({ gear }: Pick<Ship, "gear">) => gear.includes("grapnels");

const boardingForce = (ship: Crew) => ship.hands * (hasMuskets(ship) ? 1 : BOARD.unarmed);

/** Chance that one crew takes another ship, once they are near enough. */
export function railOdds(
  boarders: Crew,
  defenders: Crew,
  braced: boolean,
  { rail: nets }: Pick<Effects, "rail">,
): number {
  const ours = boardingForce(boarders) ** BOARD.curve;
  const rail = BOARD.climb * (braced ? BRACE.rail : 1) * nets;
  const theirs = (boardingForce(defenders) * rail) ** BOARD.curve;
  return ours / (ours + theirs);
}

/** Whether a ship could be boarded from here: from alongside, or with grapnels, over open water. */
export function canBoard(battle: Battle, ship: Pick<Ship, "gear">, from: Hex, at: Hex): boolean {
  const d = hexDistance(from, at);
  if (d === 1) return true;
  return d <= GRAPNELS.reach && d > 0 && hasGrapnels(ship) && !isScreened(battle, from, at);
}

/** Chance of taking the other ship by boarding, or null if it is too far off. */
export function boardOdds(game: Game, who: number, at: number): number | null {
  const battle = battleOf(game);
  const [boarder, target] = [fighterAt(battle, who), fighterAt(battle, at)];
  const ours = shipOf(game, boarder);
  if (isBuilt(game, target) || !canBoard(battle, ours, boarder.at, target.at)) return null;
  const { ship, effects } = partyOf(game, target);
  const f = game.seas[TENA]?.facts;
  const captain = boarder.boat === null ? undefined : boatById(game, boarder.boat).captain;
  const riders = boarder.side === "you" && f?.ending === "mandate" ? T.board : 1;
  const warriors = captain !== undefined && captain === f?.sarnai ? T.warriors : 1;
  const distress =
    captain !== undefined && captain === game.seas[MUCH]?.facts.distress ? nobles.fighters : 1;
  const weapons =
    boarder.boat === null ? SEA_CLAIMS.reduce((by, s) => by * (s.boarding?.(game) ?? 1), 1) : 1;
  const paint = boarder.side === "you" && seeingBlue(game) ? blue.board : 1;
  return railOdds(
    { ...ours, hands: ours.hands * riders * warriors * paint * weapons * distress },
    ship,
    target.braced,
    effects,
  );
}

// Acting

/** What one action could mend of a part of a ship. Nothing if it is as good as it will get. */
export const mendable = (game: Game, who: number, part: Part): number =>
  mendedBy(partyOf(game, fighterAt(battleOf(game), who)), part);

/** The same, for when it is known who is aboard. */
export function mendedBy({ ship, effects }: Party, part: Part): number {
  const by = (ship.hands * MEND.perHand[part] * effects.repair) / HULLS[ship.kind].tough;
  return Math.max(0, Math.min(by, MEND.upTo - ship[part]));
}

function tell(battle: Battle, events: GameEvent[], note: BattleNote): void {
  events.push({ type: "battle", note });
  battle.log = [...battle.log, note].slice(-LOG);
}

/** A share of a crew as whole people. Chance settles the odd one. */
function shareOf(rng: Rng, hands: number, share: number): number {
  const lost = hands * share;
  return Math.floor(lost) + (next(rng) < lost % 1 ? 1 : 0);
}

/** Do one thing with a fighter whose turn it is. Returns why not, if it can't be done. */
function carryOut(
  game: Game,
  who: number,
  act: Exclude<BattleAct, { do: "end" | "leave-to-them" }>,
  events: GameEvent[],
): Refusal | null {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  if (act.do === "sail") return sailAlong(game, who, act.path, events);
  if (act.do === "aim") {
    if ("at" in act) {
      if (!isEnemy(battle, who, act.at)) return "not-now";
      fighter.enemy = act.at;
    } else fighter.target = act.target;
    return null;
  }
  if (act.do === "stop") {
    if (!canStopPursuit(game)) return "not-now";
    for (const i of stillIn(battle, "them")) {
      const other = fighterAt(battle, i);
      other.out = "fled";
      other.moves = 0;
      tell(battle, events, { what: "fled", who: i });
    }
    return null;
  }
  if (fighter.acted) return "not-now";
  const why = takeAction(game, who, act, events);
  if (why === null) fighter.acted = true;
  return why;
}

function sailAlong(
  game: Game,
  who: number,
  path: readonly Step[],
  events: GameEvent[],
): Refusal | null {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const ship = shipOf(game, fighter);
  const taken = takenBy(battle, who);
  const start: Place = { at: fighter.at, facing: fighter.facing, cost: 0, by: null, from: null };
  const places = [start];
  for (const by of path) {
    const to = stepFrom(battle, ship, taken, places.at(-1) as Place, by, fighter);
    if (!to) return "too-far";
    places.push(to);
  }
  for (const { at, facing, by, from } of places.slice(1))
    if (by === "ahead")
      tell(battle, events, { what: "moved", who, from: (from as Place).at, to: at, facing });
    else tell(battle, events, { what: "turned", who, facing });
  const { at, facing, cost } = places.at(-1) as Place;
  Object.assign(fighter, { at, facing, moves: fighter.moves - cost });
  if (who === 0 && path.at(-1) === "ahead" && lance.fitted(game)) {
    const bow = ahead(at, facing);
    const enemy = stillIn(battle, "them").find((i) => sameHex(fighterAt(battle, i).at, bow));
    if (enemy !== undefined) {
      const hit = shipOf(game, fighterAt(battle, enemy));
      hit.hull = Math.max(0, hit.hull - nobles.ram);
      events.push({ type: "claim-log", text: court.ram });
      if (!hit.hull) goDown(battle, enemy, events);
    }
  }
  return null;
}

function takeAction(
  game: Game,
  who: number,
  act: Exclude<BattleAct, { do: "end" | "sail" | "aim" | "leave-to-them" | "stop" }>,
  events: GameEvent[],
): Refusal | null {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const ship = shipOf(game, fighter);
  switch (act.do) {
    case "brace":
      fighter.braced = true;
      tell(battle, events, { what: "braced", who });
      return null;
    case "mend": {
      const by = mendable(game, who, act.part);
      if (by === 0) return "not-now";
      ship[act.part] += by;
      tell(battle, events, { what: "mended", who, part: act.part, by });
      return null;
    }
    case "tend": {
      const { works } = battle;
      if (!works || fighter.side !== "you") return "not-now";
      if (!canTend(works, fighter)) return "too-far";
      works.done++;
      tell(battle, events, { what: "tended", who, done: works.done, needs: works.needs });
      return null;
    }
    case "flee":
      if (!canFlee(game, who)) return "not-now";
      fighter.out = "fled";
      fighter.moves = 0;
      tell(battle, events, { what: "fled", who });
      return null;
    case "fire": {
      const { at, aim } = act;
      if (!isEnemy(battle, who, at)) return "not-now";
      const target = aim === "rig" ? "rig" : "ship";
      const shots = volleyFor(game, who, at, target);
      const by = act.by ?? (aim === "crew" || aim === "hull" ? "muskets" : undefined);
      if (by) {
        if (!ship.gear.includes(by)) return "unarmed";
        if (
          aim !== "ship" &&
          (!canAim(by, aim) || (aim === "crew" && isBuilt(game, fighterAt(battle, at))))
        )
          return "not-now";
        if (by !== "muskets" && gunsServed(ship, by) === 0) return "no-hands";
        if (!shots.some((s) => s.by === by)) return "too-far";
      }
      if (!shots.length) return "too-far";
      fighter.target = target;
      fire(game, who, at, shots, events);
      return null;
    }
    case "board":
      if (!isEnemy(battle, who, act.at) || isBuilt(game, fighterAt(battle, act.at)))
        return "not-now";
      return board(game, who, act.at, events);
  }
}

const isEnemy = (battle: Battle, who: number, at: number) =>
  stillIn(battle, enemyOf(fighterAt(battle, who).side)).includes(at);

function fire(game: Game, who: number, at: number, shots: Shot[], events: GameEvent[]): void {
  const battle = battleOf(game);
  const party = partyOf(game, fighterAt(battle, at));
  if (who === 0) firedInMourning(game);
  for (const shot of shots) {
    const was = party.ship.hands;
    fireWeapon(game, who, at, party, shot, events);
    countHands(game, at, was, events);
  }
  if (game.inner.ram && party.ship === game.ship && party.ship.hull < HULL.holed) return;
  if (party.ship.hull === 0) goDown(battle, at, events);
  else strikeIfThin(game, at, events);
}

function fireWeapon(
  game: Game,
  who: number,
  at: number,
  party: Party,
  { by, aim, shots, chance }: Shot,
  events: GameEvent[],
): void {
  const battle = battleOf(game);
  const target = party.ship;
  // A hit on the hull can find somebody behind it.
  const fells = aim === "rig" ? 0 : WEAPONS[by].fells * party.effects.fells;
  let hits = 0;
  let struck = 0;
  for (let i = 0; i < shots; i++) {
    if (next(game.rng) >= chance) continue;
    if (target === game.ship && SEA_CLAIMS.some((sea) => sea.absorbHit?.(game))) continue;
    hits++;
    if (fells > 0 && next(game.rng) < fells) struck++;
  }
  if (hits < shots) luckyShot(game, at, events);
  const felled = Math.min(target.hands, struck);
  target.hands -= felled;
  const note = { what: "fired", who, at, ...(by === "muskets" ? {} : { by }), aim } as const;
  if (aim === "crew") tell(battle, events, { ...note, shots, hits, lost: felled });
  else {
    const lost = Math.min(target[aim], hits * perHit(party, by, aim));
    target[aim] -= lost;
    tell(battle, events, { ...note, shots, hits, lost, ...(felled > 0 ? { felled } : {}) });
  }
}

/** The first opponent is the ship the rest follow, just as when they decide to run. */
export function canStopPursuit(game: Game): boolean {
  const { battle } = game;
  if (battle?.stage !== "fight" || battle.works) return false;
  const leader = fighterAt(battle, 1);
  return (
    (leader.out === "sunk" || leader.out === "struck") &&
    leader.boat !== null &&
    boatById(game, leader.boat).kind === "pirate" &&
    stillIn(battle, "them").length > 0
  );
}

/** Everybody ends the turn this way, including a captain left to it. */
function finishTurn(game: Game, who: number, events: GameEvent[]): boolean {
  const fighter = fighterAt(battleOf(game), who);
  if (fighter.out !== null || fighter.acted || fighter.target === "hold") return false;
  const at = aimedAt(game, who);
  if (at < 0) return false;
  const shots = volleyFor(game, who, at, fighter.target);
  if (!shots.length) return false;
  fighter.acted = true;
  fire(game, who, at, shots, events);
  return isOver(game, events);
}

/** If these are the player's hands, and there are fewer than there were, see who is missing. */
function countHands(game: Game, who: number, was: number, events: GameEvent[]): void {
  const fighter = fighterAt(battleOf(game), who);
  if (fighter.boat === null && game.ship.hands < was) events.push(...mourn(game, was));
  if (fighter.boat !== null) {
    const boat = boatById(game, fighter.boat);
    if (boat.captain !== undefined) events.push(...getUp(game, boat.ship, was));
  }
}

function board(game: Game, who: number, at: number, events: GameEvent[]): Refusal | null {
  const odds = boardOdds(game, who, at);
  if (odds === null) return "too-far";
  const battle = battleOf(game);
  const [ours, theirs] = [who, at].map((i) => partyOf(game, fighterAt(battle, i))) as [
    Party,
    Party,
  ];
  const had = [ours.ship.hands, theirs.ship.hands] as const;
  const won = next(game.rng) < odds + bite(game, theirs.ship, events);
  const [winner, loser] = won ? [ours, theirs] : [theirs, ours];
  const share = ({ ship, effects }: Party, of: number) =>
    shareOf(game.rng, ship.hands, of * effects.fells);
  // Somebody has to be left standing to have won.
  const fewer = Math.min(winner.ship.hands - 1, share(winner, BOARD.winner));
  const gone = share(loser, BOARD.loser);
  winner.ship.hands -= fewer;
  loser.ship.hands -= gone;
  const [lost, felled] = won ? [fewer, gone] : [gone, fewer];
  tell(battle, events, { what: "boarded", who, at, won, lost, felled });
  countHands(game, who, had[0], events);
  countHands(game, at, had[1], events);
  if (won) strikeColours(battle, at, events);
  else for (const i of [who, at]) strikeIfThin(game, i, events);
  return null;
}

/** A crew cut down this far gives up, unless it is the player's own, which goes on to the last hand. */
function strikeIfThin(game: Game, who: number, events: GameEvent[]): void {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const enough =
    fighter.boat === null || (fighter.side === "you" && seeingBlue(game))
      ? 0
      : fighter.began * STRIKE.hands;
  if (shipOf(game, fighter).hands <= enough) strikeColours(battle, who, events);
}

function strikeColours(battle: Battle, who: number, events: GameEvent[]): void {
  const fighter = fighterAt(battle, who);
  fighter.out = "struck";
  // The player doesn't strike; the player loses, and is told so.
  if (fighter.boat !== null) tell(battle, events, { what: "struck", who });
}

function goDown(battle: Battle, who: number, events: GameEvent[]): void {
  fighterAt(battle, who).out = "sunk";
  tell(battle, events, { what: "sank", who });
}

// Turns

function takeTurn(game: Game, who: number): void {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const most = movesFor(game, fighter);
  battle.turn = who;
  Object.assign(fighter, { most, moves: most, acted: false, braced: false });
}

/**
 * Carry out one act of the player's, for whichever of theirs has the turn. Ending it passes the turn
 * to the next, and after the last, plays the other side's whole turn.
 */
export function fight(game: Game, act: BattleAct): GameEvent[] {
  const { battle } = game;
  if (battle?.stage !== "fight") return refuse("not-now");
  const events: GameEvent[] = [];
  if (act.do === "leave-to-them") {
    const fighter = fighterAt(battle, battle.turn);
    // Nobody but the player sails the player's own.
    if (fighter.boat === null) return refuse("not-now");
    if (act.always) fighter.alone = true;
    if (playOut(game, battle.turn, events)) return events;
  } else if (act.do === "end") {
    if (finishTurn(game, battle.turn, events)) return events;
  } else {
    const why = carryOut(game, battle.turn, act, events);
    if (why) return refuse(why);
    if (isOver(game, events) || fighterAt(battle, battle.turn).out === null) return events;
  }
  for (const after of stillIn(battle, "you").filter((i) => i > battle.turn)) {
    takeTurn(game, after);
    if (!fighterAt(battle, after).alone) return events;
    if (playOut(game, after, events)) return events;
  }
  if (playSide(game, "them", events)) return events;
  if (battle.drift && battle.round % battle.drift.every === 0) drift(battle, events);
  if (nextPush(battle) === 0) push(battle, events);
  battle.round++;
  tell(battle, events, { what: "round", round: battle.round });
  // The player's own ship goes first, and without it there is no fight.
  takeTurn(game, 0);
  return events;
}

/** The computer's turn, for every ship on a side. Returns whether that ended the fight. */
function playSide(game: Game, side: Side, events: GameEvent[]): boolean {
  const battle = battleOf(game);
  for (const who of stillIn(battle, side)) {
    if (drifting(game, fighterAt(battle, who).boat)) continue;
    takeTurn(game, who);
    if (playOut(game, who, events)) return true;
  }
  return false;
}

/** What is left of one ship's turn, as the computer would have it. Returns whether that ended the fight. */
function playOut(game: Game, who: number, events: GameEvent[]): boolean {
  const battle = battleOf(game);
  for (let i = 0; i < FOE.acts && fighterAt(battle, who).out === null; i++) {
    const act = chooseAct(game, who);
    if (act.do === "end" || act.do === "leave-to-them") break;
    const why = carryOut(game, who, act, events);
    if (why) throw new Error(`fighter ${who} tried to ${act.do}: ${why}`);
    if (isOver(game, events)) return true;
  }
  return finishTurn(game, who, events);
}

/** The current moves everything one hex, except what has land, another ship or the edge in the way. */
function drift(battle: Battle, events: GameEvent[]): void {
  const { to } = battle.drift as NonNullable<Battle["drift"]>;
  const way = hexPoint(ahead({ q: 0, r: 0 }, to));
  const along = (i: number) => {
    const { x, y } = hexPoint(fighterAt(battle, i).at);
    return x * way.x + y * way.y;
  };
  // Those farthest along go first, so they are out of the way of the ones behind.
  const order = battle.fighters
    .flatMap((f, i) => (isGone(f) ? [] : [i]))
    .sort((a, b) => along(b) - along(a) || a - b);
  for (const who of order) {
    const fighter = fighterAt(battle, who);
    const from = fighter.at;
    const at = ahead(from, to);
    if (!onMap(at) || takenBy(battle, who)(at)) continue;
    fighter.at = at;
    tell(battle, events, { what: "drifted", who, from, to: at });
  }
}

/** The machine moves everybody away from itself. */
function push(battle: Battle, events: GameEvent[]): void {
  for (const { who, from, to } of pushesNow(battle)) {
    fighterAt(battle, who).at = to;
    tell(battle, events, { what: "pushed", who, from, to });
  }
}

// Afterwards

/**
 * See whether either side is finished, and if so, what comes of it. The player's own side is finished
 * when their ship is: the captains won't go on without it, whether it is lost or has left.
 */
function isOver(game: Game, events: GameEvent[]): boolean {
  const battle = battleOf(game);
  const over = (how: Extract<GameEvent, { type: "battle-over" }>["how"], since: GameEvent[]) => {
    events.push({ type: "battle-over", how, ...(fought.length > 0 && { captains: fought }) });
    events.push(...since);
    return true;
  };
  const fought = battle.fighters.flatMap(
    ({ side, boat }) => (side === "you" && boat !== null && boatById(game, boat).captain) || [],
  );
  const { out } = fighterAt(battle, 0);
  // The line drives her off before an ordinary defeat can cost the ship.
  if (game.inner.ram && (game.ship.hull < HULL.holed || out === "struck" || out === "sunk")) {
    game.ship.hull = Math.max(BLOCKADE.afloat, Math.min(game.ship.hull, HULL.holed - 1));
    game.ship.hands = Math.max(1, game.ship.hands);
    lesson(game, false);
    return over("fled", partCompany(game, false));
  }
  if (out === "struck" || out === "sunk") {
    lesson(game, false);
    const since = standDown(game, false);
    forgetSunk(game);
    for (const boat of boatsIn(game)) calm(game, boat);
    loseShip(game, "battle");
    return over("lost", since);
  }
  if (out === "fled") {
    lesson(game, null);
    return over("fled", partCompany(game, false));
  }
  const { works } = battle;
  const isTended = works !== undefined && works.done >= works.needs;
  if (isTended || stillIn(battle, "them").length === 0) {
    const all = (how: Fighter["out"]) =>
      battle.fighters.filter((f) => f.side === "them" && f.out === how);
    const sunk = all("sunk");
    const struck = all("struck");
    // More for whoever was stronger, as they were when it began. Nothing for seeing them run.
    const beaten = [...sunk, ...struck].reduce((sum, f) => sum + strengthBegun(game, f), 0);
    const won = isTended || beaten > 0;
    if (won)
      for (const f of [...sunk, ...struck]) {
        if (f.boat !== null)
          for (const sea of SEA_CLAIMS) sea.victory?.(game, boatById(game, f.boat));
      }
    if (won) beatenAdmiral(game, [...sunk, ...struck]);
    lesson(game, won);
    const earned = won ? gain(game, LEVELS.earns.won + LEVELS.earns.wonBy * beaten) : [];
    for (const f of sunk) gatherWreckage(game, boatById(game, f.boat as number), LOST_WRECKAGE);
    if (isTended) return over("tended", [...partCompany(game, true), ...earned]);
    if (struck.length > 0) {
      for (const f of struck) loseFleet(game, boatById(game, f.boat as number));
      battle.stage = "spoils";
      return over("won", earned);
    }
    const how = sunk.length > 0 ? "they-sank" : "they-fled";
    return over(how, [...partCompany(game, true), ...earned]);
  }
  return false;
}

/**
 * What the fight has done to the crews of the player's side: they know more for having seen it out,
 * and less for the hands they lost, though never less than before for one they won. Null if the
 * player ran from it. Only once it is over, because the odds go by what a crew is. A captain's ship
 * and the boat it is seen as learn the same.
 */
function lesson(game: Game, won: boolean | null): void {
  for (const { side, boat: id, began, out } of battleOf(game).fighters) {
    if (side !== "you") continue;
    const boat = id === null ? null : boatById(game, id);
    const { hands } = boat?.ship ?? game.ship;
    const ship = boat ? captainById(game, boat.captain as number).ship : game.ship;
    const { xp } = ship;
    thinOut(ship, began, hands);
    if (won !== null && out !== "fled") {
      hasFought(ship, won);
      if (won) ship.xp = Math.max(xp, ship.xp);
    }
    if (boat) boat.ship.xp = ship.xp;
  }
}

/** How strong one of the other side was with the hands it began with, hull and rig sound. */
function strengthBegun(game: Game, { boat, began }: Fighter): number {
  const { ship } = boatById(game, boat as number);
  return strengthOf({ ...ship, hands: began, hull: HULL.max, rig: RIG.max });
}

/** The other side's boats that are still about. */
function boatsIn(game: Game): Boat[] {
  return battleOf(game).fighters.flatMap((f) =>
    f.side === "them" && f.boat !== null && f.out !== "sunk" ? [boatById(game, f.boat)] : [],
  );
}

/** Boats that went down stay on the books until the fight is over, and not after. */
function forgetSunk(game: Game): void {
  const { fighters } = battleOf(game);
  const sunk = new Set(fighters.flatMap((f) => (f.out === "sunk" ? [f.boat] : [])));
  if (sunk.size === 0) return;
  for (const boat of game.boats) if (sunk.has(boat.id)) loseFleet(game, boat);
  game.boats = game.boats.filter((b) => !sunk.has(b.id));
}

/** It has had enough of the player for a while. Whatever it lost, the fleet it is has lost. */
function calm(game: Game, boat: Boat): void {
  // Whoever is left, however few, somebody is found to steer.
  boat.ship.hands = Math.max(1, boat.ship.hands);
  countLosses(game, boat);
  boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  boat.mood = "sailing";
}

/**
 * Everybody goes their own way: the fight is over and there is real sea between the ships. Captains
 * stay with the player, unless something has become of them. `held` is whether the player saw it out.
 */
function partCompany(game: Game, held: boolean): GameEvent[] {
  const events = standDown(game, held);
  forgetSunk(game);
  for (const boat of boatsIn(game)) sendOff(game, boat);
  const mine = game.boats.filter((b) => isFighting(game, b) && b.captain !== undefined);
  castOff(game);
  regroup(game, mine);
  return events;
}

/**
 * A timed challenge can end without a winner or any spoils. So can a fight an old save had begun, and
 * then nobody is running, so the captains in it are `safe`.
 */
export function breakOff(game: Game, safe = false): GameEvent[] {
  // By the spoils, everybody has learnt what they will.
  if (battleOf(game).stage !== "spoils") lesson(game, null);
  return [{ type: "battle-over", how: "they-fled" }, ...partCompany(game, safe)];
}

const isFighting = (game: Game, { id }: Boat) => battleOf(game).fighters.some((f) => f.boat === id);

function sendOff(game: Game, boat: Boat): void {
  const { ship, world } = game;
  const way = Math.atan2(boat.ship.y - ship.y, boat.ship.x - ship.x);
  const { radius } = HULLS[boat.ship.kind];
  Object.assign(boat.ship, clearWaterNear(world, ship, radius, FIELD.part, way), { aground: null });
  calm(game, boat);
}

/** The player is afloat again, sails down, clear of any coast. */
function castOff(game: Game): void {
  const { ship, world } = game;
  Object.assign(ship, clearWaterNear(world, ship, HULLS[ship.kind].radius), { aground: null });
  game.battle = null;
}

/** The beaten boat the player is dealing with: the first, if there are several. */
function beaten(game: Game): { place: number; boat: Boat } {
  const { fighters } = battleOf(game);
  const place = fighters.findIndex((f) => f.side === "them" && f.out === "struck");
  return { place, boat: boatById(game, fighterAt(battleOf(game), place).boat as number) };
}

/** The weight of cargo that could be moved across, for each thing there is to do with the ship. */
export function spoilsRoom(game: Game, choose: Spoils): number {
  if (choose === "loot") return Math.max(0, capacity(game) - cargoWeight(game.ship));
  if (choose !== "commandeer") return 0;
  const { ship } = beaten(game).boat;
  return Math.max(0, roomIn(ship) + effectsWith(game, ship).hold - cargoWeight(ship));
}

/** Decide what becomes of the beaten ship, moving `take` across from whichever is left behind. */
export function takeSpoils(game: Game, choose: Spoils, take: Partial<Goods>): GameEvent[] {
  const { battle, ship } = game;
  if (battle?.stage !== "spoils") return refuse("not-now");
  const { place, boat } = beaten(game);
  const from = choose === "commandeer" ? ship : boat.ship;
  const goods = noGoods(take);
  if (!GOOD_IDS.every((id) => Number.isInteger(goods[id]) && goods[id] >= 0))
    return refuse("not-now");
  if (GOOD_IDS.some((id) => goods[id] > from.hold[id])) return refuse("short");
  const to = choose === "commandeer" ? boat.ship : ship;
  const receiving = choose === "commandeer" || choose === "loot" ? to : undefined;
  if (addedWeight(goods, receiving) > spoilsRoom(game, choose)) return refuse("hold-full");
  // Nobody with a name is left behind.
  if (choose === "commandeer" && game.people.length > mostHands(boat.ship))
    return refuse("no-hands");
  const why = choose === "send" ? sendHome(game, boat) : null;
  if (why) return refuse(why);

  for (const id of GOOD_IDS) {
    from.hold[id] -= goods[id];
    to.hold[id] += goods[id];
  }
  if (
    (choose === "send" || choose === "commandeer") &&
    boat.ship.kind === "leviathan" &&
    !game.inner.launched &&
    !game.inner.launch
  ) {
    boat.name = newName(game, game.rng);
    if (choose === "send") {
      const kept = game.laidUp.find((b) => b.ship === boat.ship);
      if (kept) kept.called = boat.name;
    }
    game.inner.launch = { island: game.home, called: boat.name };
  }
  battle.fighters.splice(place, 1);
  for (const f of battle.fighters) delete f.enemy;
  battle.turn = 0;
  if (choose === "sink") gatherWreckage(game, boat);
  const saved: GameEvent[] = [];
  if (choose === "commandeer") {
    saved.push(...savePart(game, ship.drive));
    moveAboard(game, boat);
    // There may be others to see to, and this is the crew it goes on with.
    fighterAt(battle, 0).began = game.ship.hands;
  }
  if (choose === "loot" || choose === "commandeer" || choose === "send") {
    game.coin += boat.coin;
    boat.coin = 0;
  }
  // How powers see the player will turn on this choice (M6). The event below carries it.
  if (choose === "loot" || choose === "release") sendOff(game, boat);
  else game.boats = game.boats.filter((b) => b !== boat);

  const done: GameEvent = { type: "spoils", choose, boat: boat.id };
  if (!battle.fighters.some((f) => f.side === "them" && f.out === "struck"))
    return [done, ...saved, ...partCompany(game, true)];
  battle.log = [];
  return [done, ...saved];
}

/** Take aboard what there is room for of what floats, or of a share of it. */
function gatherWreckage(game: Game, boat: Boat, share = 1): void {
  for (const [good, n] of WRECKAGE[boat.ship.kind])
    game.ship.hold[good] += Math.min(Math.floor(n * share), roomFor(game, good));
}

/**
 * The player leaves in the beaten ship. The old one is let go, with whatever is still in it or on it,
 * except muskets: people are holding them. Those with names have the first berths.
 */
function moveAboard(game: Game, boat: Boat): void {
  const { x, y, heading, hands, hungry, meal, gear } = game.ship;
  const { ship } = boat;
  if (gear.includes("muskets")) {
    const bar = barToFit(ship, "muskets");
    if (bar === null) ship.gear.push("muskets");
    else if (bar === "no-slot") game.locker.push("muskets");
  }
  const aboard = Math.min(hands, mostHands(ship));
  Object.assign(ship, { x, y, heading, hungry, meal, hands: aboard, rudder: 0 });
  if (game.ship.departure !== undefined) ship.departure = game.ship.departure;
  game.firstDrive = false;
  delete game.course;
  game.ship = ship;
  game.called = boat.name;
  // If somebody else is still to be dealt with, this is the crew there is now.
  const { fighters } = battleOf(game);
  for (const f of fighters) if (f.boat === null) f.began = aboard;
}
