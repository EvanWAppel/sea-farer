import { GOODS, type Good } from "../content/goods";
import type { Outcome, TaleChoice } from "../content/talk";
import type { Came } from "../sim/state";

/** Roughly what one of each comes to in coin, for weighing cards against each other. */
export const WORTH = {
  hull: 0.5,
  rig: 0.4,
  hands: 12,
  view: 5,
  loyalty: 3,
  goodwill: 1.5,
  stability: 1.5,
  gadget: 100,
  trade: -30,
  charts: 25,
} as const;

const goodsWorth = (goods: Outcome["goods"] = {}): number =>
  Object.entries(goods).reduce((sum, [good, n]) => sum + n * GOODS[good as Good].value, 0);

/** What an outcome comes to in coin. */
export function worthOf(gives: Outcome = {}): number {
  const { goods, coin = 0, view = {} } = gives;
  const views = Object.entries(view).reduce((n, [who, by]) => n + by * (who === "all" ? 4 : 1), 0);
  const points = (["hull", "rig", "hands", "loyalty", "goodwill", "stability"] as const).reduce(
    (sum, what) => sum + (gives[what] ?? 0) * WORTH[what],
    0,
  );
  return (
    goodsWorth(goods) +
    coin +
    points +
    views * WORTH.view +
    (gives.gadget ? WORTH.gadget : 0) +
    (gives.trade ? WORTH.trade : 0) +
    (gives.charts ? WORTH.charts : 0)
  );
}

/** What really came of one, the same way. There may have been no room, or nothing to lose. */
export function worthOfCame({ trade, gadget, charts, ...came }: Came): number {
  return (
    worthOf(came) +
    (trade ? WORTH.trade : 0) +
    (gadget ? WORTH.gadget : 0) +
    (charts ? WORTH.charts : 0)
  );
}

export const costOf = ({ costs }: TaleChoice): number =>
  goodsWorth(costs?.goods) + (costs?.coin ?? 0);

/** What a choice comes to if it goes as well as it can, as badly, and on average. */
export function prospects(choice: TaleChoice): { best: number; worst: number; mean: number } {
  const cost = costOf(choice);
  const usual = worthOf(choice.gives) - cost;
  if (!choice.or) return { best: usual, worst: usual, mean: usual };
  const other = worthOf(choice.or.gives) - cost;
  const { chance } = choice.or;
  return {
    best: Math.max(usual, other),
    worst: Math.min(usual, other),
    mean: usual * (1 - chance) + other * chance,
  };
}
