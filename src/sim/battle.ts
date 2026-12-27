import type { Goods } from "../content/goods";
import type { Facing, Hex } from "./hex";
import type { Ship } from "./sailing";
import {
  type Aim,
  type Battle,
  type BattleAct,
  boatById,
  type Fighter,
  type Game,
  type GameEvent,
  type Side,
  type Spoils,
  type Step,
} from "./state";

const unbuilt = (): never => {
  throw new Error("T-303 to T-308 are not built yet");
};

/** The real ship behind a fighter. */
export function shipOf(game: Game, fighter: Fighter): Ship {
  return fighter.boat === null ? game.ship : boatById(game, fighter.boat).ship;
}

/** Turn a meeting, or a refusal to have one, into a fight on the sea around the two ships. */
export function startBattle(_game: Game, _boat: number, _first: Side): GameEvent[] {
  return unbuilt();
}

/** Somewhere a fighter can get to this turn, and the cheapest way there. */
export interface Reach {
  at: Hex;
  facing: Facing;
  cost: number;
  path: Step[];
}

/** Everywhere this fighter can still get to, including where it is, once for each facing. */
export function reachOf(_game: Game, _who: number): Reach[] {
  return unbuilt();
}

export interface ShotOdds {
  /** Muskets that bear. */
  shots: number;
  /** Chance that each one hits. */
  chance: number;
  /** Rig or hands the target loses on average. */
  expect: number;
}

/** What firing would do, from where `who` is or from `from`. Null if nothing bears. */
export function shotOdds(
  _game: Game,
  _who: number,
  _at: number,
  _aim: Aim,
  _from?: Pick<Fighter, "at" | "facing">,
): ShotOdds | null {
  return unbuilt();
}

/** Chance of taking the other ship by boarding, or null if it isn't alongside. */
export function boardOdds(_game: Game, _who: number, _at: number): number | null {
  return unbuilt();
}

/** Whether the ship is at the edge of the map with the movement and the action left to leave. */
export function canFlee(_battle: Battle, _who: number): boolean {
  return unbuilt();
}

/** Carry out one act of the player's. Ending the turn also plays the other side's whole turn. */
export function fight(_game: Game, _act: BattleAct): GameEvent[] {
  return unbuilt();
}

/** What the player may choose to do with the beaten ship, and the room there would be for cargo. */
export function spoilsRoom(_game: Game, _choose: Spoils): number {
  return unbuilt();
}

export function takeSpoils(_game: Game, _choose: Spoils, _take: Partial<Goods>): GameEvent[] {
  return unbuilt();
}
