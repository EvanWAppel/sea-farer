import { DEEP, type Giver, PILOTS } from "../content/deep";
import type { Game } from "./state";
export const givers = Object.keys(PILOTS) as Giver[];

/** Sea records give the date. Remember the order as each arrives, even on a stopped clock. */
export function blessings(g: Pick<Game, "seas" | "deep">): readonly Giver[] {
  const { order } = g.deep;
  const more = givers.filter((k) => g.seas[k]?.facts.blessing === true && !order.includes(k));
  if (!more.length) return order;
  return [...order, ...more.sort((a, b) => (g.seas[a]?.settled ?? 0) - (g.seas[b]?.settled ?? 0))];
}
export function deepPilot(g: Game) {
  const fourth = blessings(g)[DEEP.count - 1];
  return fourth && PILOTS[fourth];
}
