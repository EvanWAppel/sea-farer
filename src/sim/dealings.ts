import {
  DEALS,
  GIFT,
  OPINION,
  POWER_IDS,
  type PowerId,
  REALM,
  type ReasonId,
  type TermsKind,
  TREATY,
  VIEW,
} from "../content/powers";
import { rules as mourning } from "../content/seas/not-amused-words";
import { TICKS_PER_SECOND } from "../content/tuning";
import { captainStrength } from "./captains";
import { callHome, sendFleet } from "./fleets";
import { dist } from "./geometry";
import { holdingOn } from "./holdings";
import { meet, powerOf } from "./powers";
import { ashoreOn } from "./raids";
import { entersHome } from "./reasonableSea";
import { controlled, landOf } from "./regions";
import { makePeace } from "./rivalry";
import { int, next, pick, seedRng } from "./rng";
import { opinion } from "./seas/kopekiya";
import { comic } from "./seas/not-amused";
import {
  type Demand,
  type Game,
  type GameEvent,
  type Holding,
  type Power,
  type Proposal,
  refuse,
  type Side,
  ticksIn,
} from "./state";
import { strengthNow } from "./strength";
import { seaPerk } from "./temples";
import type { Island } from "./world";

/** What there is between the player and the other powers, on paper and otherwise (T-603). */

const DAY = ticksIn(1);

export function introduce(game: Game, to: PowerId): GameEvent[] {
  if (isGone(game, to) || powerOf(game, to).terms.kind !== "unaware") return refuse("not-now");
  meet(game, to);
  return [{ type: "terms", power: to, kind: "neutral", by: "you" }];
}

// ---- Opinion

const clamp = (view: number) => Math.min(VIEW.most, Math.max(-VIEW.most, view));

/** A power thinks better of the player by this much, and its enemies worse by a share of it. */
export function please(game: Game, id: PowerId, by: number): void {
  const power = powerOf(game, id);
  if (power.terms.kind === "unaware") return;
  power.view = clamp(power.view + by);
  for (const enemy of power.wars) {
    const other = powerOf(game, enemy);
    if (other.terms.kind === "unaware") continue;
    other.view = clamp(other.view - by * OPINION.enemies);
  }
}

/** The other way round. */
export const offend = (game: Game, id: PowerId, by: number): void => please(game, id, -by);

/** One of them thinks this much better of the player, and nobody else thinks anything of it. */
export function sway(game: Game, id: PowerId, by: number): void {
  const power = powerOf(game, id);
  if (power.terms.kind === "unaware") return;
  power.view = clamp(power.view + by);
}

/** All of them think less of the player, whoever their enemies are. */
export function dismay(game: Game, by: number): void {
  for (const power of game.powers) sway(game, power.id, -by);
}

/** Back toward where it started, and down for a player who has more of the planet than is polite. */
function drift(game: Game, days: number): void {
  const perk = seaPerk(game);
  for (const power of game.powers) {
    if (power.terms.kind === "unaware") continue;
    const usual = VIEW.starts[power.id] + (perk?.view[power.id] ?? 0) + opinion(game, power.id);
    power.view += (usual - power.view) * OPINION.fades * days;
  }
  if (game.holdings.length === 0) return;
  const { free, each } = OPINION.crowd;
  const regions = controlled(game).filter(Boolean).length;
  if (regions > free) dismay(game, (regions - free) * each * days);
}

// ---- Weighing each other up

const islandsOf = (game: Game, id: PowerId): Island[] =>
  game.domains.filter((d) => d.by === id).map((d) => landOf(game, d.island));

/** Whether a power has nothing left, and so nobody to deal with. */
export const isGone = (game: Game, id: PowerId): boolean => !game.domains.some((d) => d.by === id);

/** Everything a power could fight with, ashore and afloat. */
export function mightOf(game: Game, id: PowerId): number {
  const theirs = [...game.domains, ...game.fleets].filter((x) => x.by === id);
  return theirs.reduce((sum, x) => sum + x.strength, 0);
}

/** The same for the player: the ship, the captains, and what each island can put up by itself. */
export const playersMight = (game: Game): number =>
  strengthNow(game) +
  game.captains.reduce((sum, c) => sum + captainStrength(c), 0) +
  game.holdings.reduce((sum, h) => sum + ashoreOn(h), 0);

const coins = (n: number) => Math.min(TREATY.most, Math.max(1, Math.round(n)));

/** Coin a day a power wants for leaving the player alone. In a war it buys the peace as well. */
export function payPrice(game: Game, id: PowerId): number {
  const { coin, curve, view, war } = DEALS.pay;
  const power = powerOf(game, id);
  const might = (mightOf(game, id) / playersMight(game)) ** curve;
  const times = power.terms.kind === "war" ? war : 1;
  return coins(coin * times * might * (1 - (view * power.view) / VIEW.most));
}

/** Coin a day a power would pay the player for the same. */
export const bePaidPrice = (game: Game, id: PowerId): number =>
  coins(islandsOf(game, id).length * DEALS.bePaid.coin);

function isNearPlayer(game: Game, id: PowerId): boolean {
  const mine = [game.home, ...game.holdings.map((h) => h.island)].map((i) => landOf(game, i));
  return islandsOf(game, id).some((a) => mine.some((b) => dist(a, b) <= DEALS.bePaid.near));
}

// ---- What they would say

/** Why a power would say no to this now, or null if it would agree. Chance has no part in it. */
export function standing(game: Game, to: PowerId, what: Proposal): ReasonId | null {
  const { terms, hears } = powerOf(game, to);
  if (isGone(game, to)) return "gone";
  if (terms.kind === "unaware") return "unaware";
  if (what === "peace" && terms.kind !== "neutral") return "settled";
  if (what === "truce") {
    if (terms.kind !== "war") return "peace";
  } else {
    if (terms.kind === "war" && what !== "pay") return "war";
    if (terms.kind === "pact" || (what !== "pact" && terms.tribute)) return "settled";
  }
  if (game.tick >= hears) return objection(game, to, what);
  return hears - game.tick > ticksIn(TREATY.patience) ? "sore" : "waiting";
}

function objection(game: Game, to: PowerId, what: Proposal): ReasonId | null {
  switch (what) {
    case "peace":
      return powerOf(game, to).view < DEALS.war.view ? "cool" : null;
    case "truce":
      return truceObjection(game, to);
    case "pact":
      return powerOf(game, to).view < DEALS.pact.view ? "cool" : null;
    case "pay":
      return game.coin < payPrice(game, to) ? "dear" : null;
    case "be-paid":
      return tributeObjection(game, to);
  }
}

function truceObjection(game: Game, to: PowerId): "winning" | "cool" | null {
  const { base, going, most, wars, view } = DEALS.truce;
  const power = powerOf(game, to);
  const twice = Math.log2(playersMight(game) / mightOf(game, to));
  const badly = going * Math.min(most, Math.max(-most, twice));
  const liking = view * power.view;
  if (base + badly + liking + wars * power.wars.length >= 0) return null;
  return badly < Math.min(0, liking) ? "winning" : "cool";
}

function tributeObjection(game: Game, to: PowerId): ReasonId | null {
  const { fear, friend, bitter } = DEALS.bePaid;
  const { view, coin } = powerOf(game, to);
  const others = game.powers.filter((p) => p.id !== to);
  if (playersMight(game) * (comic(game) ? mourning.demand : 1) < mightOf(game, to) * fear)
    return "unafraid";
  if (!isNearPlayer(game, to)) return "far";
  if (others.some((p) => p.terms.tribute?.by === "them")) return "others";
  if (others.some((p) => p.toward[to] >= friend && !isGone(game, p.id))) return "friends";
  if (view < bitter) return "bitter";
  return coin < bePaidPrice(game, to) ? "poor" : null;
}

// ---- Agreeing, and not

/** Something else is agreed from now on. Any envoy goes home, and unless it is war, so do fleets. */
function settleOn(power: Power, kind: TermsKind, by: Side, game: Game): GameEvent {
  const until = kind === "truce" ? game.tick + ticksIn(TREATY.truce) : null;
  power.terms = { kind, until, tribute: kind === "war" ? null : power.terms.tribute };
  power.wants = null;
  if (kind !== "war") turnBack(game, power.id);
  if (kind === "pact") share(game, power.id);
  return { type: "terms", power: power.id, kind, by };
}

/** A power's fleets on their way to attack the player go home. */
function turnBack(game: Game, id: PowerId): void {
  callHome(game, (f) => f.by === id && f.why === "attack" && holdingOn(game, f.to) !== null);
}

/** Put a friend's islands on the chart. */
function share(game: Game, id: PowerId): void {
  for (const island of islandsOf(game, id)) island.seen = true;
}

/** The player has attacked an island of theirs, and they won't talk peace for a while after. */
export function wound(game: Game, id: PowerId, by: number): void {
  meet(game, id);
  offend(game, id, by);
  powerOf(game, id).hears = game.tick + ticksIn(TREATY.sore);
}

/**
 * War, whoever wanted it. Going back on a truce, a pact or tribute being paid is the player's to be ashamed of: the
 * powers never do. Nothing happens if there is a war already.
 */
export function goToWar(game: Game, id: PowerId, by: Side): GameEvent[] {
  const power = powerOf(game, id);
  const { kind, tribute } = power.terms;
  if (kind === "war" || (kind === "unaware" && by === "them")) return [];
  if (by === "you" && (kind === "truce" || kind === "pact" || tribute?.by === "you"))
    dismay(game, OPINION.breach);
  const over: GameEvent[] = tribute ? [{ type: "tribute-over", power: id, paid: false }] : [];
  return [...over, settleOn(power, "war", by, game)];
}

/**
 * Every war there is ends, the player's too, and everybody thinks this much better of the player. A
 * pact is worth more than a truce, so those who have one keep it. Whatever they held against each other
 * is let go, or the same wars would be back within days.
 */
export function callTruce(game: Game, by: number): GameEvent[] {
  const events: GameEvent[] = [];
  for (const [i, one] of game.powers.entries()) {
    sway(game, one.id, by);
    for (const id of POWER_IDS) if (id !== one.id) one.toward[id] = Math.max(0, one.toward[id]);
    for (const other of game.powers.slice(i + 1))
      if (one.wars.includes(other.id)) events.push(makePeace(one, other));
    if (!isGone(game, one.id) && one.terms.kind !== "unaware" && one.terms.kind !== "pact")
      events.push(settleOn(one, "truce", "them", game));
  }
  return events;
}

export function gift(game: Game, to: PowerId, coin: number): GameEvent[] {
  if (isGone(game, to)) return refuse("not-now");
  if (!Number.isInteger(coin) || coin < 1 || coin > game.coin) return refuse("no-coin");
  const power = powerOf(game, to);
  meet(game, to);
  game.coin -= coin;
  power.coin += coin;
  please(game, to, worthOf(power.view, coin));
  return [{ type: "answered", power: to, to: "gift", yes: true }];
}

/**
 * Points of opinion for this much coin. Each coin is worth less than the last, by how much better
 * they think of the player for it, so that it comes to the same in one gift or twenty.
 */
function worthOf(view: number, coin: number): number {
  const { worth, halves } = GIFT;
  const each = Math.LN2 / halves;
  return Math.log(Math.exp(each * view) + coin * worth * each) / each - view;
}

export function propose(game: Game, to: PowerId, what: Proposal): GameEvent[] {
  const why = standing(game, to, what);
  if (why === "unaware" || why === "gone" || why === "settled" || why === "peace")
    return refuse("not-now");
  if (why === "war") return refuse("at-war");
  if (why === "waiting" || why === "sore") return refuse("too-soon");
  const power = powerOf(game, to);
  const answered: GameEvent = { type: "answered", power: to, to: what, yes: why === null };
  if (why !== null) {
    power.hears = game.tick + ticksIn(TREATY.patience);
    return [answered];
  }
  if (what === "peace" || what === "truce" || what === "pact")
    return [answered, settleOn(power, what, "you", game)];
  if (what === "pay") {
    const price = payPrice(game, to);
    const over = power.terms.kind === "war" ? [settleOn(power, "peace", "you", game)] : [];
    return [answered, ...over, promise(game, power, "you", price)];
  }
  const promised = promise(game, power, "them", bePaidPrice(game, to));
  offend(game, to, OPINION.squeezed);
  return [answered, promised];
}

export function declare(game: Game, on: PowerId): GameEvent[] {
  if (isGone(game, on)) return refuse("not-now");
  if (powerOf(game, on).terms.kind === "war") return refuse("at-war");
  meet(game, on);
  offend(game, on, OPINION.declared);
  return goToWar(game, on, "you");
}

export function answer(game: Game, to: PowerId, yes: boolean): GameEvent[] {
  const power = powerOf(game, to);
  const { wants } = power;
  if (!wants) return refuse("not-now");
  const { what, coin } = wants;
  if (!yes) {
    power.wants = null;
    if (what === "tribute") offend(game, to, OPINION.refused);
    return [];
  }
  if (what !== "tribute") return [settleOn(power, what, "them", game)];
  return game.coin < coin ? refuse("no-coin") : [promise(game, power, "you", coin)];
}

// ---- Tribute

/** Tribute from now on, the first day of it at once. Whoever is paid leaves whoever pays alone. */
function promise(game: Game, power: Power, by: Side, coin: number): GameEvent {
  power.terms.tribute = { by, coin, until: game.tick + ticksIn(TREATY.tribute) };
  power.wants = null;
  turnBack(game, power.id);
  if (!payDay(game, power, by, coin)) throw new Error(`${power.id} agreed to what can't be paid`);
  return { type: "tribute", power: power.id, by, coin };
}

/** Hand over a day's tribute, or nothing if there isn't enough for all of it. */
function payDay(game: Game, power: Power, by: Side, coin: number): boolean {
  const [from, to] = by === "you" ? [game, power] : [power, game];
  if (from.coin < coin) return false;
  from.coin -= coin;
  to.coin += coin;
  return true;
}

/** Whatever came due over the `days` that end now. The day it was agreed has been paid for. */
function passTribute(game: Game, power: Power, days: number): GameEvent[] {
  const { tribute } = power.terms;
  if (!tribute) return [];
  const { by, coin, until } = tribute;
  const left = (tick: number) => Math.min(TREATY.tribute, Math.ceil((until - tick) / DAY));
  const now = left(game.tick);
  for (let n = left(game.tick - Math.round(days * DAY)) - 1; n >= now; n--) {
    const paid = n <= 0;
    if (!paid && payDay(game, power, by, coin)) continue;
    power.terms.tribute = null;
    if (!paid && by === "you") offend(game, power.id, OPINION.unpaid);
    return [{ type: "tribute-over", power: power.id, paid }];
  }
  return [];
}

// ---- As time passes

/**
 * Things that happen at most once in so many days happen at fixed times, a different one on each
 * planet. That way, nobody has to remember when the last one was. This is the latest such time.
 */
function lastTurn(game: Pick<Game, "seed" | "tick">, what: "envoys" | "war"): number {
  const every = ticksIn(DEALS[what].every);
  // On a whole second, which is when the game sees to such things.
  const seconds = every / TICKS_PER_SECOND;
  const offset = int(seedRng(`${what}:${game.seed}`), 0, seconds - 1) * TICKS_PER_SECOND;
  return Math.floor((game.tick - offset) / every) * every + offset;
}

/** Truces run out and tribute is paid, over the `days` that end now, and the powers come asking. */
export function passTerms(game: Game, days: number): GameEvent[] {
  const since = game.tick - Math.round(days * DAY);
  drift(game, days);
  const events = game.powers.flatMap((power) => [
    ...lapse(game, power),
    ...passTribute(game, power, days),
  ]);
  if (Math.floor(game.tick / DAY) > Math.floor(since / DAY))
    for (const { id, terms } of game.powers) if (terms.kind === "pact") share(game, id);
  if (lastTurn(game, "war") > since) events.push(...loseTemper(game));
  if (lastTurn(game, "envoys") > since) events.push(...sendEnvoy(game));
  return events;
}

/** What has run its course: a truce, a pact with somebody who has gone off the player, a visit. */
function lapse(game: Game, power: Power): GameEvent[] {
  const { id, terms, wants, view } = power;
  if (terms.kind === "unaware") return [];
  if (isGone(game, id)) {
    power.wants = null;
    const over: GameEvent[] = terms.tribute
      ? [{ type: "tribute-over", power: id, paid: false }]
      : [];
    terms.tribute = null;
    return terms.kind === "peace" || terms.kind === "neutral"
      ? over
      : [...over, settleOn(power, "peace", "them", game)];
  }
  if (wants && game.tick >= wants.until) {
    power.wants = null;
    if (wants.what === "tribute") offend(game, id, OPINION.ignored);
  }
  const ended = terms.kind === "truce" && game.tick >= (terms.until as number);
  const cooled = terms.kind === "pact" && view < DEALS.pact.ends;
  return ended || cooled ? [settleOn(power, "peace", "them", game)] : [];
}

/** Whoever thinks least of the player goes to war, if that is little enough. */
function loseTemper(game: Game): GameEvent[] {
  const { islands, view } = DEALS.war;
  if (game.holdings.length < islands) return [];
  const [worst] = game.powers
    .filter(({ id, terms, wants, ...p }) => {
      const free = (terms.kind === "peace" || terms.kind === "neutral") && !terms.tribute && !wants;
      return free && p.view < view && !isGone(game, id) && !isComing(game, id);
    })
    .sort((a, b) => a.view - b.view);
  return worst ? goToWar(game, worst.id, "them") : [];
}

/** Whether a power has an attack on the player on its way. It lets that land before saying more. */
const isComing = (game: Game, id: PowerId): boolean => game.holdings.some((h) => h.raid?.by === id);

/** Somebody comes to ask for something, if anybody has a reason to. The last one has long gone home. */
function sendEnvoy(game: Game): GameEvent[] {
  const wishes = game.powers.flatMap((power) => {
    const what = wishOf(game, power);
    return what ? [{ power, what }] : [];
  });
  if (wishes.length === 0 || next(game.rng) >= DEALS.envoys.comes) return [];
  const { power, what } = pick(game.rng, wishes);
  const coin = what === "tribute" ? payPrice(game, power.id) : 0;
  const wants = { what, coin, until: game.tick + ticksIn(TREATY.waits) };
  power.wants = wants;
  return [{ type: "envoy", power: power.id, wants: { ...wants } }];
}

/** What a power would send an envoy for. */
function wishOf(game: Game, { id, terms, view }: Power): Demand["what"] | null {
  if (terms.kind === "unaware" || isGone(game, id)) return null;
  const [mine, theirs] = [playersMight(game), mightOf(game, id)];
  if (terms.kind === "war")
    return mine > theirs && standing(game, id, "truce") === null ? "truce" : null;
  if (standing(game, id, "pact") === null) return "pact";
  const { wants, envoys } = DEALS;
  const weak = game.holdings.length >= envoys.islands && theirs >= mine * wants.might;
  const asks =
    (terms.kind === "peace" || terms.kind === "neutral") && !terms.tribute && view < wants.view;
  return weak && asks ? "tribute" : null;
}

// ---- Attacks on the player

/**
 * A power sets out to take an island of the player's with this strength. Nothing happens if
 * something is agreed, or somebody is on the way there already.
 */
export function launchAt(game: Game, id: PowerId, holding: Holding, strength: number): GameEvent[] {
  const power = powerOf(game, id);
  const { kind, tribute } = power.terms;
  if (kind === "unaware" || kind === "truce" || kind === "pact" || tribute) return [];
  const { island, raid, rested } = holding;
  if (raid || game.tick < rested) return [];
  const to = landOf(game, island);
  if (game.world.regions[to.region]?.difficulty === 0) return [];
  const [from] = islandsOf(game, id)
    .filter((i) => !entersHome(game.world, i, to))
    .sort((a, b) => dist(a, to) - dist(b, to));
  if (!from) return [];
  // If they declared war the last time anybody could have, it was no longer ago than this.
  const notice = (lastTurn(game, "war") - game.tick) / DAY + DEALS.war.notice;
  const days = kind === "war" ? Math.max(REALM.warning, notice) : REALM.warning;
  const { lands } = sendFleet(game, power, {
    why: "attack",
    strength,
    from: from.id,
    to: island,
    days,
  });
  holding.raid = { lands, strength, by: id };
  return [{ type: "raid-coming", island, days: (lands - game.tick) / DAY, strength, by: id }];
}
