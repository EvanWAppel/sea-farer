import { BRACE, GRAPNELS, GUNS, WEAPONS } from "../content/battle";
import { TOGETHER } from "../content/company-words";
import { BATTLE, type Works } from "../content/fight-words";
import { AT_WORKS } from "../content/hub-words";
import {
  aimedAt,
  battleOf,
  boardOdds,
  canFlee,
  canStopPursuit,
  facesOut,
  fighterAt,
  isHooked,
  mendable,
  movesFor,
  type Reach,
  reachOf,
  type Shot,
  type ShotOdds,
  shipOf,
  shotOdds,
  volleyDamage,
  volleyFor,
} from "../sim/battle";
import { countOf } from "../sim/fittings";
import { gunsServed } from "../sim/guns";
import {
  atEdge,
  type Facing,
  facingTo,
  type Hex,
  hexDistance,
  isAbeam,
  isAhead,
  turned,
} from "../sim/hex";
import type { Ship } from "../sim/sailing";
import type { BattleAct, Game, Part, Step, Weapon } from "../sim/state";
import { calledIn, chasesOf, isCompany, lookAroundAll, stillAt, takenOnLeaving } from "./company";
import { worksOf } from "./drives";
import type { Scene, Shown } from "./replay";
import { isBeside, tendOrder, worksAround } from "./works";

/** A hex the ship can get to, and every way it could be pointing there, fewest moves first. */
export interface Place {
  at: Hex;
  ways: Reach[];
}

export const nameOfHex = ({ q, r }: Hex): string => `${q},${r}`;

export function placesIn(reach: readonly Reach[]): Place[] {
  const places = new Map<string, Place>();
  for (const way of reach) {
    const key = nameOfHex(way.at);
    const place = places.get(key) ?? { at: way.at, ways: [] };
    place.ways.push(way);
    places.set(key, place);
  }
  for (const { ways } of places.values()) ways.sort((a, b) => a.cost - b.cost);
  return [...places.values()];
}

/** Where a direct step would lead, if there are the moves for it. */
export function wayBy(reach: readonly Reach[], step: Step): Reach | null {
  return reach.find((r) => r.path.length === 1 && r.path[0] === step) ?? null;
}

/** The next reachable hex in this direction on the screen, for moving about the map by keyboard. */
export function nextPlace(
  places: readonly Place[],
  from: Hex,
  way: "left" | "right" | "up" | "down",
): Place | null {
  const side = way === "left" ? -1 : 1;
  const across = ({ q, r }: Hex) => q + r / 2;
  const level = way === "left" || way === "right";
  // The nearest row first, then the nearest in it.
  const cost = ({ at }: Place) =>
    Math.abs(at.r - from.r) * 100 + Math.abs(across(at) - across(from));
  const ahead = places.filter(({ at }) =>
    level
      ? at.r === from.r && (across(at) - across(from)) * side > 0
      : way === "up"
        ? at.r < from.r
        : at.r > from.r,
  );
  return ahead.reduce<Place | null>(
    (best, place) => (best === null || cost(place) < cost(best) ? place : best),
    null,
  );
}

/** The next way of pointing that the ship could manage, turning this way round. */
export function nextFacing(place: Place, from: Facing, by: 1 | -1): Reach {
  for (let i = 1; i <= 6; i++) {
    const facing = turned(from, by * i);
    const way = place.ways.find((w) => w.facing === facing);
    if (way) return way;
  }
  throw new Error(`no way to point at ${nameOfHex(place.at)}`);
}

export type OrderId =
  | "ship"
  | "rig"
  | "board"
  | "brace"
  | "mend-rig"
  | "mend-hull"
  | "run"
  | "stop"
  | "leave"
  | "always"
  | "tend";

export interface Order {
  id: OrderId;
  /** The key that gives it. */
  key: string;
  name: string;
  /** What it would do, in numbers, or why it can't be done. */
  says: string;
  can: boolean;
  act: BattleAct;
}

/** The one a ship is up against, the player's own unless told otherwise. With more than one, the nearest. */
export function targetOf(scene: Scene, who = 0): number {
  const nearest = byDistance(scene, who)[0];
  // A beaten ship is still the one being looked at.
  return nearest ?? scene.fighters.findIndex((f) => f.side === "them");
}

/** Everybody on the other side who is still in it, the nearest to a ship of the player's first. */
function byDistance(scene: Scene, who: number): number[] {
  const { at } = scene.fighters[who] as Shown;
  const far = (i: number) => hexDistance(at, (scene.fighters[i] as Shown).at);
  return stillAt(scene, "them").sort((a, b) => far(a) - far(b));
}

/**
 * Who to aim at until the player says otherwise: the nearest that something could be done to from
 * here, or failing that, the nearest.
 */
export function firstTarget(game: Game, scene: Scene): number {
  return aimedAt(game, scene.turn);
}

/** The next enemy still in it after this one, in the order they are listed. */
export function nextTarget(scene: Scene, at: number): number {
  const foes = stillAt(scene, "them");
  return foes.find((i) => i > at) ?? foes[0] ?? at;
}

/** The real ship the orders are for. */
const shipWithTurn = (game: Game, { turn }: Pick<Scene, "turn">): Ship =>
  shipOf(game, fighterAt(battleOf(game), turn));

export const asPercent = (share: number): number => Math.round(share * 100);

function saysVolley(game: Game, at: number, shots: Shot[], works: Works, ship: Ship): string {
  const damage = volleyDamage(game, at, shots);
  const only = weaponsOf(ship).length === 1;
  const chances = shots.map((s) => {
    if (s.by === "guns" && s.shots < countOf(ship, "guns") * GUNS.side)
      return `${BATTLE.arm.guns}: ${saysArm(ship, s.by, s)}`;
    return (only ? BATTLE.shots : BATTLE.fires[s.by])(s.shots, asPercent(s.chance));
  });
  const does = [];
  if (shots.some((s) => s.aim === "rig")) does.push(BATTLE.tears[works](Math.round(damage.rig)));
  if (shots.some((s) => s.aim === "hull")) does.push(BATTLE.holes(Math.round(damage.hull)));
  if (damage.hands > 0 || shots.some((s) => s.aim === "crew"))
    does.push(BATTLE.fells(damage.hands.toFixed(1)));
  return `${chances.join(", ")}: ${does.join(", ")}`;
}

/** What the player still has to spend this turn. */
export function hintFor({ moves, acted }: Pick<Shown, "moves" | "acted">): string {
  const { hints } = BATTLE;
  if (acted) return moves > 0 ? hints.moves : hints.neither;
  return moves > 0 ? hints.both : hints.action;
}

export function targetsFor(scene: Scene, at: number) {
  const names = BATTLE.targets;
  return [
    { target: "rig", key: "Z", name: names[worksOf(scene.fighters[at] as Shown)] },
    { target: "ship", key: "X", name: names.ship },
    { target: "hold", key: "C", name: names.hold },
  ] as const;
}

export const weaponsOf = ({ gear }: Pick<Shown, "gear">): Weapon[] =>
  (["muskets", "guns", "chaser"] as const).filter((by) => gear.includes(by));

/** Something aboard that fires. */
export interface Arm {
  by: Weapon;
  name: string;
  /** How many shots would go at the other ship now, and the chance of each, or why none would. */
  says: string;
}

/** Everything aboard the ship whose turn it is that fires, and how it stands with the one aimed at. */
export function armsFor(game: Game, scene: Scene, at = targetOf(scene, scene.turn)): Arm[] {
  const ship = shipWithTurn(game, scene);
  return weaponsOf(ship).map((by) => {
    const odds = shotOdds(game, scene.turn, at, "rig", undefined, by);
    return {
      by,
      name: BATTLE.arm[by],
      says: odds ? saysArm(ship, by, odds) : whyNot(ship, scene, at, by),
    };
  });
}

function saysArm(ship: Ship, by: Weapon, { shots, chance }: ShotOdds): string {
  const guns = by === "guns" ? countOf(ship, by) * GUNS.side : 0;
  const percent = asPercent(chance);
  return shots < guns ? BATTLE.manned(shots, guns, percent) : BATTLE.bears(shots, percent);
}

/** Why a weapon can't be fired at the other ship from here. */
function whyNot(ship: Ship, scene: Scene, target: number, by: Weapon): string {
  const { why } = BATTLE;
  const { at, facing, boat } = scene.fighters[scene.turn] as Shown;
  const them = scene.fighters[target] as Shown;
  if (!ship.gear.includes(by)) return boat === null ? why.unarmed : TOGETHER.unarmed;
  if (by !== "muskets" && gunsServed(ship, by) === 0) return why.unserved;
  if (hexDistance(at, them.at) > WEAPONS[by].range) return why.far;
  if (by === "guns" && !isAbeam(at, facing, them.at)) return why.askew;
  if (by === "chaser" && !isAhead(at, facing, them.at)) return why.askew;
  return why.blocked;
}

/** What ending the turn will actually do. Quote the early order verbatim. */
export function endingFor(scene: Scene, orders: readonly Order[]) {
  const { acted, target } = scene.fighters[scene.turn] as Shown;
  if (acted || target === "hold")
    return { name: BATTLE.end, says: acted ? BATTLE.why.acted : BATTLE.targets.hold };
  const order = orders.find((o) => o.id === target);
  if (!order) throw new Error("missing fire order");
  return { name: order.can ? BATTLE.fireEnd(order.name) : BATTLE.end, says: order.says };
}

/** Everything that uses up the turn's action, whether or not it can be done now. */
export function ordersFor(game: Game, scene: Scene, at = firstTarget(game, scene)): Order[] {
  const who = scene.turn;
  const ship = shipWithTurn(game, scene);
  const you = scene.fighters[who] as Shown;
  const isCaptains = you.boat !== null;
  const them = scene.fighters[at] as Shown;
  const { why } = BATTLE;
  const away = hexDistance(you.at, them.at);
  const isBuilt = them.look === "warden";

  const order = (
    id: OrderId,
    key: string,
    name: string,
    act: BattleAct,
    says: string | null,
    not: string,
  ): Order => {
    const can = !you.acted && says !== null;
    return { id, key, name, act, can, says: you.acted ? why.acted : (says ?? not) };
  };
  const fire = (aim: "ship" | "rig", key: string) => {
    const shots = volleyFor(game, who, at, aim);
    const act: BattleAct = { do: "fire", at, aim };
    const says = shots.length ? saysVolley(game, at, shots, worksOf(them), ship) : null;
    const arms = weaponsOf(ship);
    const reasons = arms.map((by) => {
      const reason =
        aim === "ship" && by === "muskets" && isBuilt
          ? AT_WORKS.noCrew
          : whyNot(ship, scene, at, by);
      return arms.length === 1 ? reason : `${BATTLE.arm[by]}: ${reason}`;
    });
    const not = reasons.join(". ") || (isCaptains ? TOGETHER.unarmed : why.unarmed);
    return order(aim, key, aim === "rig" ? BATTLE.rig[worksOf(them)] : BATTLE.ship, act, says, not);
  };
  const mend = (part: Part, key: string, name: string) => {
    const by = mendable(game, who, part);
    const holed = [them, ...stillAt(scene, "them").map((i) => scene.fighters[i] as Shown)].some(
      ({ gear }) => gear.some((id) => id === "guns" || id === "chaser"),
    );
    const safe = part === "hull" && !holed;
    const about = (says: string) => (safe ? `${says}. ${BATTLE.hullSafe}` : says);
    let says = by > 0 ? about(BATTLE.mends(by)) : null;
    if (says && part === "rig" && worksOf(you) === "sails") {
      const fighter = fighterAt(battleOf(game), who);
      const extra = movesFor(game, fighter, by) - movesFor(game, fighter);
      says += `. ${BATTLE.mendMoves(extra)}`;
    }
    return order(`mend-${part}`, key, name, { do: "mend", part }, says, about(why.mended));
  };
  const board = boardOdds(game, who, at);
  const boards = away > 1 ? BATTLE.boardOver : BATTLE.boardOdds;
  const apart = isBuilt
    ? AT_WORKS.noCrew
    : !ship.gear.includes("grapnels")
      ? why.apart
      : away > GRAPNELS.reach
        ? why.hooks
        : why.land;
  const flee = canFlee(game, who);
  const hooked = isHooked(game, "you", you.at);
  const run = order(
    "run",
    "7",
    BATTLE.run,
    { do: "flee" },
    flee ? runDoes(game, scene) : null,
    whyStay(you),
  );
  const tend = tendOrder(scene);
  return [
    // It is what everybody is here for, so it comes first.
    ...(tend ? [order("tend", tend.key, tend.name, { do: "tend" }, tend.says, tend.not)] : []),
    ...(canStopPursuit(game) ? [STOP] : []),
    fire("rig", "1"),
    fire("ship", "2"),
    order(
      "board",
      "3",
      BATTLE.board,
      { do: "board", at },
      board === null ? null : boards(asPercent(board)),
      apart,
    ),
    order(
      "brace",
      "4",
      BATTLE.brace,
      { do: "brace" },
      (isCaptains ? TOGETHER : BATTLE).braceDoes(asPercent(1 - BRACE.shelter)),
      "",
    ),
    mend("rig", "5", BATTLE.mendRig[worksOf(you)]),
    mend("hull", "6", BATTLE.mendHull),
    // Being held comes first: nothing else that could be done would help.
    hooked ? { ...run, says: why.hooked } : run,
    ...(isCaptains ? LEAVING : []),
  ];
}

const STOP: Order = {
  id: "stop",
  key: BATTLE.stopKey,
  name: BATTLE.stop,
  says: BATTLE.stopDoes,
  can: true,
  act: { do: "stop" },
};

/** Leaving a captain to it. Nobody else can sail the player's own ship. */
const LEAVING: readonly Order[] = [
  {
    id: "leave",
    key: "8",
    name: TOGETHER.leave,
    says: TOGETHER.leaveDoes,
    can: true,
    act: { do: "leave-to-them" },
  },
  {
    id: "always",
    key: "9",
    name: TOGETHER.always,
    says: TOGETHER.alwaysDoes,
    can: true,
    act: { do: "leave-to-them", always: true },
  },
];

/** What comes of leaving: for a captain, only that, but the player's captains can't stay without them. */
function runDoes(game: Game, scene: Scene): string {
  if (scene.turn !== 0) return TOGETHER.runDoes;
  const chances = chasesOf(game);
  const taken = takenOnLeaving(game);
  if (chances.length === 0 && !taken) return BATTLE.runDoes;
  return TOGETHER.runAll(chances.map((c) => `${asPercent(c)}%`).join(", "), taken);
}

/** What ending the turn leads to: the next captain who is waiting to be told, or the other side. */
export function endDoes(scene: Scene, isLeft: (boat: number) => boolean): string {
  const next = stillAt(scene, "you").find((i) => {
    const { boat, alone } = scene.fighters[i] as Shown;
    return i > scene.turn && boat !== null && !alone && !isLeft(boat);
  });
  return next === undefined ? BATTLE.endDoes : TOGETHER.endTo(calledIn(scene, next));
}

/** What the button to end the turn says: what is left undone, and in company whose turn is next, too. */
export function endSays(scene: Scene, isLeft: (boat: number) => boolean): string {
  const { moves } = scene.fighters[scene.turn] as Shown;
  const next = endDoes(scene, isLeft);
  if (moves === 0) return next;
  return isCompany(scene) ? TOGETHER.endWith(BATTLE.endWith(moves), next) : BATTLE.endWith(moves);
}

/** What is in the way of leaving. */
function whyStay(you: Shown): string {
  const { why } = BATTLE;
  if (you.moves === 0) return why.slow;
  if (!atEdge(you.at)) return why.middle;
  return facesOut(you) ? why.spent : why.inward;
}

/** What could be fired from somewhere the ship hasn't gone yet. Whatever wouldn't bear is left out. */
export function oddsFrom(
  game: Game,
  scene: Scene,
  way: Reach,
  at = targetOf(scene, scene.turn),
): string {
  const aboard = weaponsOf(shipWithTurn(game, scene));
  const only = aboard.length === 1;
  const fires = aboard.flatMap((by) => {
    const odds = shotOdds(game, scene.turn, at, "rig", way, by);
    if (!odds) return [];
    const says = only ? BATTLE.shots : BATTLE.fires[by];
    return [says(odds.shots, asPercent(odds.chance))];
  });
  const from = isCompany(scene) ? TOGETHER.from(calledIn(scene, at)) : BATTLE.from;
  return `${from}: ${fires.join(", ") || BATTLE.noShot}`;
}

/** Somewhere the player is thinking of sailing to. */
export interface Plan {
  place: Place;
  way: Reach;
  /** Settled on the hex, and now choosing which way to point. */
  pinned: boolean;
}

/** What there is to say about a plan. Shots from there are no use to a crew that has done its bit. */
export function planLines(game: Game, scene: Scene, { way, pinned }: Plan, at?: number): string[] {
  const sail =
    way.path.length === 0
      ? BATTLE.stay
      : BATTLE.sailHere(BATTLE.cost(way.cost), BATTLE.facings[way.facing]);
  const acted = scene.fighters[scene.turn]?.acted;
  const fires = acted ? [] : [oddsFrom(game, scene, way, at)];
  const tends = !acted && isBeside(scene, way.at) ? [AT_WORKS.beside] : [];
  return [sail, ...(pinned ? [BATTLE.chooseFacing] : []), ...tends, ...fires];
}

/** The map in words: where the other ship is, how both are pointing, and the wind. */
export function lookAround(scene: Scene, who = 0, aimed = targetOf(scene, who)): string {
  const { ship, them, wind } = BATTLE.around;
  if (isCompany(scene)) {
    const blows = wind(BATTLE.facings[scene.wind.to], asPercent(scene.wind.strength));
    const { name, facing } = scene.fighters[who] as Shown;
    const own = name === null ? [ship(BATTLE.facings[facing])] : [];
    const all = lookAroundAll(scene, who, aimed, BATTLE.facings);
    return [...own, ...worksAround(scene, who), ...all, blows].join(" ");
  }
  const you = scene.fighters[0] as Shown;
  const foe = scene.fighters[targetOf(scene)] as Shown;
  const facing = (to: Facing) => BATTLE.facings[to];
  return [
    ship(facing(you.facing)),
    ...worksAround(scene, who),
    them(
      foe.name ?? "",
      hexDistance(you.at, foe.at),
      facing(facingTo(you.at, foe.at)),
      facing(foe.facing),
    ),
    wind(facing(scene.wind.to), asPercent(scene.wind.strength)),
  ].join(" ");
}

export const reachNow = (game: Game): Reach[] =>
  game.battle?.stage === "fight" ? reachOf(game, game.battle.turn) : [];
