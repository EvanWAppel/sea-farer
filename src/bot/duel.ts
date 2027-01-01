import type { BoatKind } from "../content/boats";
import type { Gear } from "../content/goods";
import { CONTEST } from "../content/hub";
import { HULLS, type HullId } from "../content/hulls";
import { DISC, HULL, RIG } from "../content/tuning";
import { boardOdds, fight, reachOf, shotOdds, startBattle } from "../sim/battle";
import { noGoods } from "../sim/cargo";
import { clearWaterNear } from "../sim/field";
import { chooseAct } from "../sim/foe";
import { newGame } from "../sim/game";
import { polar, TAU } from "../sim/geometry";
import { hexDistance } from "../sim/hex";
import { goDown, hubIsland, sealed } from "../sim/hub";
import { meet as meetPower } from "../sim/powers";
import { int, next, pick, range, seedRng } from "../sim/rng";
import type { Ship } from "../sim/sailing";
import type { BattleAct, BattleNote, Boat, Captain, Game, GameEvent, Side } from "../sim/state";
import { strengthOf } from "../sim/strength";
import { coastRadius } from "../sim/world";

/** A ship to send into a fight. */
export interface Fit {
  hull: HullId;
  hands: number;
  unarmed?: boolean;
  /** What is fitted, if it isn't just muskets. */
  gear?: Gear[];
  /** Condition of the hull and the sails, if they aren't whole. */
  condition?: number;
  rig?: number;
  /** What sort of boat it is, for the other side. A pirate if not said. */
  kind?: BoatKind;
}

const gearOf = ({ unarmed, gear }: Fit): Gear[] => (unarmed ? [] : [...(gear ?? ["muskets"])]);

/** How strong the game thinks a ship is, before it is put to the test. */
export const strengthFor = (fit: Fit): number =>
  strengthOf({
    kind: fit.hull,
    hands: fit.hands,
    gear: gearOf(fit),
    hull: fit.condition ?? HULL.max,
    rig: fit.rig ?? RIG.max,
  });

/** A way of fighting. */
export type Style = (game: Game, who: number) => BattleAct;

export interface Result {
  winner: Side | null;
  how: "struck" | "boarded" | "sunk" | "fled" | "tended" | "unfinished";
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
  const at = polar(next(rng) * TAU, (DISC.radius - DISC.duel) * Math.sqrt(next(rng)));
  // A cutter takes up as much room as a skiff does here, so that old results can be compared.
  const wide = ({ hull }: Fit) => Math.max(HULLS.cutter.radius, HULLS[hull].radius);
  const here = clearWaterNear(game.world, at, wide(you));
  const there = clearWaterNear(game.world, here, wide(them), 200, next(rng) * TAU);
  Object.assign(game, {
    rng,
    battle: null,
    meeting: null,
    trades: [],
    people: [],
    perks: [],
    captains: [],
    tick: int(rng, 0, 500_000),
  });
  const refit = (from: Ship, fit: Fit, place: typeof here): Ship => ({
    ...from,
    ...place,
    kind: fit.hull,
    hands: fit.hands,
    heading: range(rng, 0, TAU),
    hull: fit.condition ?? HULL.max,
    rig: fit.rig ?? RIG.max,
    gear: gearOf(fit),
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
  const winner = over.how === "lost" || over.how === "fled" ? "them" : "you";
  const notes = events.flatMap((e) => (e.type === "battle" ? [e.note] : []));
  const taken = notes.some((n) => n.what === "boarded" && n.won);
  const sunk = notes.some((n) => n.what === "sank");
  const how =
    over.how === "tended"
      ? over.how
      : over.how.endsWith("fled")
        ? "fled"
        : sunk
          ? "sunk"
          : taken
            ? "boarded"
            : "struck";
  const began = winner === "you" ? you.hands : them.hands;
  return { winner, how, rounds, lost: lossesOf(notes, winner === "you" ? 0 : 1) / began };
}

/** Hands a fighter lost, added up from what was reported. */
function lossesOf(notes: BattleNote[], who: number): number {
  let lost = 0;
  for (const note of notes) {
    if (note.what === "fired" && note.at === who)
      lost += note.aim === "crew" ? note.lost : (note.felled ?? 0);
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
  "all at the hull": (game, who) =>
    goAndDo(game, who, (p) => shotOdds(game, who, foeOf(who), "hull", p, "guns")?.expect ?? 0, {
      do: "fire",
      at: foeOf(who),
      aim: "hull",
      by: "guns",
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

// ---- With company

/**
 * Several a side, all thinking. The player's own ship is the first of theirs, and the others have
 * captains. `style` plays the player's side.
 */
export function melee(
  game: Game,
  seed: string,
  yours: readonly Fit[],
  theirs: readonly Fit[],
  first: Side,
  style: Style = chooseAct,
): Result {
  const [you, ...captains] = yours as [Fit, ...Fit[]];
  const [them, ...pack] = theirs as [Fit, ...Fit[]];
  meet(game, seed, you, them);
  const foe = game.boats[0] as Boat;
  game.captains = captains.map((fit, i) => captainOf(i + 1, shipFor(fit, game.ship), game.home));
  game.boats.push(
    ...pack.map((fit, i) => ({ ...foe, id: 2 + i, ship: shipFor(fit, foe.ship), lead: foe.id })),
    ...game.captains.map(({ id }) => {
      const boat = {
        ...foe,
        id: 10 + id,
        ship: shipFor(captains[id - 1] as Fit, game.ship),
        captain: id,
      };
      return { ...boat, kind: "patrol" as const };
    }),
  );
  const events = startBattle(game, foe.id, first);
  const [joined] = events;
  if (joined?.type !== "battle-joined" || joined.ships.length !== yours.length + theirs.length)
    throw new Error("somebody stayed away");
  return resultOf(events, fightOn(game, events, style), you, them);
}

/** See a fight through to the end, and say how many rounds it took. */
function fightOn(game: Game, events: GameEvent[], style: Style): number {
  let rounds = 1;
  while (game.battle?.stage === "fight" && rounds <= MOST_ROUNDS) {
    rounds = game.battle.round;
    events.push(...fight(game, style(game, game.battle.turn)));
  }
  return rounds;
}

/** Whoever comes along is where the one they came with is. Being near is all that counts. */
const shipFor = (fit: Fit, by: Ship): Ship => ({
  ...by,
  kind: fit.hull,
  hands: fit.hands,
  hull: fit.condition ?? HULL.max,
  rig: fit.rig ?? RIG.max,
  gear: gearOf(fit),
  hold: noGoods(),
});

/** The player's ships go down to the hub, and meet whoever is waiting there: a power's best, or the machine. */
export function descend(
  game: Game,
  seed: string,
  yours: readonly Fit[],
  what: "rivals" | "machine",
  style: Style = chooseAct,
): Result {
  const [you, ...captains] = yours as [Fit, ...Fit[]];
  meet(game, seed, you, you);
  const rng = seedRng(`${seed}:hub`);
  const way = next(rng) * TAU;
  const at = polar(way, coastRadius(hubIsland(game), way) + 80);
  Object.assign(game.ship, { ...at, anchored: true });
  game.captains = captains.map((fit, i) => captainOf(i + 1, shipFor(fit, game.ship), game.home));
  game.boats = game.captains.map(({ id, called, ship }) => {
    const like = { bound: null, mood: "sailing" as const, coin: 0, shy: 0 };
    return { ...like, id, kind: "patrol" as const, name: called, ship: { ...ship }, captain: id };
  });
  const cleared = what === "machine";
  // Who comes depends on how often it has been tried, so that is what makes them different.
  game.hub = { ...sealed(), stage: "open", cleared, tries: int(rng, 0, 1e6) };
  Object.assign(game, { nextBoat: 10, domains: game.domains.map((d) => ({ ...d, strength: 1 })) });
  const favoured = pick(rng, game.domains);
  favoured.strength = 1000;
  if (!cleared) meetPower(game, favoured.by);
  const events = goDown(game);
  const against = cleared ? CONTEST.wardens[yours.length - 1]?.many : yours.length;
  const sides = (["you", "them"] as const).map(
    (side) => game.battle?.fighters.filter((f) => f.side === side).length,
  );
  if (sides[0] !== yours.length || sides[1] !== against || game.hub.fight !== what)
    throw new Error("somebody stayed away");
  const [first] = game.boats.filter((b) => b.captain === undefined);
  const them = { hull: "skiff" as const, hands: first?.ship.hands ?? 1 };
  return resultOf(events, fightOn(game, events, style), you, them);
}

const captainOf = (id: number, ship: Ship, island: number): Captain => ({
  id,
  name: `Captain ${id}`,
  habit: "early",
  loyalty: 60,
  owed: 0,
  called: `Company ${id}`,
  ship,
  island,
  leg: null,
  ready: 0,
  order: { kind: "escort" },
  offer: null,
});
