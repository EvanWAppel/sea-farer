import { BOARD, BRACE, FIELD, FOE, MOVE, MUSKETS, STRIKE, WEAPONS } from "../content/battle";
import { HULLS } from "../content/hulls";
import { rules as blue } from "../content/seas/blue-murder-words";
import { RIG } from "../content/tuning";
import {
  aheadCost,
  battleOf,
  bearing,
  canBoard,
  canFlee,
  enemyOf,
  facesOut,
  fighterAt,
  isBuilt,
  isHooked,
  mendedBy,
  movesFor,
  type Party,
  type Place,
  type Pose,
  partyOf,
  pathTo,
  perHit,
  placesFor,
  railOdds,
  type Shot,
  stillIn,
  volleyBetween,
} from "./battle";
import { gunsServed } from "./guns";
import {
  ahead,
  FACINGS,
  type Hex,
  hexDistance,
  hexesWithin,
  hexKey,
  hexPoint,
  isAbeam,
  isAhead,
  onMap,
  turned,
} from "./hex";
import type { Ship } from "./sailing";
import { painted, seeingBlue } from "./seas/blue-effects";
import type { Battle, BattleAct, Game, Weapon } from "./state";
import { strengthOf } from "./strength";
import { awayFrom, canTend } from "./works";

/**
 * What the computer does with a ship. It weighs every place it can reach and everything it could do
 * there, by the same odds the player is shown, and knows nothing the player couldn't see. It rolls no
 * dice, so the same position always gets the same answer.
 */

/** Things to do that get a fight no nearer its end. */
const IDLE: ReadonlySet<BattleAct["do"]> = new Set(["brace", "mend", "end"]);

type Option =
  | Exclude<BattleAct, { do: "aim" | "fire" }>
  | { do: "fire"; at: number; aim: "ship" | "rig"; shots: Shot[] };

/** The next thing this fighter should do. Ask again after each act until it says to end the turn. */
export function chooseAct(game: Game, who: number): BattleAct {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, who);
  const enemies = stillIn(battle, enemyOf(fighter.side));
  if (enemies.length === 0) return { do: "end" };
  const places = placesFor(game, who, fighter);

  const running = isRunning(game, who);
  if (running && canFlee(game, who)) return { do: "flee" };

  const us = leftOf(game, who, false);
  const foes = enemies.map((i) => leftOf(game, i, isRunning(game, i)));
  const friends = stillIn(battle, fighter.side)
    .filter((i) => i !== who)
    .map((i) => leftOf(game, i, false));
  const outlook = outlookFor(game, us, friends, foes);
  const wayOut = (pose: Pose) => facesOut(pose) && !isHooked(game, fighter.side, pose.at);
  const inPlace = placeFor(battle, us, foes);
  const toGo = coursesTo(battle, us.ship, running ? wayOut : inPlace);
  const eager = FOE.far * (1 + battle.round * FOE.restless);
  let best: { place: Place; act: BattleAct } | null = null;
  let bestScore = Number.NEGATIVE_INFINITY;
  for (const place of places) {
    const worth = running
      ? -FOE.hurry * toGo(place)
      : standing(battle, us.ship, place, enemies) - eager * toGo(place);
    for (const act of actsAt(battle, us, foes, place)) {
      const idle = IDLE.has(act.do) && !running ? FOE.idle * battle.round : 0;
      const score = worth + outlook(place, act) - idle;
      // Better by a hair is a rounding error, and the first found is the cheapest to reach.
      if (score <= bestScore + 1e-9) continue;
      best = { place, act };
      bestScore = score;
    }
  }
  if (!best) throw new Error("even staying put is a choice");
  if (best.place.by) return { do: "sail", path: pathTo(best.place) };
  const { act } = best;
  return act.do === "fire" ? { do: "fire", at: act.at, aim: act.aim } : act;
}

/**
 * Whether this ship would rather be elsewhere: its side is much the weaker, or whoever it came with
 * is beaten. The player's side has no such choice, as the fight is lost with the player's ship.
 */
function isRunning(game: Game, who: number): boolean {
  const battle = battleOf(game);
  const { side, boat } = fighterAt(battle, who);
  const strength = (of: number[]) =>
    of.reduce((sum, i) => {
      const fighter = fighterAt(battle, i);
      const { ship, effects } = partyOf(game, fighter);
      return sum + (isBuilt(game, fighter) ? strengthOf(ship) : strengthOf(ship, effects));
    }, 0);
  const kind = game.boats.find((b) => b.id === boat)?.kind ?? "pirate";
  if (kind === "warden" || (side === "you" && seeingBlue(game))) return false;
  const hull = partyOf(game, fighterAt(battle, who)).ship.kind;
  const fear =
    side === "them" && painted(game) && ["skiff", "cutter", "sloop"].includes(hull)
      ? blue.nerve
      : 1;
  if (side === "them" && fighterAt(battle, 1).out !== null) return true;
  return (
    strength(stillIn(battle, side)) <
    FOE.runs[kind] * fear * strength(stillIn(battle, enemyOf(side)))
  );
}

/** The poses a ship makes for: where it fights best from, unless there is a machine to see to. */
function placeFor(battle: Battle, us: Left, foes: readonly Left[]): (pose: Pose) => boolean {
  const { works } = battle;
  if (!works) return (pose) => isInPlace(battle, us, foes, pose);
  if (!us.built) return ({ at }) => awayFrom(works, at) === 0;
  // A warden keeps by the machine, with its side to whoever is nearest to it.
  const near = foes
    .map(({ i }) => fighterAt(battle, i).at)
    .reduce((a, b) => (hexDistance(works.at, b) < hexDistance(works.at, a) ? b : a));
  return ({ at, facing }) => awayFrom(works, at) <= FOE.leash && isAbeam(at, facing, near);
}

/** Whether a ship here is where it fights best from: side on for guns, near enough to board for hands. */
function isInPlace(battle: Battle, us: Left, foes: readonly Left[], { at, facing }: Pose): boolean {
  return foes.some((foe) => {
    const target = fighterAt(battle, foe.i).at;
    if (byHand(us, foe) >= byGun(us, foe)) return canBoard(battle, us.ship, at, target);
    return hexDistance(at, target) <= FOE.broadside && isAbeam(at, facing, target);
  });
}

/** Everything there is to do from a place, if the action isn't spent. Doing nothing is always one. */
function actsAt(battle: Battle, us: Left, foes: readonly Left[], place: Pose): Option[] {
  if (fighterAt(battle, us.i).acted) return [{ do: "end" }];
  const acts: Option[] = [{ do: "end" }, { do: "brace" }];
  for (const part of ["rig", "hull"] as const)
    if (mendedBy(us, part) > 0) acts.push({ do: "mend", part });
  const { side } = fighterAt(battle, us.i);
  if (battle.works && canTend(battle.works, { side, at: place.at })) acts.push({ do: "tend" });
  for (const foe of foes) {
    const { i: at, built } = foe;
    const target = fighterAt(battle, at).at;
    if (!built && !us.built && canBoard(battle, us.ship, place.at, target))
      acts.push({ do: "board", at });
    if (fighterAt(battle, us.i).target === "hold") continue;
    for (const aim of ["ship", "rig"] as const) {
      const shots = volleyBetween(battle, us, foe, fighterAt(battle, at), aim, place);
      if (shots.length) acts.push({ do: "fire", at, aim, shots });
    }
  }
  return acts;
}

/** How good a place is to be, apart from what can be done there this turn. */
function standing(battle: Battle, ship: Ship, place: Pose, enemies: number[]): number {
  const near = enemies
    .map((i) => fighterAt(battle, i).at)
    .reduce((a, b) => (hexDistance(place.at, b) < hexDistance(place.at, a) ? b : a));
  const line = hexPoint({ q: near.q - place.at.q, r: near.r - place.at.r });
  const wind = hexPoint(ahead({ q: 0, r: 0 }, battle.wind.to));
  const upwind = (line.x * wind.x + line.y * wind.y) / Math.sqrt(line.x ** 2 + line.y ** 2);
  return (
    FOE.upwind * upwind +
    (isAbeam(place.at, place.facing, near) ? FOE.abeam : 0) -
    (aheadCost(battle, place.facing, ship) === null ? FOE.irons : 0)
  );
}

/** What is left of a ship, as far as the fight goes. Guesses run in fractions of a hand. */
interface Left extends Party, Build {
  i: number;
  hands: number;
  hull: number;
  rig: number;
  /** Hands at which it gives up. */
  stops: number;
  /** Whether it is an enemy that would rather be elsewhere. */
  runs: boolean;
  /** Whether nobody is aboard: it can't be boarded, and doesn't board. */
  built: boolean;
  /** Whether its side has lost once it is: true of the player's own ship, as the player's side knows. */
  leads: boolean;
}

function leftOf(game: Game, i: number, runs: boolean): Left {
  const fighter = fighterAt(battleOf(game), i);
  const party = partyOf(game, fighter);
  const { hands, hull, rig } = party.ship;
  const stops = fighter.boat === null ? 0 : fighter.began * STRIKE.hands;
  return {
    ...party,
    ...buildOf(party),
    i,
    hands,
    hull,
    rig,
    stops,
    runs,
    built: isBuilt(game, fighter),
    leads: fighter.boat === null,
  };
}

/** What a ship does and stands that no turn of the fight changes, worked out once: it is asked for often. */
interface Build {
  arms: number;
  served: Record<"guns" | "chaser", number>;
  /** Hull lost to each hit. */
  holes: Record<"guns" | "chaser", number>;
  tough: number;
}

function buildOf(party: Party): Build {
  const both = (f: (by: "guns" | "chaser") => number) => ({ guns: f("guns"), chaser: f("chaser") });
  return {
    arms: party.ship.gear.includes("muskets") ? 1 : BOARD.unarmed,
    served: both((by) => gunsServed(party.ship, by)),
    holes: both((by) => perHit(party, by, "hull")),
    tough: HULLS[party.ship.kind].tough ** FOE.tough,
  };
}

const isDone = ({ hands, hull, stops }: Left) => hands <= stops || hull <= 0;

/** The share of what holds a ship together that one round of the other's hands takes away, */
const byHand = (us: Left, them: Left): number =>
  (us.arms * us.hands * MUSKETS.fells * them.effects.fells) / (them.hands - them.stops);

/** and that one round of its guns does. A crew without muskets is better boarded than sunk. */
function byGun(us: Left, them: Left): number {
  const guns = us.served.guns * them.holes.guns;
  const chaser = us.served.chaser * them.holes.chaser;
  return (them.arms * Math.max(guns, chaser) * (us.hands / us.ship.hands)) / them.hull;
}

/** How fast one ship is beating another, going whichever way is quicker. Muskets are no use on a warden. */
const pace = (us: Left, them: Left): number =>
  Math.max(byHand(us, them), byGun(us, them), them.built ? FOE.hopeless : 0);

/** How well a ship can keep doing it, by its size and its sails. */
function bearingUp({ tough, rig, runs }: Left): number {
  const sails = runs ? FOE.chase : FOE.rig;
  const whole = 1 - sails + (sails * rig) / RIG.max;
  return tough * whole;
}

/**
 * What it costs one side to beat the other, as a share of all it has, if it goes for them one at a
 * time: each does harm until it is gone, so first the ones that do most for the time they take.
 */
function costOf(them: readonly Left[], us: readonly Left[]): number {
  let doing = 0;
  const each = them.map((foe) => {
    let speed = 0;
    let lasts = 0;
    for (const one of us) {
      speed += pace(one, foe);
      lasts += bearingUp(one) / pace(foe, one);
    }
    doing += 1 / lasts;
    return { takes: bearingUp(foe) / speed, harm: 1 / lasts };
  });
  if (each.length > 1) each.sort((a, b) => a.takes / a.harm - b.takes / b.harm);
  let cost = 0;
  for (const { takes, harm } of each) {
    // Its own harm fades as it is beaten, so half of it on the whole.
    cost += takes * (doing - harm / 2);
    doing -= harm;
  }
  return cost;
}

/**
 * Chance from 0 to 1 that one side wins from here, by which is beating the other faster. Twice the
 * crew shoots twice as hard and lasts twice as long, so numbers count double.
 */
function chance(ours: readonly Left[], theirs: readonly Left[]): number {
  if (ours.some((s) => s.leads && isDone(s))) return 0;
  const us = ours.filter((s) => !isDone(s));
  const them = theirs.filter((s) => !isDone(s));
  if (us.length === 0) return 0;
  if (them.length === 0) return 1;
  return 1 / (1 + Math.sqrt(costOf(them, us) / costOf(us, them)));
}

/**
 * The same, where there is a machine to see to: the player's side can win by the work as well, if it
 * lasts for as many rounds as there are left of it.
 */
function chanceBelow(ours: readonly Left[], theirs: readonly Left[], left: number): number {
  if (ours.some((s) => s.leads && isDone(s))) return 0;
  if (left <= 0) return 1;
  const us = ours.filter((s) => !isDone(s));
  const them = theirs.filter((s) => !isDone(s));
  if (us.length === 0) return 0;
  if (them.length === 0) return 1;
  const lasts = us.reduce(
    (sum, one) => sum + bearingUp(one) / them.reduce((all, foe) => all + pace(foe, one), 0),
    0,
  );
  const work = 1 / (1 + (left / us.length / lasts) ** 2);
  return 1 - (1 - chance(us, them)) * (1 - work);
}

/** How likely its side is to win if this ship acts from a given place, and then each enemy does its worst. */
function outlookFor(
  game: Game,
  mine: Left,
  friends: readonly Left[],
  enemies: readonly Left[],
): (place: Pose, act: Option) => number {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, mine.i);
  const { works } = battle;
  const left = works ? works.needs - works.done : 0;
  const odds = (ours: readonly Left[], theirs: readonly Left[], done: number): number => {
    if (!works) return chance(ours, theirs);
    if (fighter.side === "you") return chanceBelow(ours, theirs, left - done);
    return 1 - chanceBelow(theirs, ours, left);
  };
  const foes = enemies.map((foe) => {
    const threat = threatOf(game, foe);
    // One that could go for any of several ships won't always go for this one.
    const others = friends.filter(({ i }) => isThreat(threat(fighterAt(battle, i).at)));
    return { ...foe, threat, share: 1 / (1 + others.length) };
  });

  /** The outlook once every enemy has replied. */
  const afterReplies = (
    at: Hex,
    braced: boolean,
    ours: Left,
    theirs: typeof foes,
    done = 0,
  ): number => {
    let us = ours;
    let safe = 1;
    for (const foe of theirs) {
      // One that is running has other things on its mind.
      if (foe.runs || isDone(foe)) continue;
      const { alongside, muskets, guns, chaser } = foe.threat(at);
      const lands =
        (braced ? BRACE.shelter : 1) * FOE.fear * foe.effects.aim * us.effects.dodge * foe.share;
      const hit = foe.hands * muskets * lands * MUSKETS.fells * us.effects.fells;
      const fired: Left = { ...us, hands: Math.max(0, us.hands - hit) };
      let shot = fired;
      let worst = chance([shot], [foe]);
      for (const [by, share] of [
        ["guns", guns],
        ["chaser", chaser],
      ] as const) {
        if (share === 0) continue;
        const hits = gunsServed(foe.ship, by) * share * lands * (foe.hands / foe.ship.hands);
        // Side guns share the full broadside. Only the forward muskets can join a chaser.
        const together =
          by === "guns" ? fired : { ...us, hands: Math.max(0, us.hands - hit * MUSKETS.ends) };
        const holed = afterHits(together, by, hits);
        const left = chance([holed], [foe]);
        if (left >= worst) continue;
        worst = left;
        shot = holed;
      }
      if (alongside) {
        const taken =
          foe.share *
          railOdds(
            { ...foe.ship, hands: foe.hands },
            { ...us.ship, hands: us.hands },
            braced,
            us.effects,
          );
        const held = { ...us, hands: us.hands * (1 - BOARD.winner * us.effects.fells) };
        const thrown = { ...foe, hands: foe.hands * (1 - BOARD.loser * foe.effects.fells) };
        if ((1 - taken) * chance([held], [thrown]) < worst) {
          safe *= 1 - taken;
          us = held;
          continue;
        }
      }
      us = shot;
    }
    // With hooks in it, one that is running isn't.
    const loose = theirs.some((f) => f.runs && !isDone(f) && !isHeld(battle, mine, at, f));
    const away = loose ? FOE.away : 1;
    // Taken, it is no more use to the others, who go on without it.
    const goesOn = safe < 1 && friends.length > 0 && !us.leads;
    const without = goesOn ? (1 - safe) * odds(friends, theirs, done) : 0;
    return away * (safe * odds([us, ...friends], theirs, done) + without);
  };

  const swap = (at: number, change: Partial<Left>) =>
    foes.map((f) => (f.i === at ? { ...f, ...change } : f));

  return (place, act) => {
    const target = "at" in act ? foes.find((f) => f.i === act.at) : undefined;
    if (act.do === "mend") {
      const mended = { ...mine, [act.part]: mine[act.part] + mendedBy(mine, act.part) };
      return afterReplies(place.at, false, mended, foes);
    }
    if (!target) {
      const braced = act.do === "brace" || fighter.braced;
      return afterReplies(place.at, braced, mine, foes, act.do === "tend" ? 1 : 0);
    }
    if (act.do === "board") {
      const { braced } = fighterAt(battle, target.i);
      const won = railOdds(mine.ship, target.ship, braced, target.effects);
      const after = (left: Left, share: number) => left.hands * (1 - share * left.effects.fells);
      const held = { ...mine, hands: after(mine, BOARD.winner) };
      const thrown = { ...mine, hands: after(mine, BOARD.loser) };
      const taken = swap(target.i, { hands: 0 });
      const hurt = swap(target.i, { hands: after(target, BOARD.winner) });
      return (
        won * afterReplies(place.at, false, held, taken) +
        (1 - won) * afterReplies(place.at, false, thrown, hurt)
      );
    }
    if (act.do !== "fire") throw new Error(`${act.do} has no target`);
    let change = target;
    for (const shot of act.shots) {
      change =
        shot.aim === "crew"
          ? { ...change, hands: change.hands - shot.expect }
          : shot.aim === "rig"
            ? { ...change, rig: Math.max(0, change.rig - shot.expect) }
            : afterHits(change, shot.by, shot.shots * shot.chance);
    }
    return afterReplies(place.at, false, mine, swap(target.i, change));
  };
}

/** What is left of a ship after this many shots into its hull. */
function afterHits<T extends Left>(left: T, by: Weapon, hits: number): T {
  return {
    ...left,
    hull: left.hull - hits * perHit(left, by, "hull"),
    hands: left.hands - hits * WEAPONS[by].fells * left.effects.fells,
  };
}

const isHeld = (battle: Battle, us: Left, at: Hex, foe: Left): boolean =>
  us.ship.gear.includes("grapnels") && hexDistance(at, fighterAt(battle, foe.i).at) === 1;

interface Threat {
  /** Whether it could board. */
  alongside: boolean;
  /** The best it could do with each weapon: the share of its crew, or its guns, that would hit. */
  muskets: number;
  guns: number;
  chaser: number;
}

const isThreat = ({ alongside, muskets, guns, chaser }: Threat): boolean =>
  alongside || muskets + guns + chaser > 0;

/** What an enemy could do on its next turn to a ship left in a given hex. */
function threatOf(game: Game, { i, ship, built }: Left): (at: Hex) => Threat {
  const battle = battleOf(game);
  const fighter = fighterAt(battle, i);
  const most = movesFor(game, fighter);
  const armed = (["muskets", "guns", "chaser"] as const).filter((by) => ship.gear.includes(by));
  const range = Math.max(MUSKETS.range, ...armed.map((by) => WEAPONS[by].range));
  const poses = new Map<number, Pose[]>();
  for (const { at, facing } of placesFor(game, i, { moves: most, most })) {
    const there = poses.get(hexKey(at));
    if (there) there.push({ at, facing });
    else poses.set(hexKey(at), [{ at, facing }]);
  }
  const known = new Map<number, Threat>();
  return (at) => {
    const before = known.get(hexKey(at));
    if (before) return before;
    const threat = { alongside: false, muskets: 0, guns: 0, chaser: 0 };
    for (const there of poses.values()) {
      const from = there[0] as Pose;
      const d = hexDistance(from.at, at);
      if (d === 0 || d > range) continue;
      if (!built && canBoard(battle, ship, from.at, at)) threat.alongside = true;
      const abeam = there.find((p) => isAbeam(p.at, p.facing, at));
      for (const by of armed) {
        const pose =
          by === "chaser" ? there.find((p) => isAhead(p.at, p.facing, at)) : (abeam ?? from);
        const shot = pose && bearing(battle, ship, by, pose, at, false);
        if (!shot) continue;
        const all = by === "muskets" ? ship.hands : gunsServed(ship, by);
        threat[by] = Math.max(threat[by], (shot.shots / all) * shot.chance);
      }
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

/** How much movement it takes a ship to get from any pose to one that will do, worked out backward. */
function coursesTo(
  battle: Battle,
  ship: Ship,
  willDo: (pose: Pose) => boolean,
): (pose: Pose) => number {
  const costs: number[] = new Array(WIDE * WIDE * 6).fill(Number.POSITIVE_INFINITY);
  // Ships that have struck stay where they are. Everybody else will have moved by the time it matters.
  const hulks = battle.fighters.filter((f) => f.out === "struck").map((f) => f.at);
  const inTheWay = new Set([...battle.land, ...hulks].map(placeOf));
  const sailing = FACINGS.map((facing) => aheadCost(battle, facing, ship) ?? FOE.oars);
  const byCost: number[][] = [];
  const reach = (pose: number, cost: number) => {
    if (cost >= (costs[pose] as number) || inTheWay.has(Math.floor(pose / 6))) return;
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
