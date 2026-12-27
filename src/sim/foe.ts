import { BOARD, BRACE, FIELD, FOE, MOVE, MUSKETS, STRIKE } from "../content/battle";
import { HULLS } from "../content/hulls";
import { RIG } from "../content/tuning";
import {
  aheadCost,
  battleOf,
  bearing,
  canFlee,
  enemyOf,
  facesOut,
  fighterAt,
  isArmed,
  mendable,
  movesFor,
  type Place,
  type Pose,
  pathTo,
  placesFor,
  railOdds,
  type ShotOdds,
  shipOf,
  shotOdds,
  stillIn,
} from "./battle";
import { onMap } from "./field";
import {
  ahead,
  FACINGS,
  type Hex,
  hexDistance,
  hexesWithin,
  hexKey,
  hexPoint,
  isAbeam,
  turned,
} from "./hex";
import type { Ship } from "./sailing";
import type { Battle, BattleAct, Game } from "./state";
import { strengthOf } from "./strength";

/**
 * What the computer does with a ship. It weighs every place it can reach and everything it could do
 * there, by the same odds the player is shown, and knows nothing the player couldn't see. It rolls no
 * dice, so the same position always gets the same answer.
 */

/** Things to do that get a fight no nearer its end. */
const IDLE: ReadonlySet<BattleAct["do"]> = new Set(["brace", "mend", "end"]);

/** The next thing this fighter should do. Ask again after each act until it says to end the turn. */
export function chooseAct(game: Game, who: number): BattleAct {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const enemies = stillIn(battle, enemyOf(fighter.side));
  if (enemies.length === 0) return { do: "end" };
  const places = placesFor(battle, who, fighter);

  const running = isRunning(game, who);
  if (running && !fighter.acted) {
    if (canFlee(battle, who)) return { do: "flee" };
    const exit = places.find((p) => facesOut(p) && p.cost < fighter.moves);
    if (exit) return { do: "sail", path: pathTo(exit) };
  }

  const outlook = outlookFor(game, who, enemies);
  const near = (pose: Pose) =>
    enemies.some((i) => hexDistance(fighterAt(battle, i).at, pose.at) === 1);
  const toGo = coursesTo(battle, running ? facesOut : near);
  const eager = FOE.far * (1 + battle.round * FOE.restless);
  let best: { place: Place; act: BattleAct } | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const place of places) {
    const worth = running
      ? -FOE.hurry * toGo(place)
      : standing(battle, place, enemies) - eager * toGo(place);
    for (const act of actsAt(game, who, place, enemies)) {
      const idle = IDLE.has(act.do) && !running ? FOE.idle * battle.round : 0;
      const score = worth + outlook(place, act) - idle;
      // Better by a hair is a rounding error, and the first found is the cheapest to reach.
      if (score <= bestScore + 1e-9) continue;
      best = { place, act };
      bestScore = score;
    }
  }
  if (!best) throw new Error("even staying put is a choice");
  return best.place.by ? { do: "sail", path: pathTo(best.place) } : best.act;
}

/** Whether this ship would rather be elsewhere. */
function isRunning(game: Game, who: number): boolean {
  const battle = battleOf(game);
  const { side, boat } = fighterAt(battle, who);
  const strength = (of: number[]) =>
    of.reduce((sum, i) => sum + strengthOf(shipOf(game, fighterAt(battle, i))), 0);
  const kind = game.boats.find((b) => b.id === boat)?.kind ?? "pirate";
  return (
    strength(stillIn(battle, side)) < FOE.runs[kind] * strength(stillIn(battle, enemyOf(side)))
  );
}

/** Everything there is to do from a place, if the action isn't spent. Doing nothing is always one. */
function actsAt(game: Game, who: number, place: Pose, enemies: number[]): BattleAct[] {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const ship = shipOf(game, fighter);
  if (fighter.acted) return [{ do: "end" }];
  const acts: BattleAct[] = [{ do: "end" }, { do: "brace" }];
  if (mendable(ship, "rig") > 0) acts.push({ do: "mend", part: "rig" });
  for (const at of enemies) {
    const target = fighterAt(battle, at).at;
    const d = hexDistance(place.at, target);
    if (d === 1) acts.push({ do: "board", at });
    if (d <= MUSKETS.range && shotOdds(game, who, at, "crew", place))
      acts.push({ do: "fire", at, aim: "crew" }, { do: "fire", at, aim: "rig" });
  }
  return acts;
}

/** How good a place is to be, apart from what can be done there this turn. */
function standing(battle: Battle, place: Pose, enemies: number[]): number {
  const near = enemies
    .map((i) => fighterAt(battle, i).at)
    .reduce((a, b) => (hexDistance(place.at, b) < hexDistance(place.at, a) ? b : a));
  const line = hexPoint({ q: near.q - place.at.q, r: near.r - place.at.r });
  const wind = hexPoint(ahead({ q: 0, r: 0 }, battle.wind.to));
  const upwind = (line.x * wind.x + line.y * wind.y) / Math.sqrt(line.x ** 2 + line.y ** 2);
  return (
    FOE.upwind * upwind +
    (isAbeam(place.at, place.facing, near) ? FOE.abeam : 0) -
    (aheadCost(battle, place.facing) === null ? FOE.irons : 0)
  );
}

/** What is left of a ship, as far as the fight goes. Guesses run in fractions of a hand. */
interface Left {
  ship: Ship;
  hands: number;
  rig: number;
  /** Hands at which it gives up. */
  stops: number;
  /** Whether it is an enemy that would rather be elsewhere. */
  runs: boolean;
}

/**
 * How much fight is left in a ship. Twice the crew shoots twice as hard and lasts twice as long, so
 * numbers count double.
 */
function fightLeft({ ship, hands, rig, stops, runs }: Left): number {
  const life = Math.max(0, hands - stops);
  const sails = runs ? FOE.chase : FOE.rig;
  const whole = 1 - sails + (sails * rig) / RIG.max;
  return armsOf(ship) * HULLS[ship.kind].tough ** FOE.tough * hands * life * whole;
}

const armsOf = (ship: Ship) => (isArmed(ship) ? 1 : BOARD.unarmed);

/** Chance from 0 to 1 of winning from here, going by what is left on each side. */
const chanceOf = (ours: number, theirs: number) => (ours === 0 ? 0 : ours / (ours + theirs));

/** How likely this ship is to win if it acts from a given place, and then each enemy does its worst. */
function outlookFor(
  game: Game,
  who: number,
  enemies: number[],
): (place: Pose, act: BattleAct) => number {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const left = (i: number): Left => {
    const f = fighterAt(battle, i);
    const ship = shipOf(game, f);
    const stops = f.boat === null ? 0 : f.began * STRIKE.hands;
    const runs = i !== who && isRunning(game, i);
    return { ship, hands: ship.hands, rig: ship.rig, stops, runs };
  };
  const mine = left(who);
  const foes = enemies.map((i) => ({ i, ...left(i), threat: threatOf(game, i) }));

  const chance = (us: Left, them: Left[]) =>
    chanceOf(
      fightLeft(us),
      them.reduce((sum, f) => sum + fightLeft(f), 0),
    );

  /** The outlook once every enemy has replied. */
  const afterReplies = (at: Hex, braced: boolean, ours: Left, theirs: typeof foes): number => {
    let us = ours;
    let safe = 1;
    for (const foe of theirs) {
      // One that is running has other things on its mind.
      if (foe.runs || fightLeft(foe) === 0) continue;
      const { alongside, shots } = foe.threat(at);
      const hit = foe.hands * shots * (braced ? BRACE.shelter : 1) * MUSKETS.fells * FOE.fear;
      const shot = { ...us, hands: Math.max(0, us.hands - hit) };
      if (alongside) {
        const taken = railOdds(
          { ...foe.ship, hands: foe.hands },
          { ...us.ship, hands: us.hands },
          braced,
        );
        const held = { ...us, hands: us.hands * (1 - BOARD.winner) };
        const thrown = { ...foe, hands: foe.hands * (1 - BOARD.loser) };
        if ((1 - taken) * chance(held, [thrown]) < chance(shot, [foe])) {
          safe *= 1 - taken;
          us = held;
          continue;
        }
      }
      us = shot;
    }
    const away = theirs.some((f) => f.runs && fightLeft(f) > 0) ? FOE.away : 1;
    return safe * away * chance(us, theirs);
  };

  const swap = (at: number, change: Partial<Left>) =>
    foes.map((f) => (f.i === at ? { ...f, ...change } : f));

  return (place, act) => {
    const target = "at" in act ? foes.find((f) => f.i === act.at) : undefined;
    if (act.do === "mend")
      return afterReplies(
        place.at,
        false,
        { ...mine, rig: mine.rig + mendable(mine.ship, "rig") },
        foes,
      );
    if (!target) return afterReplies(place.at, act.do === "brace" || fighter.braced, mine, foes);
    if (act.do === "board") {
      const won = railOdds(mine.ship, target.ship, fighterAt(battle, target.i).braced);
      const held = { ...mine, hands: mine.hands * (1 - BOARD.winner) };
      const thrown = { ...mine, hands: mine.hands * (1 - BOARD.loser) };
      const taken = swap(target.i, { hands: 0 });
      const hurt = swap(target.i, { hands: target.hands * (1 - BOARD.winner) });
      return (
        won * afterReplies(place.at, false, held, taken) +
        (1 - won) * afterReplies(place.at, false, thrown, hurt)
      );
    }
    if (act.do !== "fire") throw new Error(`${act.do} has no target`);
    const { expect } = shotOdds(game, who, target.i, act.aim, place) as ShotOdds;
    const change =
      act.aim === "crew" ? { hands: target.hands - expect } : { rig: target.rig - expect };
    return afterReplies(place.at, false, mine, swap(target.i, change));
  };
}

interface Threat {
  /** Whether it could come alongside. */
  alongside: boolean;
  /** The best it could do with its muskets: the share of its crew that would hit. */
  shots: number;
}

/** What an enemy could do on its next turn to a ship left in a given hex. */
function threatOf(game: Game, enemy: number): (at: Hex) => Threat {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, enemy);
  const ship = shipOf(game, fighter);
  const most = movesFor(game, fighter);
  const poses = new Map<number, Pose[]>();
  for (const { at, facing } of placesFor(battle, enemy, { moves: most, most })) {
    const there = poses.get(hexKey(at));
    if (there) there.push({ at, facing });
    else poses.set(hexKey(at), [{ at, facing }]);
  }
  const known = new Map<number, Threat>();
  return (at) => {
    const before = known.get(hexKey(at));
    if (before) return before;
    const threat = { alongside: false, shots: 0 };
    for (const there of poses.values()) {
      const from = there[0] as Pose;
      const d = hexDistance(from.at, at);
      if (d === 0 || d > MUSKETS.range) continue;
      if (d === 1) threat.alongside = true;
      if (!isArmed(ship)) continue;
      const pose = there.find((p) => isAbeam(p.at, p.facing, at)) ?? from;
      const shot = bearing(battle, ship.hands, pose, at, false);
      if (shot) threat.shots = Math.max(threat.shots, (shot.shots / ship.hands) * shot.chance);
    }
    known.set(hexKey(at), threat);
    return threat;
  };
}

const WIDE = 2 * FIELD.radius + 1;
const placeOf = ({ q, r }: Hex): number => (q + FIELD.radius) * WIDE + r + FIELD.radius;
const poseOf = ({ at, facing }: Pose): number => placeOf(at) * 6 + facing;

/** Every pose on the map, and the one a hex astern of it, worked out once: this is asked for often. */
const POSES: readonly Pose[] = hexesWithin(FIELD.radius).flatMap((at) =>
  FACINGS.map((facing) => ({ at, facing })),
);
const ASTERN: readonly number[] = POSES.reduce<number[]>((all, { at, facing }) => {
  const behind = ahead(at, turned(facing, 3));
  all[poseOf({ at, facing })] = onMap(behind) ? poseOf({ at: behind, facing }) : -1;
  return all;
}, []);

/** How much movement it takes to get from any pose to one that will do, worked out backward. */
function coursesTo(battle: Battle, willDo: (pose: Pose) => boolean): (pose: Pose) => number {
  const costs: number[] = new Array(WIDE * WIDE * 6).fill(Number.POSITIVE_INFINITY);
  const land = new Set(battle.land.map(placeOf));
  const sailing = FACINGS.map((facing) => aheadCost(battle, facing) ?? FOE.oars);
  const byCost: number[][] = [];
  const reach = (pose: number, cost: number) => {
    if (cost >= (costs[pose] as number) || land.has(Math.floor(pose / 6))) return;
    costs[pose] = cost;
    byCost[cost] ??= [];
    byCost[cost]?.push(pose);
  };
  for (const pose of POSES) if (willDo(pose)) reach(poseOf(pose), 0);
  for (let cost = 0; cost < byCost.length; cost++)
    for (const pose of byCost[cost] ?? []) {
      if (costs[pose] !== cost) continue;
      const facing = pose % 6;
      const astern = ASTERN[pose] as number;
      reach(pose - facing + ((facing + 1) % 6), cost + MOVE.turn);
      reach(pose - facing + ((facing + 5) % 6), cost + MOVE.turn);
      if (astern >= 0) reach(astern, cost + (sailing[facing] as number));
    }
  return (pose) => Math.min(costs[poseOf(pose)] as number, FOE.oars * WIDE);
}
