import { ANSWERS, type AnswerId, CONTEST, WIN } from "../content/hub";
import { WARDENS } from "../content/hub-words";
import { HULLS } from "../content/hulls";
import type { PowerId } from "../content/powers";
import type { Effects } from "../content/trades";
import { startBattle } from "./battle";
import { type Build, classFor, fitOut, match } from "./boats";
import { noGoods } from "./cargo";
import { type Foe, withPlayer } from "./company";
import { callTruce, isGone, mightOf, sway } from "./dealings";
import { powerOf } from "./powers";
import { metAt } from "./raids";
import { findPart } from "./refits";
import { controlled } from "./regions";
import { type Rng, seedRng } from "./rng";
import type { Ship } from "./sailing";
import {
  type Boat,
  type Game,
  type GameEvent,
  type Hub,
  type Refusal,
  refuse,
  ticksIn,
} from "./state";
import { isArmed, strengthNow, strengthOf } from "./strength";
import { effectsAboard, effectsOf } from "./trades";
import { atCoast, type Island } from "./world";

/** The hub: how it opens, who is in the way, and what the machine is told (M8). */

export const sealed = (): Hub => ({
  stage: "sealed",
  ready: 0,
  cleared: false,
  fight: null,
  tries: 0,
  answer: null,
  settled: null,
});

/** The island in the middle, with the machine under it. */
export function hubIsland({ world }: Pick<Game, "world">): Island {
  const island = world.islands.find((i) => world.regions[i.region]?.ring === "hub");
  if (!island) throw new Error("a planet needs a middle");
  return island;
}

/** How many regions the player controls. */
export const regionsHeld = (game: Game): number => controlled(game).filter(Boolean).length;

/** Whether a power would mind the player going down there. */
const minds = (game: Game, id: PowerId): boolean =>
  !isGone(game, id) &&
  powerOf(game, id).terms.kind !== "unaware" &&
  powerOf(game, id).terms.kind !== "pact";

/** Every power that would, and minds that it is open. */
export const whoMinds = (game: Game): PowerId[] =>
  game.powers.map((p) => p.id).filter((id) => minds(game, id));

/**
 * Open the hub, once the player controls enough of the planet, and after it is settled, pay for the
 * supervision, over the `days` that end now.
 */
export function passHub(game: Game, days: number): GameEvent[] {
  const { hub } = game;
  if (hub.answer === "keep") game.coin += ANSWERS.keep.coin * paydays(game, days);
  if (hub.stage !== "sealed" || regionsHeld(game) < WIN.regions) return [];
  // When it opened is kept for as long as it takes somebody to hear of it.
  Object.assign(hub, { stage: "open", ready: game.tick });
  const alarmed = whoMinds(game);
  // Each for its own reasons. Nobody thinks better of the player for upsetting somebody else.
  for (const id of alarmed) sway(game, id, CONTEST.alarm);
  return [{ type: "hub-open", alarmed }];
}

/** How many whole days since it was settled have come round over the `days` that end now. */
function paydays({ hub, tick }: Game, days: number): number {
  const day = ticksIn(1);
  const since = tick - (hub.settled as number);
  return Math.floor(since / day) - Math.max(0, Math.floor((since - Math.round(days * day)) / day));
}

/** Whoever is between the player and the machine now. */
export interface Waiting {
  what: "rivals" | "machine";
  /** Whose ships they are, if they are anybody's. */
  power: PowerId | null;
  ships: Build[];
  /** How strong each of the player's is, in the same order. */
  yours: number[];
}

/** The strongest power that would send somebody to stop the player, if any would. */
function rival(game: Game): PowerId | null {
  const might = (id: PowerId) => mightOf(game, id);
  const [first] = whoMinds(game).sort((a, b) => might(b) - might(a));
  return first ?? null;
}

/** Whoever is sent first, for asking who would be with the player against them. */
const leadOf = (game: Game): Foe => ({
  id: game.nextBoat,
  kind: "patrol",
  ship: meetingPlace(game),
});

/** The captains who would go down with the player now. */
export const withYouBelow = (game: Game): Boat[] => withPlayer(game, leadOf(game));

/** Chance has no part in who it is, so they are there to be looked at. */
function muster(game: Game): { waiting: Waiting; rng: Rng } {
  const { seed, hub } = game;
  const power = hub.cleared ? null : rival(game);
  const what = power ? "rivals" : "machine";
  const rng = seedRng(`hub:${seed}:${what}:${hub.tries}`);
  const { cls, gadgets } = classFor(power ? "patrol" : "warden", power, "hard");
  const captains = withYouBelow(game).map((b) => b.ship);
  const yours = power
    ? [strengthNow(game), ...captains.map((ship) => strengthOf(ship))]
    : [strengthBelow(game.ship, effectsOf(game)), ...captains.map((ship) => strengthBelow(ship))];
  const ships = power
    ? yours.map((mine) => match(rng, cls, "hard", CONTEST.rivals, mine, gadgets))
    : builtFor(yours).map(({ each, all }) => match(rng, cls, "hard", each, all, 0));
  return { waiting: { what, power, ships, yours }, rng };
}

/** How strong a ship is to the machine, which goes by what it is built for and not only by who is in it. */
function strengthBelow(ship: Ship, effects: Effects = effectsAboard(ship)): number {
  const hands = Math.max(ship.hands, HULLS[ship.kind].maxHands * CONTEST.crewed);
  return strengthOf({ ...ship, hands }, effects) * effects.hurt ** -CONTEST.plate;
}

/** What wardens there are for these: how strong each is, next to all of the player's ships together. */
function builtFor(yours: readonly number[]) {
  const wardens = CONTEST.wardens[yours.length - 1];
  if (!wardens) throw new Error(`${yours.length} ships are too many to go down`);
  const all = yours.reduce((a, b) => a + b, 0);
  return Array.from({ length: wardens.many }, () => ({ each: wardens.each, all }));
}

/** All of them in one place, so that nobody who happens to be passing is nearer than they are. */
const meetingPlace = (game: Game) => metAt(game, hubIsland(game).id, game.ship.kind);

/** Who would be met by going down now. The same as whoever then is, as long as nothing changes. */
export const whoWaits = (game: Game): Waiting => muster(game).waiting;

/** Why the player can't go down, or null if nothing is in the way but whoever is waiting. */
export function barDown(game: Game): Refusal | null {
  const { hub, ship, tick } = game;
  if (hub.stage === "sealed") return "sealed";
  if (hub.stage !== "open") return "not-now";
  if (tick < hub.ready) return "too-soon";
  if (!ship.anchored || !atCoast(hubIsland(game), ship)) return "too-far";
  return isArmed(ship) ? null : "unarmed";
}

/** Go and see about the machine. There are people in the way first, and then there is the machine. */
export function goDown(game: Game): GameEvent[] {
  const bar = barDown(game);
  if (bar) return refuse(bar);
  const { hub } = game;
  const { waiting, rng } = muster(game);
  const boats = waiting.ships.map((build, i) => send(game, waiting, build, i, rng));
  hub.tries++;
  hub.fight = waiting.what;
  const [lead] = boats as [Boat, ...Boat[]];
  return startBattle(game, lead.id, "you", waiting.what === "machine");
}

/** One of whoever is waiting, with nothing aboard that anybody would come back for. */
function send(game: Game, waiting: Waiting, build: Build, i: number, rng: Rng): Boat {
  const { power } = waiting;
  const at = meetingPlace(game);
  const boat = fitOut(game, rng, power ? "patrol" : "warden", "hard", build, at);
  Object.assign(boat, { coin: 0 });
  Object.assign(boat.ship, {
    hold: noGoods(),
    heading: Math.atan2(game.ship.y - at.y, game.ship.x - at.x),
  });
  if (power) boat.flag = power;
  else boat.name = WARDENS[i] as string;
  game.boats.push(boat);
  return boat;
}

/** A fight at the hub has ended, one way or another. */
export function settleHub(game: Game, events: readonly GameEvent[]): GameEvent[] {
  const { hub } = game;
  const { fight } = hub;
  hub.fight = null;
  // They have never been anywhere else. Whoever a power sent has a long way home, like anybody.
  game.boats = game.boats.filter((b) => b.kind !== "warden");
  const failed = events.some(
    (e) => e.type === "battle-over" && (e.how === "lost" || e.how === "fled"),
  );
  if (failed) {
    hub.ready = game.tick + ticksIn(CONTEST.reseals);
    return [{ type: "hub-shut", days: CONTEST.reseals }];
  }
  if (fight === "rivals") {
    hub.cleared = true;
    return [{ type: "hub-cleared" }];
  }
  hub.stage = "asking";
  return [{ type: "hub-asks" }];
}

/** Tell the machine what to do. That is what it was all for, and it is only asked once. */
export function answerMachine(game: Game, answer: AnswerId): GameEvent[] {
  const { hub, world } = game;
  if (hub.stage !== "asking") return refuse("not-now");
  Object.assign(hub, { stage: "settled", answer, settled: game.tick });
  if (answer === "slow") world.slack = ANSWERS.slow.current;
  const events = answer === "share" ? callTruce(game, ANSWERS.share.view) : [];
  // It has one to spare, and no more use for it than anybody.
  return [...events, ...findPart(game), { type: "won", answer }];
}
