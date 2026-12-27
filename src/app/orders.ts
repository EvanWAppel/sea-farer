import { BRACE, MEND, MUSKETS } from "../content/battle";
import { BATTLE } from "../content/fight-words";
import { HULLS } from "../content/hulls";
import { boardOdds, canFlee, type Reach, reachOf, type ShotOdds, shotOdds } from "../sim/battle";
import { type Facing, type Hex, hexDistance, turned } from "../sim/hex";
import type { Ship } from "../sim/sailing";
import type { Aim, BattleAct, Game, Part, Step } from "../sim/state";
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
  const cost = ({ at }: Place) =>
    level
      ? Math.abs(across(at) - across(from)) + Math.abs(at.r - from.r) * 100
      : Math.abs(at.r - from.r) * 100 + Math.abs(across(at) - across(from));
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

export type OrderId = "rig" | "crew" | "board" | "brace" | "mend-rig" | "mend-hull" | "run";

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
  const loses = aim === "rig" ? `${Math.round(expect)}%` : expect.toFixed(1);
  return `${BATTLE.shots(shots, asPercent(chance))}, ${BATTLE.loses(loses)}`;
}

/** How much one action of mending would do. */
export function mendBy(ship: Pick<Ship, "kind" | "hands" | Part>, part: Part): number {
  const by = (ship.hands * MEND.perHand) / HULLS[ship.kind].tough;
  return Math.max(0, Math.min(by, MEND.upTo - ship[part]));
}

/** Everything that uses up the turn's action, whether or not it can be done now, and running away. */
export function ordersFor(game: Game, scene: Scene): Order[] {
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
    const armed = ship.gear.includes("muskets");
    const odds = armed ? shotOdds(game, 0, at, aim) : null;
    const not = !armed ? why.unarmed : away > MUSKETS.range ? why.far : why.blocked;
    const act: BattleAct = { do: "fire", at, aim };
    return order(aim, key, BATTLE[aim], act, odds && saysShot(aim, odds), not);
  };
  const mend = (part: Part, key: string, name: string) => {
    const by = Math.round(mendBy(ship, part));
    const says = by > 0 ? BATTLE.mends(by) : null;
    return order(`mend-${part}`, key, name, { do: "mend", part }, says, why.mended);
  };
  const board = boardOdds(game, 0, at);
  const flee = canFlee(battle, 0);
  return [
    fire("rig", "1"),
    fire("crew", "2"),
    order(
      "board",
      "3",
      BATTLE.board,
      { do: "board", at },
      board === null ? null : BATTLE.boardOdds(asPercent(board)),
      why.apart,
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
    order(
      "run",
      "7",
      BATTLE.run,
      { do: "flee" },
      flee ? BATTLE.runDoes : null,
      you.moves === 0 ? why.slow : why.middle,
    ),
  ];
}

/** What each kind of shot would do from somewhere the ship hasn't gone yet. */
export function oddsFrom(game: Game, scene: Scene, way: Reach): string {
  const at = targetOf(scene);
  const shot = (aim: Aim) => shotOdds(game, 0, at, aim, way);
  const [rig, crew] = [shot("rig"), shot("crew")];
  if (!rig || !crew) return `${BATTLE.from}: ${BATTLE.noShot}`;
  const { shots, chance } = rig;
  return `${BATTLE.from}: ${BATTLE.shots(shots, asPercent(chance))}`;
}

export const reachNow = (game: Game): Reach[] =>
  game.battle?.stage === "fight" ? reachOf(game, 0) : [];
