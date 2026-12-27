import {
  BOARD,
  BRACE,
  FIELD,
  FOE,
  LOG,
  MEND,
  MOVE,
  MUSKETS,
  STRIKE,
  WRECKAGE,
} from "../content/battle";
import { TRAFFIC } from "../content/boats";
import { GOOD_IDS, type Goods } from "../content/goods";
import { HULLS } from "../content/hulls";
import { capacity, noGoods, roomFor, roomIn, weightOf } from "./cargo";
import { atEdge, clearWaterNear, fieldAround, onMap } from "./field";
import { mostHands } from "./fittings";
import { chooseAct } from "./foe";
import { handsShare, rigShare } from "./handling";
import {
  ahead,
  between,
  type Facing,
  facingOf,
  type Hex,
  hexDistance,
  hexKey,
  hexPoint,
  isAbeam,
  linesBetween,
  sameHex,
  turned,
} from "./hex";
import { loseShip } from "./loss";
import { next, type Rng } from "./rng";
import type { Ship } from "./sailing";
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
  type Refusal,
  refuse,
  type Side,
  type Spoils,
  type Step,
  ticksIn,
} from "./state";
import { effectsWith } from "./trades";

/** Where a ship is and which way it points. */
export type Pose = Pick<Fighter, "at" | "facing">;

/** The real ship behind a fighter. */
export function shipOf(game: Game, fighter: Fighter): Ship {
  return fighter.boat === null ? game.ship : boatById(game, fighter.boat).ship;
}

/** The same ship, with who sails it. */
export function entrantOf(game: Game, fighter: Fighter): Entrant {
  const ship = shipOf(game, fighter);
  if (fighter.boat === null) return { ship, boat: null };
  const { name, kind } = boatById(game, fighter.boat);
  return { ship, boat: { name, kind } };
}

const copyOf = ({ ship, boat }: Entrant): Entrant => ({
  ship: { ...ship, hold: { ...ship.hold }, gear: [...ship.gear] },
  boat,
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

export const isArmed = (ship: Ship) => ship.gear.includes("muskets");

// Starting

/** Turn a meeting, or a refusal to have one, into a fight on the sea around the two ships. */
export function startBattle(game: Game, boat: number, first: Side): GameEvent[] {
  const { ship } = game;
  const theirs = boatById(game, boat).ship;
  const { places, ...field } = fieldAround(game, ship, theirs);
  for (const s of [ship, theirs]) Object.assign(s, { anchored: false, sail: 0, speed: 0, turn: 0 });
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
    // Whoever goes second saw it coming, which takes the edge off going first.
    braced: side !== first,
    began: s.hands,
    out: null,
  });
  const battle: Battle = {
    ...field,
    fighters: [fighter("you", null, ship, places[0]), fighter("them", boat, theirs, places[1])],
    turn: 0,
    round: 1,
    stage: "fight",
    log: [],
  };
  game.battle = battle;
  for (const f of battle.fighters) f.moves = f.most = movesFor(game, f);
  const start = { ...battle, fighters: battle.fighters.map((f) => ({ ...f })) };
  const ships = battle.fighters.map((f) => copyOf(entrantOf(game, f)));
  const events: GameEvent[] = [{ type: "battle-joined", boat, first, start, ships }];
  tell(battle, events, { what: "round", round: 1 });
  if (first === "them" && playSide(game, "them", events)) return events;
  takeTurn(game, 0);
  return events;
}

// Movement

/** The movement this ship gets in a turn, in the state it is in. */
export function movesFor(game: Game, fighter: Fighter): number {
  const ship = shipOf(game, fighter);
  const { strength } = battleOf(game).wind;
  const share = rigShare(ship) * handsShare(ship) * strength;
  return Math.max(1, Math.floor(HULLS[ship.kind].moves * share));
}

/** What it costs to go one hex ahead under sail on this facing. Null is straight into the wind. */
export function aheadCost(battle: Battle, facing: Facing): number | null {
  return MOVE.ahead[between(facing, turned(battle.wind.to, 3))];
}

/** Land and other ships. A beaten ship is still in the way; one that has fled isn't. */
function takenBy(battle: Battle, who: number): (at: Hex) => boolean {
  const ships = battle.fighters.filter((f, i) => i !== who && f.out !== "fled");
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

/** One step from a place, or null if it can't be taken with this much movement in hand. */
function stepFrom(
  battle: Battle,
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
  const sailed = aheadCost(battle, from.facing);
  if (sailed !== null && from.cost + sailed <= moves)
    return { at, facing: from.facing, cost: from.cost + sailed, by, from };
  // A ship that hasn't moved can always be rowed one hex, so nobody is ever stuck.
  const fresh = from.cost === 0 && moves === most;
  return fresh ? { at, facing: from.facing, cost: moves, by, from } : null;
}

/** Everywhere a fighter could get to with this much movement, cheapest first. */
export function placesFor(
  battle: Battle,
  who: number,
  budget: Pick<Fighter, "moves" | "most">,
): Place[] {
  const { at, facing } = fighterAt(battle, who);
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
        const to = stepFrom(battle, taken, place, by, budget);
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
  return placesFor(battle, who, fighterAt(battle, who)).map((place) => ({
    at: place.at,
    facing: place.facing,
    cost: place.cost,
    path: pathTo(place),
  }));
}

/** Whether a ship in this pose would sail off the map by going ahead. */
export const facesOut = ({ at, facing }: Pose): boolean => atEdge(at) && !onMap(ahead(at, facing));

/** Whether the ship is at the edge of the map with the movement and the action left to leave. */
export function canFlee(battle: Battle, who: number): boolean {
  const fighter = fighterAt(battle, who);
  if (fighter.out !== null || fighter.acted || !facesOut(fighter)) return false;
  const { moves, most } = fighter;
  return moves > 0 && (moves === most || moves >= (aheadCost(battle, fighter.facing) ?? most));
}

// Odds

export interface ShotOdds {
  /** Muskets that bear. */
  shots: number;
  /** Chance that each one hits. */
  chance: number;
  /** Rig or hands the target loses on average. */
  expect: number;
}

/** Whether land is in the way. Where the line runs between two hexes, one of them open is enough. */
function isScreened(battle: Battle, a: Hex, b: Hex): boolean {
  if (battle.land.length === 0) return false;
  return linesBetween(a, b).every((line) =>
    line.some((h) => battle.land.some((land) => sameHex(land, h))),
  );
}

/** Muskets that bear on a hex from a pose, and the chance of each. Null if none do. */
export function bearing(
  battle: Battle,
  hands: number,
  from: Pose,
  at: Hex,
  braced: boolean,
): Pick<ShotOdds, "shots" | "chance"> | null {
  const d = hexDistance(from.at, at);
  if (d < 1 || d > MUSKETS.range || isScreened(battle, from.at, at)) return null;
  const shots = isAbeam(from.at, from.facing, at)
    ? hands
    : Math.max(1, Math.floor(hands * MUSKETS.ends));
  // How squarely the smoke blows at them: 1 is right in their faces, -1 is right in ours.
  const line = hexPoint({ q: at.q - from.at.q, r: at.r - from.at.r });
  const wind = hexPoint(ahead({ q: 0, r: 0 }, battle.wind.to));
  const smoke = (line.x * wind.x + line.y * wind.y) / Math.sqrt(line.x ** 2 + line.y ** 2);
  const chance = (MUSKETS.chance[d - 1] as number) + MUSKETS.smoke * smoke;
  return { shots, chance: chance * (braced ? BRACE.shelter : 1) };
}

/** The average of what `n` tries at `chance` take away, `each` a time, when only `most` is there. */
function averageLost(n: number, chance: number, each: number, most: number): number {
  let sum = 0;
  let ways = (1 - chance) ** n;
  for (let k = 1; k <= n; k++) {
    ways *= ((n - k + 1) / k) * (chance / (1 - chance));
    sum += ways * Math.min(most, k * each);
  }
  return sum;
}

/** Rig one hit takes off this ship. */
const rigPerHit = (ship: Ship) => MUSKETS.rig / HULLS[ship.kind].tough;

/** What firing would do, from where `who` is or from `from`. Null if nothing bears. */
export function shotOdds(
  game: Game,
  who: number,
  at: number,
  aim: Aim,
  from?: Pose,
): ShotOdds | null {
  const battle = battleOf(game);
  const [shooter, target] = [fighterAt(battle, who), fighterAt(battle, at)];
  const [ours, theirs] = [shipOf(game, shooter), shipOf(game, target)];
  if (!isArmed(ours)) return null;
  const shot = bearing(battle, ours.hands, from ?? shooter, target.at, target.braced);
  if (!shot) return null;
  const { shots, chance } = shot;
  const expect =
    aim === "crew"
      ? averageLost(shots, chance * MUSKETS.fells, 1, theirs.hands)
      : averageLost(shots, chance, rigPerHit(theirs), theirs.rig);
  return { shots, chance, expect };
}

const boardingForce = (ship: Ship) => ship.hands * (isArmed(ship) ? 1 : BOARD.unarmed);

/** Chance that one crew takes another ship, once they are alongside. */
export function railOdds(boarders: Ship, defenders: Ship, braced: boolean): number {
  const ours = boardingForce(boarders) ** BOARD.curve;
  const rail = BOARD.climb * (braced ? BRACE.rail : 1);
  const theirs = (boardingForce(defenders) * rail) ** BOARD.curve;
  return ours / (ours + theirs);
}

/** Chance of taking the other ship by boarding, or null if it isn't alongside. */
export function boardOdds(game: Game, who: number, at: number): number | null {
  const battle = battleOf(game);
  const [boarder, target] = [fighterAt(battle, who), fighterAt(battle, at)];
  if (hexDistance(boarder.at, target.at) !== 1) return null;
  return railOdds(shipOf(game, boarder), shipOf(game, target), target.braced);
}

// Acting

/** What one action could mend of a part of this ship. Nothing if it is as good as it will get. */
export function mendable(ship: Ship, part: "hull" | "rig"): number {
  const by = (ship.hands * MEND.perHand) / HULLS[ship.kind].tough;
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
  act: Exclude<BattleAct, { do: "end" }>,
  events: GameEvent[],
): Refusal | null {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  if (act.do === "sail") return sailAlong(battle, who, act.path, events);
  if (fighter.acted) return "not-now";
  const why = takeAction(game, who, act, events);
  if (why === null) fighter.acted = true;
  return why;
}

function sailAlong(
  battle: Battle,
  who: number,
  path: readonly Step[],
  events: GameEvent[],
): Refusal | null {
  const fighter = fighterAt(battle, who);
  const taken = takenBy(battle, who);
  const start: Place = { at: fighter.at, facing: fighter.facing, cost: 0, by: null, from: null };
  const places = [start];
  for (const by of path) {
    const to = stepFrom(battle, taken, places.at(-1) as Place, by, fighter);
    if (!to) return "too-far";
    places.push(to);
  }
  for (const { at, facing, by, from } of places.slice(1))
    if (by === "ahead")
      tell(battle, events, { what: "moved", who, from: (from as Place).at, to: at, facing });
    else tell(battle, events, { what: "turned", who, facing });
  const { at, facing, cost } = places.at(-1) as Place;
  Object.assign(fighter, { at, facing, moves: fighter.moves - cost });
  return null;
}

function takeAction(
  game: Game,
  who: number,
  act: Exclude<BattleAct, { do: "end" | "sail" }>,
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
      const by = mendable(ship, act.part);
      if (by === 0) return "not-now";
      ship[act.part] += by;
      tell(battle, events, { what: "mended", who, part: act.part, by });
      return null;
    }
    case "flee":
      if (!canFlee(battle, who)) return "not-now";
      fighter.out = "fled";
      fighter.moves = 0;
      tell(battle, events, { what: "fled", who });
      return null;
    case "fire":
      if (!isEnemy(battle, who, act.at)) return "not-now";
      if (!isArmed(ship)) return "unarmed";
      return fire(game, who, act.at, act.aim, events);
    case "board":
      if (!isEnemy(battle, who, act.at)) return "not-now";
      return board(game, who, act.at, events);
  }
}

const isEnemy = (battle: Battle, who: number, at: number) =>
  stillIn(battle, enemyOf(fighterAt(battle, who).side)).includes(at);

function fire(game: Game, who: number, at: number, aim: Aim, events: GameEvent[]): Refusal | null {
  const odds = shotOdds(game, who, at, aim);
  if (!odds) return "too-far";
  const battle = battleOf(game);
  const target = shipOf(game, fighterAt(battle, at));
  let hits = 0;
  let felled = 0;
  for (let i = 0; i < odds.shots; i++) {
    if (next(game.rng) >= odds.chance) continue;
    hits++;
    if (aim === "crew" && next(game.rng) < MUSKETS.fells) felled++;
  }
  const lost =
    aim === "crew"
      ? Math.min(target.hands, felled)
      : Math.min(target.rig, hits * rigPerHit(target));
  if (aim === "crew") target.hands -= lost;
  else target.rig -= lost;
  tell(battle, events, { what: "fired", who, at, aim, shots: odds.shots, hits, lost });
  strikeIfThin(game, at, events);
  return null;
}

function board(game: Game, who: number, at: number, events: GameEvent[]): Refusal | null {
  const odds = boardOdds(game, who, at);
  if (odds === null) return "too-far";
  const battle = battleOf(game);
  const [ours, theirs] = [who, at].map((i) => shipOf(game, fighterAt(battle, i))) as [Ship, Ship];
  const won = next(game.rng) < odds;
  const [winner, loser] = won ? [ours, theirs] : [theirs, ours];
  // Somebody has to be left standing to have won.
  const fewer = Math.min(winner.hands - 1, shareOf(game.rng, winner.hands, BOARD.winner));
  const gone = shareOf(game.rng, loser.hands, BOARD.loser);
  winner.hands -= fewer;
  loser.hands -= gone;
  const [lost, felled] = won ? [fewer, gone] : [gone, fewer];
  tell(battle, events, { what: "boarded", who, at, won, lost, felled });
  if (won) strikeColours(battle, at, events);
  else for (const i of [who, at]) strikeIfThin(game, i, events);
  return null;
}

/** A crew cut down this far gives up, unless it is the player's own, which goes on to the last hand. */
function strikeIfThin(game: Game, who: number, events: GameEvent[]): void {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const enough = fighter.boat === null ? 0 : fighter.began * STRIKE.hands;
  if (shipOf(game, fighter).hands <= enough) strikeColours(battle, who, events);
}

function strikeColours(battle: Battle, who: number, events: GameEvent[]): void {
  const fighter = fighterAt(battle, who);
  fighter.out = "struck";
  // The player doesn't strike; the player loses, and is told so.
  if (fighter.boat !== null) tell(battle, events, { what: "struck", who });
}

// Turns

function takeTurn(game: Game, who: number): void {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const most = movesFor(game, fighter);
  battle.turn = who;
  Object.assign(fighter, { most, moves: most, acted: false, braced: false });
}

/** Carry out one act of the player's. Ending the turn also plays the other side's whole turn. */
export function fight(game: Game, act: BattleAct): GameEvent[] {
  const { battle } = game;
  if (battle?.stage !== "fight") return refuse("not-now");
  const events: GameEvent[] = [];
  if (act.do !== "end") {
    const why = carryOut(game, battle.turn, act, events);
    if (why) return refuse(why);
    if (isOver(game, events) || fighterAt(battle, battle.turn).out === null) return events;
  }
  const after = stillIn(battle, "you").find((i) => i > battle.turn);
  if (after !== undefined) {
    takeTurn(game, after);
    return events;
  }
  if (playSide(game, "them", events)) return events;
  if (battle.drift && battle.round % battle.drift.every === 0) drift(battle, events);
  battle.round++;
  tell(battle, events, { what: "round", round: battle.round });
  takeTurn(game, stillIn(battle, "you")[0] as number);
  return events;
}

/** The computer's turn, for every ship on a side. Returns whether that ended the fight. */
function playSide(game: Game, side: Side, events: GameEvent[]): boolean {
  const battle = battleOf(game);
  for (const who of stillIn(battle, side)) {
    takeTurn(game, who);
    for (let i = 0; i < FOE.acts && fighterAt(battle, who).out === null; i++) {
      const act = chooseAct(game, who);
      if (act.do === "end") break;
      const why = carryOut(game, who, act, events);
      if (why) throw new Error(`fighter ${who} tried to ${act.do}: ${why}`);
      if (isOver(game, events)) return true;
    }
  }
  return false;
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
    .flatMap((f, i) => (f.out === "fled" ? [] : [i]))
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

// Afterwards

/** See whether either side is finished, and if so, what comes of it. */
function isOver(game: Game, events: GameEvent[]): boolean {
  const battle = battleOf(game);
  const over = (how: Extract<GameEvent, { type: "battle-over" }>["how"]) => {
    events.push({ type: "battle-over", how });
    return true;
  };
  if (battle.fighters.some((f) => f.boat === null && f.out === "struck")) {
    for (const boat of boatsIn(game)) calm(game, boat);
    loseShip(game);
    return over("lost");
  }
  if (stillIn(battle, "them").length === 0) {
    if (battle.fighters.some((f) => f.side === "them" && f.out === "struck")) {
      battle.stage = "spoils";
      return over("won");
    }
    partCompany(game);
    return over("they-fled");
  }
  if (stillIn(battle, "you").length === 0) {
    partCompany(game);
    return over("fled");
  }
  return false;
}

/** The other side's boats that are still about. */
function boatsIn(game: Game): Boat[] {
  return battleOf(game).fighters.flatMap((f) =>
    f.side === "them" && f.boat !== null ? [boatById(game, f.boat)] : [],
  );
}

/** It has had enough of the player for a while. */
function calm(game: Game, boat: Boat): void {
  boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  boat.mood = "sailing";
}

/** Everybody goes their own way: the fight is over and there is real sea between the ships. */
function partCompany(game: Game): void {
  for (const boat of boatsIn(game)) sendOff(game, boat);
  castOff(game);
}

function sendOff(game: Game, boat: Boat): void {
  const { ship, world } = game;
  const way = Math.atan2(boat.ship.y - ship.y, boat.ship.x - ship.x);
  const { radius } = HULLS[boat.ship.kind];
  Object.assign(boat.ship, clearWaterNear(world, ship, radius, FIELD.part, way), { aground: null });
  // Whoever is left, however few, somebody is found to steer.
  boat.ship.hands = Math.max(1, boat.ship.hands);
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
  if (choose === "loot") return Math.max(0, capacity(game) - weightOf(game.ship.hold));
  if (choose !== "commandeer") return 0;
  const { ship } = beaten(game).boat;
  return Math.max(0, roomIn(ship) + effectsWith(game, ship).hold - weightOf(ship.hold));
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
  if (weightOf(goods) > spoilsRoom(game, choose)) return refuse("hold-full");

  const to = choose === "commandeer" ? boat.ship : ship;
  for (const id of GOOD_IDS) {
    from.hold[id] -= goods[id];
    to.hold[id] += goods[id];
  }
  battle.fighters.splice(place, 1);
  battle.turn = 0;
  if (choose === "sink") gatherWreckage(game, boat);
  if (choose === "commandeer") moveAboard(game, boat);
  if (choose === "loot" || choose === "commandeer") {
    game.coin += boat.coin;
    boat.coin = 0;
  }
  // How powers see the player will turn on this choice (M6). The event below carries it.
  if (choose === "loot" || choose === "release") sendOff(game, boat);
  else game.boats = game.boats.filter((b) => b !== boat);

  if (battle.fighters.some((f) => f.side === "them" && f.out === "struck")) battle.log = [];
  else partCompany(game);
  return [{ type: "spoils", choose, boat: boat.id }];
}

function gatherWreckage(game: Game, boat: Boat): void {
  for (const [good, n] of WRECKAGE[boat.ship.kind])
    game.ship.hold[good] += Math.min(n, roomFor(game, good));
}

/** The player leaves in the beaten ship. The old one is let go, with whatever is still in it. */
function moveAboard(game: Game, boat: Boat): void {
  const { x, y, heading, hands, hungry, meal, gear } = game.ship;
  const { ship } = boat;
  if (gear.includes("muskets") && !isArmed(ship)) ship.gear.push("muskets");
  const aboard = Math.min(hands, mostHands(ship));
  Object.assign(ship, { x, y, heading, hungry, meal, hands: aboard, rudder: 0 });
  game.ship = ship;
}
