import type { AnswerId } from "../content/hub";
import { type Game, type GameEvent, type Hub, refuse } from "./state";

export const sealed = (): Hub => ({
  stage: "sealed",
  ready: 0,
  cleared: false,
  fight: null,
  tries: 0,
  answer: null,
  settled: null,
});

/** Open the hub, once the player controls enough of the planet. */
export function passHub(_game: Game): GameEvent[] {
  return [];
}

/** Go and see about the machine. */
export function goDown(_game: Game): GameEvent[] {
  return refuse("sealed");
}

/** A fight at the hub has ended, one way or another. */
export function settleHub(game: Game, _events: readonly GameEvent[]): GameEvent[] {
  game.hub.fight = null;
  return [];
}

export function answerMachine(_game: Game, _answer: AnswerId): GameEvent[] {
  return refuse("not-now");
}
