import { EVENTS, type EventId, type Happening } from "../content/events";
import { FITTINGS } from "../content/fittings";
import type { Goods } from "../content/goods";
import type { PowerId } from "../content/powers";
import {
  MARKS,
  type Mark,
  type MarkId,
  type Outcome,
  TALE_WORDS,
  TALES,
  type TaleChoice,
} from "../content/tales";
import { TRADES } from "../content/trades";
import { markOn } from "../sim/landmarks";
import type { Ship } from "../sim/sailing";
import type { Came, Game, GameEvent, TaleId } from "../sim/state";
import { barToChoose, wayOut } from "../sim/tales";
import { worksOf } from "./drives";
import { asPercent } from "./orders";
import { shortOf } from "./powers";
import { listed, listGoods } from "./words";

/** A card, as the page shows it: the choices on it, or once one is made, what came of it. */
export interface Card {
  title: string;
  /** What the chart says beside the place, if it is about one. */
  note: string | null;
  text: string;
  choices: CardChoice[];
  /** The choice that does nothing, as a place in the list, if there is one. */
  out: number | null;
}

export interface CardChoice {
  says: string;
  /** What it costs, what it gives if the card lets on, and its chances. */
  about: string;
  can: boolean;
}

export type Told = Extract<GameEvent, { type: "told" }>;

export function cardOf(game: Game, id: TaleId): Card {
  const place: Mark | null = id in MARKS ? markOn(game.world, id as MarkId) : null;
  const tale = place ?? TALES[id];
  const { title, text, choices } = tale;
  const out = wayOut(tale);
  return {
    title,
    note: place?.note ?? null,
    text: named(game, id, text),
    choices: choices.map((choice: TaleChoice, i) => ({
      says: choice.says,
      about: place && i === out ? TALE_WORDS.once : aboutChoice(game, choice),
      can: barToChoose(game, choice) === null,
    })),
    out,
  };
}

/** Whoever and whatever a card is about, by what its words call them. */
const NAMES: Record<string, (game: Game, id: EventId) => string | undefined> = {
  ship: ({ called }) => called,
  works: ({ ship }) => worksOf(ship),
  captain: ({ captains }) => captains[0]?.name,
  hand: ({ people }, id) => {
    const { when }: Happening = EVENTS[id];
    return people.find((p) => p.role === when?.role)?.name;
  },
};

/** Words with every name put in. An event only happens where there is somebody for each. */
function named(game: Game, id: TaleId, words: string): string {
  return words.replace(/\{(\w+)\}/g, (_, who: string) => {
    const name = NAMES[who]?.(game, id as EventId);
    if (name === undefined) throw new Error(`there is no ${who} for ${id}`);
    return name;
  });
}

const purse = (goods: Partial<Goods> = {}, coin = 0): string =>
  listed([listGoods(goods), coin > 0 ? TALE_WORDS.coin(coin) : ""].filter((s) => s !== ""));

function aboutChoice(game: Game, choice: TaleChoice): string {
  const { costs, gives, or, promised } = choice;
  const says: string[] = [];
  if (costs) says.push(TALE_WORDS.costs(purse(costs.goods, costs.coin)));
  if (barToChoose(game, choice)) says.push(TALE_WORDS.short);
  if (gives && promised) says.push(TALE_WORDS.gives(offered(game, gives)));
  if (or) says.push(TALE_WORDS.chance(asPercent(or.chance)));
  return says.join(" ");
}

/** What an outcome would give. Only good news is promised. */
function offered({ ship }: Game, { goods, coin, hull, rig, hands, charts }: Outcome): string {
  const { offers } = TALE_WORDS;
  const extras = [
    purse(goods, coin),
    hull ? offers.hull : "",
    rig ? offers.rig[worksOf(ship)] : "",
    hands ? offers.hands(hands) : "",
    charts ? offers.charts : "",
  ];
  return listed(extras.filter((s) => s !== ""));
}

/** What was said when the choice was made. */
export function afterOf(game: Game, { id, choice, other }: Told): string {
  const chosen: TaleChoice | undefined = (
    id in MARKS ? markOn(game.world, id as MarkId) : TALES[id]
  ).choices[choice];
  const after = other ? chosen?.or?.after : chosen?.after;
  if (after === undefined) throw new Error(`nothing was said about choice ${choice} of ${id}`);
  return named(game, id, after);
}

/** What really came of a choice, a line for each thing, for a ship that goes by this. */
export function cameLines(came: Came, ship: Pick<Ship, "drive">): string[] {
  const W = TALE_WORDS;
  const goods = Object.entries(came.goods) as [keyof Goods, number][];
  const some = (sign: 1 | -1) =>
    purse(
      Object.fromEntries(goods.map(([good, n]) => [good, Math.max(0, n * sign)])),
      Math.max(0, came.coin * sign),
    );
  const crew = (sign: 1 | -1) => (came.hands * sign > 0 ? W.hands(came.hands * sign) : "");
  const all = (sign: 1 | -1) => listed([some(sign), crew(sign)].filter((s) => s !== ""));
  const way = (n: number) => (n > 0 ? "up" : "down");
  const lines = [
    all(1) && W.got(all(1)),
    all(-1) && W.lost(all(-1)),
    came.hull !== 0 && W.hull[way(came.hull)],
    came.rig !== 0 && W.rig[worksOf(ship)][way(came.rig)],
    ...viewLines(came.view),
    came.loyalty !== 0 && W.loyalty[way(came.loyalty)],
    Boolean(came.goodwill) && W.goodwill[way(came.goodwill as number)],
    Boolean(came.stability) && W.stability[way(came.stability as number)],
    came.gadget !== undefined && (came.gadget ? W.gadget(FITTINGS[came.gadget].name) : W.noGadget),
    came.trade !== undefined && (came.trade ? W.trade(TRADES[came.trade].name) : W.noTrade),
    came.charts !== undefined && (came.charts > 0 ? W.charts(came.charts) : W.noCharts),
    Object.keys(came.left).length > 0 && W.left(listGoods(came.left)),
    came.unberthed > 0 && W.berths(came.unberthed),
  ];
  return lines.filter((line): line is string => typeof line === "string" && line !== "");
}

/** Who thinks better of the player, and who worse. */
function viewLines(view: Came["view"]): string[] {
  const minds = Object.entries(view) as [PowerId | "all", number][];
  return ([1, -1] as const).flatMap((sign) => {
    const who = minds
      .filter(([, by]) => by * sign > 0)
      .map(([id]) => (id === "all" ? TALE_WORDS.everybody : shortOf(id)));
    return who.length === 0 ? [] : [TALE_WORDS.view[sign > 0 ? "up" : "down"](listed(who))];
  });
}
