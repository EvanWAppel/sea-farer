import type { BoatKind } from "../content/boats";
import type { HullId } from "../content/hulls";
import { DISC, HULL, RIG } from "../content/tuning";
import { boardOdds, fight, reachOf, shotOdds, startBattle } from "../sim/battle";
import { noGoods } from "../sim/cargo";
import { clearWaterNear } from "../sim/field";
import { chooseAct } from "../sim/foe";
import { newGame } from "../sim/game";
import { polar, TAU } from "../sim/geometry";
import { hexDistance } from "../sim/hex";
import { int, next, range, seedRng } from "../sim/rng";
import type { Ship } from "../sim/sailing";
import type { BattleAct, BattleNote, Game, GameEvent, Side } from "../sim/state";

/** A ship to send into a fight. */
export interface Fit {
  hull: HullId;
  hands: number;
  unarmed?: boolean;
  /** Condition of the sails, if they aren't whole. */
  rig?: number;
  /** What sort of boat it is, for the other side. A pirate if not said. */
  kind?: BoatKind;
}

/** A way of fighting. */
export type Style = (game: Game, who: number) => BattleAct;

export interface Result {
  winner: Side | null;
  how: "struck" | "boarded" | "fled" | "unfinished";
  rounds: number;
  /** Share of its crew the winner lost. */
  lost: number;
}

/** Somewhere for fights to happen. One planet does for any number of them. */
export const planet = (seed: string): Game => newGame(seed);

/** A fight longer than this is counted as going nowhere. */
const MOST_ROUNDS = 60;

/** Fight one battle somewhere on the planet, chosen by the seed. The game is used up and reusable. */
export function duel(
  game: Game,
  seed: string,
  you: Fit,
  them: Fit,
  first: Side,
  style: Style = chooseAct,
): Result {
  meet(game, seed, you, them);
  const events = startBattle(game, 1, first);
  let rounds = 1;
  while (game.battle?.stage === "fight" && rounds <= MOST_ROUNDS) {
    rounds = game.battle.round;
    events.push(...fight(game, style(game, game.battle.turn)));
  }
  return resultOf(events, rounds, you, them);
}

/** Put two ships near each other at a random place, time and heading. */
function meet(game: Game, seed: string, you: Fit, them: Fit): void {
  const rng = seedRng(seed);
  const at = polar(next(rng) * TAU, DISC.radius * 0.85 * Math.sqrt(next(rng)));
  const here = clearWaterNear(game.world, at, 16);
  const there = clearWaterNear(game.world, here, 16, 200, next(rng) * TAU);
  Object.assign(game, { rng, battle: null, meeting: null, trades: [], tick: int(rng, 0, 500_000) });
  const refit = (from: Ship, fit: Fit, place: typeof here): Ship => ({
    ...from,
    ...place,
    kind: fit.hull,
    hands: fit.hands,
    heading: range(rng, 0, TAU),
    hull: HULL.max,
    rig: fit.rig ?? RIG.max,
    gear: fit.unarmed ? [] : ["muskets"],
    hold: noGoods(),
  });
  const ship = refit(game.ship, them, there);
  game.ship = refit(game.ship, you, here);
  const kind = them.kind ?? "pirate";
  game.boats = [{ id: 1, kind, name: "Foe", ship, coin: 0, bound: null, mood: "sailing", shy: 0 }];
}

function resultOf(events: GameEvent[], rounds: number, you: Fit, them: Fit): Result {
  const over = events.find((e) => e.type === "battle-over");
  if (!over) return { winner: null, how: "unfinished", rounds, lost: 0 };
  const winner = over.how === "won" || over.how === "they-fled" ? "you" : "them";
  const notes = events.flatMap((e) => (e.type === "battle" ? [e.note] : []));
  const taken = notes.some((n) => n.what === "boarded" && n.won);
  const how = over.how.endsWith("fled") ? "fled" : taken ? "boarded" : "struck";
  const began = winner === "you" ? you.hands : them.hands;
  return { winner, how, rounds, lost: lossesOf(notes, winner === "you" ? 0 : 1) / began };
}

/** Hands a fighter lost, added up from what was reported. */
function lossesOf(notes: BattleNote[], who: number): number {
  let lost = 0;
  for (const note of notes) {
    if (note.what === "fired" && note.aim === "crew" && note.at === who) lost += note.lost;
    if (note.what === "boarded") lost += note.who === who ? note.lost : note.felled;
  }
  return lost;
}

/** The enemy of whoever is asking, in a fight of one against one. */
const foeOf = (who: number) => 1 - who;

/** Go where the action is worth most, or failing that as near as possible, and do it. */
function goAndDo(
  game: Game,
  who: number,
  worth: (from: ReturnType<typeof reachOf>[number]) => number,
  act: BattleAct,
): BattleAct {
  const battle = game.battle as NonNullable<Game["battle"]>;
  const target = battle.fighters[foeOf(who)]?.at as { q: number; r: number };
  if (battle.fighters[who]?.acted) return { do: "end" };
  let best = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const place of reachOf(game, who)) {
    const score = worth(place) * 1000 - hexDistance(place.at, target) - place.cost / 1000;
    if (score <= bestScore) continue;
    best = place;
    bestScore = score;
  }
  if (best && best.path.length > 0) return { do: "sail", path: best.path };
  return best && worth(best) > 0 ? act : { do: "end" };
}

/** Simple ways of fighting, to check that none of them beats thinking about it. */
export const STYLES = {
  thinking: chooseAct,
  "all at the crew": (game, who) =>
    goAndDo(game, who, (p) => shotOdds(game, who, foeOf(who), "crew", p)?.expect ?? 0, {
      do: "fire",
      at: foeOf(who),
      aim: "crew",
    }),
  "all at the sails": (game, who) =>
    goAndDo(game, who, (p) => shotOdds(game, who, foeOf(who), "rig", p)?.expect ?? 0, {
      do: "fire",
      at: foeOf(who),
      aim: "rig",
    }),
  "always boarding": (game, who) => {
    const foe = foeOf(who);
    if (boardOdds(game, who, foe) !== null && !game.battle?.fighters[who]?.acted)
      return { do: "board", at: foe };
    return goAndDo(game, who, () => 0, { do: "end" });
  },
} as const satisfies Record<string, Style>;

export type StyleName = keyof typeof STYLES;

/** One line of the report: a pairing, and how many of its fights to run. */
export interface Pairing {
  you: Fit;
  them: Fit;
  first: Side;
  style: StyleName;
}

/** Fight the same pairing many times, on the same planet but all over it. */
export function duels(
  game: Game,
  name: string,
  pairing: Pairing,
  from: number,
  to: number,
): Result[] {
  const { you, them, first, style } = pairing;
  return Array.from({ length: to - from }, (_, i) =>
    duel(game, `${name}-${from + i}`, you, them, first, STYLES[style]),
  );
}
