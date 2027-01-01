import type { Goods } from "../content/goods";
import { BUILDINGS } from "../content/holdings";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { LEVELS } from "../content/levels";
import { givePassage } from "../sim/deep-passage";
import { levelOf } from "../sim/experience";
import { type Game, newGame, step } from "../sim/game";
import { type GameEvent, isHeld } from "../sim/state";
import { newBot, think } from "./bot";
import { WANT } from "./campaign";
import { hear, newLandlord, rule } from "./empire";
import { newHunter } from "./hunt";
import { type Ambition, canPay, DAY, entries } from "./outlook";

/** How fast the player's level climbs, next to the coin for what each level opens (T-1207). */

export { HULLS };

export const PLAYERS = ["trader", "fighter", "claimer"] as const;
export type Player = (typeof PLAYERS)[number];

const TRADES: Ambition = { islands: 0, ways: [], builds: [], trades: true };

/** A day that something came, and the experience there was by then. */
export interface When {
  day: number;
  xp: number;
}

export interface Climb {
  seed: string;
  player: Player;
  /** When each level was reached, from the second, and null for those that never were. */
  levels: (When | null)[];
  /** When it could first have paid for what each hull is built of, whether or not it was let. */
  money: Record<HullId, When | null>;
  /** When it first had one, however it came by it. */
  had: Record<HullId, When | null>;
  /** The same with a shipyard to build it in, for those that home alone can't. */
  yard: Record<HullId, When | null>;
  /** The experience it had on each of `days`. */
  xp: number[];
  refused: string[];
}

const THINK_TICKS = 5;
const none = () => Object.fromEntries(HULL_IDS.map((id) => [id, null])) as Climb["money"];

/** Play one planet up to the last of these days. `from` is another table of levels to play it by. */
export function climb(
  seed: string,
  player: Player,
  days: readonly number[],
  from?: readonly number[],
): Climb {
  const usual = [...LEVELS.from];
  if (from) Object.assign(LEVELS.from, from);
  const game = newGame(seed);
  givePassage(game);
  const play = playerOf(player);
  const report: Climb = {
    ...{ seed, player, levels: LEVELS.from.slice(1).map(() => null), money: none(), had: none() },
    ...{ yard: none(), xp: [], refused: [] },
  };
  for (const day of days) {
    while (game.tick < day * DAY) {
      const events = play(game);
      for (const e of events) if (e.type === "refused") report.refused.push(e.why);
      watch(game, report);
    }
    report.xp.push(game.xp);
  }
  Object.assign(LEVELS.from, usual);
  return report;
}

/** One thought of the player's, and the time until the next. */
function playerOf(player: Player): (game: Game) => GameEvent[] {
  const pass = (game: Game, orders: Parameters<typeof step>[1]): GameEvent[] => {
    const events = step(game, orders);
    for (let i = 1; i < THINK_TICKS && !isHeld(game); i++) events.push(...step(game, []));
    return events;
  };
  if (player === "fighter") {
    const bot = { ...newBot(["muskets"]), hunter: newHunter() };
    return (game) => pass(game, think(game, bot));
  }
  const me = newLandlord(player === "trader" ? TRADES : WANT);
  return (game) => {
    const events = pass(game, rule(game, me));
    hear(game, me, events);
    return events;
  };
}

const withYard = (needs: Partial<Goods>): Partial<Goods> => {
  const all = { ...needs };
  for (const [good, n] of entries(BUILDINGS.yard.needs)) all[good] = (all[good] ?? 0) + n;
  return all;
};

/** Write down whatever there is for the first time. */
function watch(game: Game, { levels, money, had, yard }: Climb): void {
  const now: When = { day: game.tick / DAY, xp: game.xp };
  for (let level = 2; level <= levelOf(game); level++) levels[level - 2] ??= now;
  for (const id of HULL_IDS) {
    const { needs, home } = HULLS[id];
    if (!money[id] && canPay(game, needs)) money[id] = now;
    if (!yard[id] && canPay(game, home ? needs : withYard(needs))) yard[id] = now;
    if (game.ship.kind === id) had[id] ??= now;
  }
}
