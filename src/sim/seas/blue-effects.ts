import { rules as r, SEA } from "../../content/seas/blue-murder-words";
import type { Effects } from "../../content/trades";
import { dayOf, type Game } from "../state";

export const painted = (g: Game, called = g.called) =>
  g.seas?.[SEA]?.facts[`paint:${called}`] === true;
export const holiday = (g: Game) => g.seas?.[SEA]?.facts.end === "holiday";
export const grumble = (g: Game, by: number) => (by < 0 && holiday(g) ? by * r.grumble : by);
export const dayOff = (g: Game) => holiday(g) && dayOf(g) % r.week === 0;
export const closed = (g: Game, id: number) =>
  dayOff(g) && (id === g.home || g.holdings.some((h) => h.island === id));
export const ferry = (g: Game, id: number) => g.seas?.[SEA]?.facts.ferry === id;
export const seeingBlue = (g: Game) => g.seas?.[SEA]?.facts.end === "beaten";
export const rested = (g: Game, mod: Effects) => {
  if (holiday(g)) {
    mod.mends += r.mends;
    mod.repair *= r.repair;
    mod.needs *= r.needs;
  }
  return mod;
};
