import { BRACE, GRAPNELS, GUNS, WEAPONS } from "../content/battle";
import { BATTLE } from "../content/fight-words";
import {
  boardOdds,
  canFlee,
  facesOut,
  isHooked,
  mendable,
  type Reach,
  reachOf,
  type ShotOdds,
  shotOdds,
} from "../sim/battle";
import { atEdge } from "../sim/field";
import { countOf } from "../sim/fittings";
import { gunsServed } from "../sim/guns";
import { type Facing, facingTo, type Hex, hexDistance, isAbeam, isAhead, turned } from "../sim/hex";
import type { Aim, BattleAct, Game, Part, Step, Weapon } from "../sim/state";
import type { Scene, Shown } from "./replay";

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

export type OrderId = Aim | "board" | "brace" | "mend-rig" | "mend-hull" | "run";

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

/** The one the player is up against. With more than one, the nearest. */
export function targetOf(scene: Scene): number {
  const you = scene.fighters[0] as Shown;
  const foes = scene.fighters.flatMap((f, i) => (f.side === "them" && f.out === null ? [i] : []));
  const far = (i: number) => hexDistance(you.at, (scene.fighters[i] as Shown).at);
  const nearest = foes.sort((a, b) => far(a) - far(b))[0];
  // A beaten ship is still the one being looked at.
  return nearest ?? scene.fighters.findIndex((f) => f.side === "them");
}

export const asPercent = (share: number): number => Math.round(share * 100);

export function saysShot(aim: Aim, { shots, chance, expect }: ShotOdds): string {
  const does =
    aim === "crew"
      ? BATTLE.fells(expect.toFixed(1))
      : BATTLE[aim === "rig" ? "tears" : "holes"](Math.round(expect));
  return `${BATTLE.shots(shots, asPercent(chance))}: ${does}`;
}

/** What the player still has to spend this turn. */
export function hintFor({ moves, acted }: Pick<Shown, "moves" | "acted">): string {
  const { hints } = BATTLE;
  if (acted) return moves > 0 ? hints.moves : hints.neither;
  return moves > 0 ? hints.both : hints.action;
}

/** The weapons in the order they are listed, each with the key that picks it. */
const ARM_KEYS = [
  ["muskets", "Z"],
  ["guns", "X"],
  ["chaser", "C"],
] as const satisfies readonly (readonly [Weapon, string])[];

/** The weapons a ship has aboard, whether or not anybody can fire them. */
export const weaponsOf = ({ gear }: Pick<Shown, "gear">): Weapon[] =>
  ARM_KEYS.flatMap(([by]) => (gear.includes(by) ? [by] : []));

/** Something aboard that fires. */
export interface Arm {
  by: Weapon;
  /** The key that picks it. */
  key: string;
  name: string;
  /** How many shots would go at the other ship now, and the chance of each, or why none would. */
  says: string;
}

/** Everything aboard that fires, and how it stands with the other ship. */
export function armsFor(game: Game, scene: Scene): Arm[] {
  const aboard = weaponsOf(game.ship);
  return ARM_KEYS.filter(([by]) => aboard.includes(by)).map(([by, key]) => {
    const odds = shotOdds(game, 0, targetOf(scene), "rig", undefined, by);
    return {
      by,
      key,
      name: BATTLE.arm[by],
      says: odds ? saysArm(game, by, odds) : whyNot(game, scene, by),
    };
  });
}

function saysArm({ ship }: Game, by: Weapon, { shots, chance }: ShotOdds): string {
  const guns = by === "guns" ? countOf(ship, by) * GUNS.side : 0;
  const percent = asPercent(chance);
  return shots < guns ? BATTLE.manned(shots, guns, percent) : BATTLE.bears(shots, percent);
}

/** Why a weapon can't be fired at the other ship from here. */
function whyNot({ ship }: Game, scene: Scene, by: Weapon): string {
  const { why } = BATTLE;
  const { at, facing } = scene.fighters[0] as Shown;
  const them = scene.fighters[targetOf(scene)] as Shown;
  if (!ship.gear.includes(by)) return why.unarmed;
  if (by !== "muskets" && gunsServed(ship, by) === 0) return why.unserved;
  if (hexDistance(at, them.at) > WEAPONS[by].range) return why.far;
  if (by === "guns" && !isAbeam(at, facing, them.at)) return why.askew;
  if (by === "chaser" && !isAhead(at, facing, them.at)) return why.askew;
  return why.blocked;
}

/** The two things each weapon can be aimed at, sails first, so that a key means the same for all. */
const AIMS = {
  muskets: ["rig", "crew"],
  guns: ["rig", "hull"],
  chaser: ["rig", "hull"],
} as const satisfies Record<Weapon, readonly Aim[]>;

/**
 * Everything that uses up the turn's action, whether or not it can be done now, and running away.
 * There is one pair of orders to fire, for whichever weapon is picked.
 */
export function ordersFor(
  game: Game,
  scene: Scene,
  by: Weapon = weaponsOf(game.ship)[0] ?? "muskets",
): Order[] {
  const { battle, ship } = game;
  const you = scene.fighters[0];
  if (!battle || !you) throw new Error("there is no fight to give orders in");
  const at = targetOf(scene);
  const them = scene.fighters[at] as Shown;
  const { why } = BATTLE;
  const away = hexDistance(you.at, them.at);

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
  const fire = (aim: Aim, key: string) => {
    const odds = ship.gear.includes(by) ? shotOdds(game, 0, at, aim, undefined, by) : null;
    const act: BattleAct = { do: "fire", at, aim, by };
    const says = odds && saysShot(aim, odds);
    return order(aim, key, BATTLE[aim], act, says, whyNot(game, scene, by));
  };
  const mend = (part: Part, key: string, name: string) => {
    const by = mendable(game, 0, part);
    const holed = them.gear.some((id) => id === "guns" || id === "chaser");
    const safe = part === "hull" && !holed;
    const about = (says: string) => (safe ? `${says}. ${BATTLE.hullSafe}` : says);
    const says = by > 0 ? about(BATTLE.mends(by)) : null;
    return order(`mend-${part}`, key, name, { do: "mend", part }, says, about(why.mended));
  };
  const board = boardOdds(game, 0, at);
  const boards = away > 1 ? BATTLE.boardOver : BATTLE.boardOdds;
  const apart = !ship.gear.includes("grapnels")
    ? why.apart
    : away > GRAPNELS.reach
      ? why.hooks
      : why.land;
  const flee = canFlee(game, 0);
  const hooked = isHooked(game, "you", you.at);
  const run = order(
    "run",
    "7",
    BATTLE.run,
    { do: "flee" },
    flee ? BATTLE.runDoes : null,
    whyStay(you),
  );
  const [first, second] = AIMS[by];
  return [
    fire(first, "1"),
    fire(second, "2"),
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
      BATTLE.braceDoes(asPercent(1 - BRACE.shelter)),
      "",
    ),
    mend("rig", "5", BATTLE.mendRig),
    mend("hull", "6", BATTLE.mendHull),
    // Being held comes first: nothing else that could be done would help.
    hooked ? { ...run, says: why.hooked } : run,
  ];
}

/** What is in the way of leaving. */
function whyStay(you: Shown): string {
  const { why } = BATTLE;
  if (you.moves === 0) return why.slow;
  if (!atEdge(you.at)) return why.middle;
  return facesOut(you) ? why.spent : why.inward;
}

/** What could be fired from somewhere the ship hasn't gone yet. Whatever wouldn't bear is left out. */
export function oddsFrom(game: Game, scene: Scene, way: Reach): string {
  const aboard = weaponsOf(game.ship);
  const only = aboard.length === 1;
  const fires = aboard.flatMap((by) => {
    const odds = shotOdds(game, 0, targetOf(scene), "rig", way, by);
    if (!odds) return [];
    const says = only ? BATTLE.shots : BATTLE.fires[by];
    return [says(odds.shots, asPercent(odds.chance))];
  });
  return `${BATTLE.from}: ${fires.join(", ") || BATTLE.noShot}`;
}

/** Somewhere the player is thinking of sailing to. */
export interface Plan {
  place: Place;
  way: Reach;
  /** Settled on the hex, and now choosing which way to point. */
  pinned: boolean;
}

/** What there is to say about a plan. Shots from there are no use to a crew that has done its bit. */
export function planLines(game: Game, scene: Scene, { way, pinned }: Plan): string[] {
  const sail =
    way.path.length === 0
      ? BATTLE.stay
      : BATTLE.sailHere(BATTLE.cost(way.cost), BATTLE.facings[way.facing]);
  const fires = scene.fighters[0]?.acted ? [] : [oddsFrom(game, scene, way)];
  return [sail, ...(pinned ? [BATTLE.chooseFacing] : []), ...fires];
}

/** The map in words: where the other ship is, how both are pointing, and the wind. */
export function lookAround(scene: Scene): string {
  const { ship, them, wind } = BATTLE.around;
  const you = scene.fighters[0] as Shown;
  const foe = scene.fighters[targetOf(scene)] as Shown;
  const facing = (to: Facing) => BATTLE.facings[to];
  return [
    ship(facing(you.facing)),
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
  game.battle?.stage === "fight" ? reachOf(game, 0) : [];
