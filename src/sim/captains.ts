import {
  CAPTAINS,
  HABIT_IDS,
  HABITS,
  type Habit,
  type HabitId,
  LOYALTY,
} from "../content/captains";
import { HULL_IDS } from "../content/hulls";
import type { PowerId } from "../content/powers";
import { LOCAL } from "../content/reasonable";
import { CREW } from "../content/tuning";
import { beingPutBack, crossingOnLeg, isTooDeep, letGo } from "./convoy";
import { levelOf } from "./experience";
import { roomIn } from "./fittings";
import { AT_REST, hasBerth, moveOver } from "./fleet";
import { mostOn } from "./fleets";
import { dist } from "./geometry";
import { leastHands } from "./handling";
import { depotOn, domainOn } from "./holdings";
import { localIsland } from "./industry";
import { calls, validRun } from "./itinerary";
import { freshName } from "./people";
import { atHome, noPort, openPortHere, portHere } from "./port";
import { powerOf } from "./powers";
import { heldIn, landOf } from "./regions";
import { next, pick, range } from "./rng";
import { eat, land, sailOn } from "./routes";
import type { Ship } from "./sailing";
import {
  type Applicant,
  type Captain,
  type CaptainMood,
  type Domain,
  type Game,
  type GameEvent,
  type LaidUp,
  type Order,
  type Refusal,
  refuse,
  type Supply,
  ticksIn,
} from "./state";
import { strengthOf } from "./strength";
import { effectsAboard } from "./trades";

/** Captains: who they are, what they cost, and what they think of the player (T-701, T-704). */

export const habitOf = ({ habit }: Pick<Captain, "habit">): Habit => HABITS[habit];

export function captainById(game: Game, id: number): Captain {
  const captain = game.captains.find((c) => c.id === id);
  if (!captain) throw new Error(`no captain ${id}`);
  return captain;
}

/** Coin a day, in command of the ship they have, or of another. */
export const captainWage = (
  captain: Pick<Captain, "habit">,
  { kind }: Pick<Captain["ship"], "kind">,
): number => CAPTAINS.wage[kind] * (habitOf(captain).wage ?? 1);

/** An island supports its crew between orders only while they sail a skiff.
 * A manual course suspends the old loop. Waiting for a site to refresh is still work. */
export function islandPays({ islander, ship, course, order, leg }: Captain): boolean {
  if (!islander || ship.kind !== "skiff") return false;
  if (course) return !!course.arrived && !course.harvest;
  return order === null && leg === null;
}

/** The current daily cost to the player. The contract rate still sets fees and arrears. */
export const captainBill = (captains: readonly Captain[]): number =>
  captains.reduce((sum, c) => sum + (islandPays(c) ? 0 : captainWage(c, c.ship)), 0);

/** What their ship comes to in a fight, with them in it. */
export const captainStrength = (captain: Captain): number =>
  strengthOf(captain.ship) * (habitOf(captain).strength ?? 1);

/** The weight they can carry. */
export const captainRoom = (captain: Captain): number =>
  Math.floor(roomIn(captain.ship) * (habitOf(captain).hold ?? 1));

export const moodOf = ({ loyalty }: Pick<Captain, "loyalty">): CaptainMood =>
  loyalty < LOYALTY.forSale ? "for-sale" : loyalty < LOYALTY.sour ? "sour" : "content";

/** Whether where they go, and what they eat there, is up to the company they keep. */
export const keepsCompany = ({ order }: Pick<Captain, "order">): boolean =>
  order?.kind === "escort" || order?.kind === "raid";

// ---- Hiring, and letting go

/** Whoever is looking for a ship to command at the port the ship is in, if anybody is. */
export const applicantHere = (game: Game): Applicant | null =>
  portHere(game)?.bridge?.captain ?? null;

/** Hands a ship needs before anybody would take it out. */
export const missingHands = (ship: Ship): number =>
  Math.max(0, leastHands(ship.kind, effectsAboard(ship)) - ship.hands);

/** Coin to put somebody in command of a ship, with the hands they have to bring. */
export const hireFee = (applicant: Applicant, berthed: LaidUp): number =>
  Math.ceil(captainWage(applicant, berthed.ship) * CAPTAINS.signOn) +
  missingHands(berthed.ship) * CREW.signOn;

/** The limit on hired captains at this level. Island captains are counted separately. */
export const mostCaptains = (game: Pick<Game, "xp">): number =>
  CAPTAINS.byLevel[levelOf(game) - 1] ?? CAPTAINS.most;

/** What stands in the way of giving this ship to whoever is looking for one here, or null. */
export function barToHire(game: Game, which: number): Refusal | null {
  if (!openPortHere(game)) return noPort(game);
  const applicant = applicantHere(game);
  if (!applicant) return "no-hands";
  if (game.captains.filter((c) => !c.islander).length >= CAPTAINS.most) return "crew-full";
  if (game.captains.filter((c) => !c.islander).length >= mostCaptains(game)) return "level";
  const berthed = game.laidUp[which];
  if (berthed?.how !== "kept") return "not-now";
  return game.coin < hireFee(applicant, berthed) ? "no-coin" : null;
}

/** Make up the least a captain's ship needs to sail with, in harbour, as far as there is coin for it. */
export function makeUp(game: Game, { ship }: Captain): void {
  const hands = Math.min(missingHands(ship), Math.floor(game.coin / CREW.signOn));
  ship.hands += hands;
  game.coin -= hands * CREW.signOn;
}

/** Put whoever is looking for one here in command of a ship that is laid up, wherever that is. */
export function hireCaptain(game: Game, which: number): GameEvent[] {
  const bar = barToHire(game, which);
  if (bar) return refuse(bar);
  const { bridge } = openPortHere(game) as { bridge: { captain: Applicant | null } };
  const { name, habit } = bridge.captain as Applicant;
  bridge.captain = null;
  return commission(game, which, { name, habit });
}
function commission(game: Game, which: number, { name, habit }: Applicant): GameEvent[] {
  const berthed = game.laidUp[which] as LaidUp;
  const { ship, called, island } = berthed;
  game.coin -= hireFee({ name, habit }, berthed);
  ship.hands += missingHands(ship);
  game.laidUp.splice(which, 1);
  const id = game.nextCaptain++;
  game.captains.push({
    id,
    name,
    habit,
    loyalty: LOYALTY.starts,
    owed: 0,
    called,
    ship,
    island,
    leg: null,
    ready: game.tick,
    order: null,
    offer: null,
  });
  return [{ type: "captain-hired", id }];
}

const localApplicant = { name: "", habit: LOCAL.localHabit };
export const dispatchFee = (laid: LaidUp) => hireFee(localApplicant, laid);
export const dispatchWage = (laid: LaidUp) => captainWage(localApplicant, laid.ship);

export function barToDispatch(game: Game, which: number, order: Supply): Refusal | null {
  if (!atHome(game)) return "not-in-port";
  const laid = game.laidUp[which];
  if (laid?.how !== "kept" || laid.island !== game.home) return "not-now";
  if (game.captains.filter((c) => !c.islander).length >= mostCaptains(game)) return "level";
  if (game.captains.some((c) => c.local)) return "crew-full";
  if (!validRun(game, order) || !calls(order).every((id) => localIsland(game, id)))
    return "not-now";
  if (game.coin < dispatchFee(laid)) return "no-coin";
  const candidate: Captain = {
    ...localApplicant,
    id: game.nextCaptain,
    called: laid.called,
    ship: laid.ship,
    loyalty: LOYALTY.starts,
    owed: 0,
    ready: game.tick,
    leg: null,
    order: null,
    offer: null,
    island: game.home,
  };
  return barToOrder(game, candidate, order);
}

export function dispatch(game: Game, which: number, order: Supply): GameEvent[] {
  const bar = barToDispatch(game, which, order);
  if (bar) return refuse(bar);
  const events = commission(game, which, { ...localApplicant, name: freshName(game) });
  const captain = game.captains.at(-1) as Captain;
  captain.local = true;
  captain.order = { ...order };
  return events;
}

/** The captain an order is about. Null once they are gone, which the screen may not know yet. */
const captainIn = (game: Game, id: number): Captain | null =>
  game.captains.find((c) => c.id === id) ?? null;

/** Whether they are at rest in a harbour of the player's. */
const isInHarbour = (game: Game, captain: Captain): boolean =>
  !beingPutBack(game, captain) &&
  !captain.course &&
  captain.leg === null &&
  depotOn(game, captain.island)?.harbour === true;

/** What stands in the way of letting a captain go, or null if nothing does. */
export function barToPayOff(game: Game, captain: Captain): Refusal | null {
  if (!isInHarbour(game, captain)) return "not-in-port";
  if (!hasBerth(game, captain.island)) return "no-room";
  return game.coin < Math.floor(captain.owed) ? "no-coin" : null;
}

/** Pay a captain what they are owed, and lay their ship up where they are. */
export function payOff(game: Game, id: number): GameEvent[] {
  const captain = captainIn(game, id);
  if (!captain) return refuse("not-now");
  const bar = barToPayOff(game, captain);
  if (bar) return refuse(bar);
  pay(game, captain);
  return quit(game, captain);
}

/** They go, and leave the ship where it is. */
export function quit(game: Game, captain: Captain): GameEvent[] {
  const { name, called, ship, island } = captain;
  Object.assign(ship, AT_REST);
  game.laidUp.push({ called, ship, island, ready: game.tick, how: "kept" });
  letGo(game, captain);
  return [{ type: "captain-gone", name, called, by: null, ship: false }];
}

/** What stands in the way of moving a captain to a ship that is laid up, or null if nothing does. */
export function barToPromote(game: Game, captain: Captain, which: number): Refusal | null {
  if (!isInHarbour(game, captain)) return "not-in-port";
  const berthed = game.laidUp[which];
  if (berthed?.how !== "kept" || berthed.island !== captain.island) return "not-now";
  if (captain.ship.hands + berthed.ship.hands < 1) return "no-hands";
  // Nobody takes a smaller ship who has so little patience left. It would only be to be given it back.
  const insult = -pleasure(captain, berthed);
  if (insult > 0 && captain.loyalty < insult) return "goodwill";
  return game.coin < promoteFee(captain, berthed) ? "no-coin" : null;
}

/** Coin to put a captain in a dearer ship: what it would have cost more to sign them on for it. */
export function promoteFee(captain: Captain, { ship }: LaidUp): number {
  const more = captainWage(captain, ship) - captainWage(captain, captain.ship);
  return Math.max(0, Math.ceil(more * CAPTAINS.signOn));
}

function pleasure({ ship }: Captain, berthed: LaidUp): number {
  const more = HULL_IDS.indexOf(berthed.ship.kind) - HULL_IDS.indexOf(ship.kind);
  return more > 0 ? LOYALTY.promoted : more < 0 ? LOYALTY.demoted : 0;
}

/** Move a captain to a ship laid up in the harbour they are in, and lay theirs up in its place. */
export function promote(game: Game, id: number, which: number): GameEvent[] {
  const captain = captainIn(game, id);
  if (!captain) return refuse("not-now");
  const bar = barToPromote(game, captain, which);
  if (bar) return refuse(bar);
  const berthed = game.laidUp[which] as LaidUp;
  const by = pleasure(captain, berthed);
  game.coin -= promoteFee(captain, berthed);
  const { ship: old, called } = captain;
  captain.ship = berthed.ship;
  captain.called = berthed.called;
  moveOver(old, captain.ship, captainRoom(captain));
  Object.assign(old, AT_REST);
  Object.assign(berthed, { called, ship: old });
  return sway(captain, by);
}

/** What stands in the way of an order, or null if nothing does. */
export function barToOrder(game: Game, captain: Captain, order: Order): Refusal | null {
  return barByRights(game, captain, order) ?? (isTooDeep(game, captain, order) ? "too-deep" : null);
}

function barByRights(game: Game, captain: Captain, order: Order): Refusal | null {
  if (beingPutBack(game, captain)) return "not-now";
  // They have had enough, and are only bringing the ship back.
  if (captain.loyalty <= 0) return "goodwill";
  switch (order.kind) {
    case "supply": {
      if (!validRun(game, order))
        return depotOn(game, order.from) && depotOn(game, order.to) ? "not-now" : "not-yours";
      if (order.workshop) {
        const dest = depotOn(game, order.to);
        if (dest?.workshop || dest?.holding?.building?.id === "workshop") return "built";
        if (
          game.captains.some(
            (c) =>
              c !== captain &&
              c.order?.kind === "supply" &&
              c.order.workshop &&
              c.order.to === order.to,
          )
        )
          return "busy";
      }
      return null;
    }
    case "patrol":
      return heldIn(game, order.region) > 0 ? null : "not-yours";
    case "escort":
      return null;
    case "raid":
      return powerOf(game, order.on).terms.kind === "war" ? null : "not-now";
  }
}

/**
 * Tell a captain what to do until told otherwise, or that there is nothing to do. Somebody at sea
 * goes on to where they were going first.
 */
export function orderCaptain(game: Game, id: number, order: Order | null): GameEvent[] {
  const captain = captainIn(game, id);
  if (!captain) return refuse("not-now");
  const bar = order && barToOrder(game, captain, order);
  if (bar) return refuse(bar);
  if (order?.kind === "supply" && order.workshop) {
    if (captain.order?.kind === "supply" && !captain.order.workshop) captain.after = captain.order;
  } else delete captain.after;
  delete captain.pickups;
  captain.order = order && { ...order };
  return [];
}

// ---- What they think of it

/** A captain has been in a fight. News only if it changes what they are like to talk to. */
export const feel = (captain: Captain, how: "won" | "lost"): GameEvent[] =>
  sway(captain, LOYALTY[how] * (how === "lost" ? sulksOf(captain) : 1));

const sulksOf = (captain: Captain): number => habitOf(captain).sulks ?? 1;

/** Change what a captain thinks of working for the player, by this many points. */
export function sway(captain: Captain, by: number): GameEvent[] {
  const was = moodOf(captain);
  captain.loyalty = Math.min(LOYALTY.most, Math.max(0, captain.loyalty + by));
  const mood = moodOf(captain);
  return mood === was ? [] : [{ type: "captain-mood", id: captain.id, mood }];
}

/** Days of pay they are behind with. Less than a coin isn't worth mentioning. */
export const daysBehind = (captain: Captain): number =>
  Math.floor(captain.owed) / captainWage(captain, captain.ship);

/** Points a day, as things are. */
export function driftOf(captain: Captain): number {
  const { idle, content, unpaid } = LOYALTY;
  const behind = captain.owed < 1 ? 0 : daysBehind(captain);
  if ((captain.order !== null || captain.course) && behind === 0) return content;
  return ((captain.order === null ? idle : 0) + unpaid * behind) * sulksOf(captain);
}

/** Hand over what somebody is owed, in whole coins, as far as there are any. */
function pay(game: Game, captain: Captain): void {
  const coin = Math.min(Math.floor(captain.owed), game.coin);
  captain.owed -= coin;
  game.coin -= coin;
}

/** Wages come due, and are paid to whoever has waited longest first. */
function payday(game: Game, days: number): void {
  let due = false;
  for (const captain of game.captains) {
    if (!islandPays(captain)) {
      const wage = captainWage(captain, captain.ship);
      captain.owed = Math.min(wage * CAPTAINS.owed, captain.owed + wage * days);
    }
    due ||= captain.owed >= 1;
  }
  if (!due || game.coin < 1) return;
  const waiting = game.captains.filter((c) => c.owed >= 1);
  for (const captain of waiting.sort((a, b) => daysBehind(b) - daysBehind(a))) pay(game, captain);
}

/** What it comes to if somebody else wants them. */
const offerOf = (captain: Captain): number =>
  Math.ceil(captainWage(captain, captain.ship) * LOYALTY.price);

/** Where a power is run from, if it still is. One whose seat has just been taken hasn't found another yet. */
function seatOf(game: Game, by: PowerId): Domain | null {
  const { seat } = powerOf(game, by);
  const domain = seat === null ? null : domainOn(game, seat);
  return domain?.by === by ? domain : null;
}

/** Powers that still exist, think little of the player, and would like to have another ship. */
const bidders = (game: Game): PowerId[] =>
  game.powers
    .filter((p) => p.terms.kind !== "unaware" && p.view < LOYALTY.view && seatOf(game, p.id))
    .map((p) => p.id);

/** Somebody may make them an offer. If nobody has matched it by the time it runs out, they take it. */
function tempt(game: Game, captain: Captain, days: number): GameEvent[] {
  const { rng, tick } = game;
  const { offer, id } = captain;
  const forSale = moodOf(captain) === "for-sale";
  if (offer) {
    if (tick < offer.until) return [];
    captain.offer = null;
    // They can have been won round some other way, or there may be nobody left to go to.
    const seat = seatOf(game, offer.by);
    return forSale && seat ? desert(game, captain, seat) : [];
  }
  if (!forSale || next(rng) >= LOYALTY.offer * days) return [];
  const from = bidders(game);
  if (from.length === 0) return [];
  const by = pick(rng, from);
  const coin = offerOf(captain);
  captain.offer = { by, coin, until: tick + ticksIn(LOYALTY.notice) };
  return [{ type: "captain-offer", id, by, coin }];
}

/** Gone, with the ship and what is in it, to where a power is run from. */
function desert(game: Game, captain: Captain, seat: Domain): GameEvent[] {
  const { name, called } = captain;
  const { by } = seat;
  const most = Math.max(seat.strength, mostOn(game, powerOf(game, by), seat.island));
  seat.strength = Math.min(most, seat.strength + captainStrength(captain));
  letGo(game, captain);
  return [{ type: "captain-gone", name, called, by, ship: true }];
}

/** Pay a captain what somebody else has offered. */
export function matchOffer(game: Game, id: number): GameEvent[] {
  const captain = captainIn(game, id);
  if (!captain?.offer) return refuse("not-now");
  const { coin } = captain.offer;
  if (game.coin < coin) return refuse("no-coin");
  game.coin -= coin;
  captain.offer = null;
  return sway(captain, LOYALTY.matched);
}

// ---- From day to day

/** Captains think about things this often. More would only cost time. */
const HOUR = ticksIn(1 / 24);

/** Everything captains do over the `days` that end now, and who is looking for a ship to command. */
export function passCaptains(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const captain of game.captains) {
    if (captain.putBack) {
      if (game.tick < captain.ready) continue;
      delete captain.putBack;
    }
    const crossed = crossingOnLeg(game, captain, ticksIn(days));
    if (crossed) {
      events.push(crossed);
      continue;
    }
    eat(game, captain, days);
    events.push(...land(game, captain));
  }
  const since = game.tick - Math.round(ticksIn(days));
  const hours = Math.floor(game.tick / HOUR) - Math.floor(since / HOUR);
  if (hours === 0) return events;
  passBridges(game);
  const passed = (hours * HOUR) / ticksIn(1);
  payday(game, passed);
  for (const captain of game.captains) {
    // Whoever has had enough doesn't follow anybody, or fight for them, and pay won't change that.
    if (captain.loyalty > 0) events.push(...sway(captain, driftOf(captain) * passed));
    else if (keepsCompany(captain)) captain.order = null;
    // A raid can have brought on a fight a moment ago. Nobody leaves in the middle of one.
    if (game.battle) continue;
    events.push(...tempt(game, captain, passed));
    if (game.captains.includes(captain) && !beingPutBack(game, captain))
      events.push(...sailOn(game, captain, passed));
  }
  return events;
}

/** Somebody new, or nobody, at each port nearby where the last one has given up waiting. */
function passBridges(game: Game): void {
  const { world, ship, rng, tick, holdings } = game;
  if (holdings.length < CAPTAINS.islands) return;
  for (const port of world.ports) {
    if (port.bridge && tick < port.bridge.until) continue;
    if (dist(landOf(game, port.island), ship) > CAPTAINS.near) continue;
    const stays = CAPTAINS.stays * range(rng, 1 - CAPTAINS.give, 1 + CAPTAINS.give);
    const captain =
      next(rng) < CAPTAINS.share
        ? { name: freshName(game), habit: pick<HabitId>(rng, HABIT_IDS) }
        : null;
    port.bridge = { captain, until: tick + ticksIn(stays) };
  }
}
