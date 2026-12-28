import { EVENT_IDS, EVENTS, type EventId } from "../content/events";
import { ANSWER_IDS } from "../content/hub";
import type { TaleChoice } from "../content/talk";
import { type Command, type Game, newGame, step } from "../sim/game";
import { pick, type Rng, seedRng } from "../sim/rng";
import { isHeld } from "../sim/state";
import { barToChoose } from "../sim/tales";
import { WANT } from "./campaign";
import { hear, newLandlord, rule } from "./empire";
import { DAY } from "./outlook";
import { costOf, prospects, worthOfCame } from "./worth";

/** What happens to somebody who plays for a long time, and what it is worth to them (T-902). */

/** Ways of answering a card. Only what can be paid for is looked at. */
const STYLES = {
  random: (choices: number[], _: (at: number) => TaleChoice, rng: Rng) => pick(rng, choices),
  /** Whatever is best if it goes badly. */
  safe: (choices: number[], of: (at: number) => TaleChoice) =>
    most(choices, (at) => prospects(of(at)).worst),
  /** Whatever is best if it goes well. */
  greedy: (choices: number[], of: (at: number) => TaleChoice) =>
    most(choices, (at) => prospects(of(at)).best),
};
export type Style = keyof typeof STYLES;

const most = (choices: number[], by: (at: number) => number): number =>
  choices.reduce((a, b) => (by(b) > by(a) ? b : a));

/** One card that came up. */
export interface Entry {
  id: EventId;
  day: number;
  /** In coin, after what it cost. */
  worth: number;
}

export interface Diary {
  seed: string;
  style: Style;
  days: number;
  entries: Entry[];
  /** Coin from everything sold, and what is left of it after paying for goods other than food. */
  sales: number;
  trade: number;
  islands: number;
}

/** Ticks between thoughts. */
const THINKS = 5;
/** Share of the time played before the hub is settled, which no bot gets around to by itself. */
const SETTLES = 0.75;

function answer(game: Game, id: EventId, style: Style, rng: Rng): Command {
  const of = (at: number) => EVENTS[id].choices[at] as TaleChoice;
  const can = EVENTS[id].choices.map((_, at) => at).filter((at) => !barToChoose(game, of(at)));
  return { type: "choose", choice: STYLES[style](can, of, rng) };
}

const isEvent = (id: string): id is EventId => EVENT_IDS.some((e) => e === id);

/** Play a planet for so many days, answering whatever comes up in one way. */
export function live(seed: string, style: Style, days: number, planet: number): Diary {
  const game = newGame(seed);
  const rng = seedRng(`answers:${seed}`);
  const me = newLandlord({ islands: 0, ways: [], builds: [] });
  const diary: Diary = { seed, style, days, entries: [], sales: 0, trade: 0, islands: 0 };
  while (game.tick < days * DAY) {
    if (game.ship.gear.includes("muskets")) me.want = WANT;
    if (game.tick > days * DAY * SETTLES && game.hub.stage !== "settled" && !isHeld(game)) {
      const answered = ANSWER_IDS[planet % ANSWER_IDS.length] ?? "keep";
      Object.assign(game.hub, { stage: "settled", answer: answered, settled: game.tick });
    }
    const { tale } = game;
    const orders = tale && isEvent(tale.id) ? [answer(game, tale.id, style, rng)] : rule(game, me);
    const events = step(game, orders);
    for (let i = 1; i < THINKS && !isHeld(game); i++) events.push(...step(game, []));
    hear(game, me, events);
    for (const e of events) {
      if (e.type === "sold") {
        diary.sales += e.coin;
        diary.trade += e.coin;
      }
      if (e.type === "bought" && e.good !== "provisions") diary.trade -= e.coin;
      if (e.type !== "told" || !isEvent(e.id)) continue;
      const cost = costOf(EVENTS[e.id].choices[e.choice] as TaleChoice);
      diary.entries.push({
        id: e.id,
        day: (game.told[e.id]?.at ?? 0) / DAY,
        worth: worthOfCame(e.came) - cost,
      });
    }
  }
  diary.islands = game.holdings.length;
  return diary;
}

/** What each event is a sort of, for the report. */
export const ALL = EVENT_IDS.map((id) => ({ id, at: EVENTS[id].at.join(", ") }));
