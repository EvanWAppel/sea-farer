import { rules as r, UNITED, words as w } from "../../content/seas/the-united-words";
import { DISC, TICKS_PER_SECOND } from "../../content/tuning";
import type { Game, GameEvent } from "../state";

export const facts = (g: Game) => g.seas[UNITED]?.facts;
const key = (g: Game) => `sub:${g.called}`;
export const hasSub = (g: Game) => facts(g)?.[key(g)] === true;
export const log = (text: string): GameEvent => ({ type: "claim-log", text });
export function buySub(g: Game, state: Game["seas"][string]["facts"]) {
  state[key(g)] = true;
  return [log(w.bought)];
}
export function clear(g: Game) {
  const state = facts(g);
  if (!state) return;
  for (const k of [
    "dive",
    "x",
    "y",
    "angle",
    "helm",
    "power",
    "firedShot",
    "surface",
    "find",
    "hit",
  ])
    delete state[k];
}
export function lostSub(g: Game) {
  const state = facts(g);
  if (!state || !hasSub(g)) return;
  delete state[key(g)];
  state.lost = true;
  clear(g);
}
export function diver(g: Game) {
  const state = facts(g);
  if (state?.dive === undefined) return;
  return {
    x: Number(state.x),
    y: Number(state.y),
    angle: Number(state.angle),
    power: Number(state.power),
    air: Math.max(0, r.air - (g.tick - Number(state.dive)) / TICKS_PER_SECOND),
    loaded: !state.firedShot,
  };
}
export function validDive(g: Game) {
  const sub = diver(g),
    state = facts(g);
  return (
    !sub ||
    (state !== undefined &&
      hasSub(g) &&
      g.ship.anchored &&
      [state.x, state.y, state.angle, state.power, state.dive, sub.air].every(Number.isFinite) &&
      Math.hypot(sub.x, sub.y) < DISC.radius &&
      [-1, 0, 1].some((h) => h === state.helm) &&
      Number.isInteger(state.dive) &&
      Number(state.dive) >= 0 &&
      [0, 1, 2].includes(sub.power) &&
      sub.air <= r.air)
  );
}
