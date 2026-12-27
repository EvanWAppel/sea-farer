import { RAIDING, SUPPLY } from "../content/captains";
import { COMPANY, FORAY } from "../content/company";
import { GOODS } from "../content/goods";
import { OPINION, type PowerId } from "../content/powers";
import { CREW, HULL, RIG } from "../content/tuning";
import { captainRoom, captainStrength } from "./captains";
import { weightOf } from "./cargo";
import { sway } from "./company";
import { boatOfCaptain, letGo, nearestIsland, setOut, whereabouts } from "./convoy";
import { offend } from "./dealings";
import { disband, guardedBy, wayTo } from "./fleets";
import { type Depot, depotOn, domainOn } from "./holdings";
import { inPort } from "./port";
import { powerOf } from "./powers";
import { holdOdds } from "./raids";
import { next } from "./rng";
import { appetiteOf } from "./stability";
import type { Captain, Fleet, Game, GameEvent } from "./state";

/**
 * Captains with orders to escort or to raid, when nobody is near enough to see: how they follow, whom
 * they rob, and what they live on (T-702).
 */

/** Everything they do over a stretch of time. */
export function passCompany(game: Game, days: number): GameEvent[] {
  const events: GameEvent[] = [];
  // One of them can be lost on the way through.
  for (const captain of [...game.captains]) {
    const { order } = captain;
    if (order?.kind === "escort") follow(game, captain);
    if (order?.kind === "raid") events.push(...prowl(game, captain, order.on));
    if (order === null && captain.leg && game.tick >= captain.leg.lands) captain.leg = null;
    if (captain.leg === null) rest(game, captain, days);
    if (order?.kind === "escort" || order?.kind === "raid") eat(game, captain, days);
  }
  return events;
}

/** The harbour of the player's that a captain is in, if they are in one. */
function harbourOf(game: Game, { leg, island }: Captain): Depot | null {
  const depot = leg ? null : depotOn(game, island);
  return depot?.harbour ? depot : null;
}

/** Make for the nearest harbour of the player's, from wherever they are. There is always home. */
export function goHome(game: Game, captain: Captain): void {
  const island = nearestIsland(game, whereabouts(game, captain));
  const harbours = [game.home, ...game.holdings.map((h) => h.island)].filter(
    (id) => depotOn(game, id)?.harbour,
  );
  const far = (id: number) => wayTo(game, island, id);
  const nearest = harbours.reduce((best, id) => (far(id) < far(best) ? id : best));
  setOut(game, captain, nearest, island);
}

// ---- Escorts out of sight

/** From island to island, always the one nearest the player, until near enough to be seen. */
function follow(game: Game, captain: Captain): void {
  if (boatOfCaptain(game, captain) || game.tick < (captain.leg?.lands ?? captain.ready)) return;
  captain.leg = null;
  const to = nearestIsland(game, game.ship);
  if (to !== captain.island) setOut(game, captain, to);
}

// ---- Raids

/** What there is for a captain to take from a power. */
export interface Quarry {
  /** Where they would go, and what they would meet there. */
  island: number;
  strength: number;
  /** The cargo they would be after, if there is one: otherwise it is whatever is on the quay. */
  fleet: Fleet | null;
  /** Chance from 0 to 1 of coming off best, and the coin in it. */
  odds: number;
  coin: number;
}

/** What a captain would find of a power's at an island, or null if it isn't one of theirs. */
function quarryAt(game: Game, captain: Captain, on: PowerId, island: number): Quarry | null {
  const domain = domainOn(game, island);
  if (domain?.by !== on) return null;
  const [cargo] = game.fleets
    .filter((f) => f.by === on && f.why === "trade" && (f.to === island || f.from === island))
    .sort((a, b) => a.strength - b.strength || a.id - b.id);
  const guard = guardedBy(game, domain);
  // Whichever is less trouble.
  const fleet = cargo && cargo.strength <= guard ? cargo : null;
  const strength = fleet?.strength ?? guard;
  const coin = Math.min(powerOf(game, on).coin, Math.round(strength * RAIDING.coin));
  return { island, strength, fleet, odds: holdOdds(captainStrength(captain), strength), coin };
}

/**
 * Where a captain sent against a power would go: the weakest thing it has, the nearest if several
 * are. Not to where they are already: whatever was there, they have just had.
 */
export function quarryFor(game: Game, captain: Captain, on: PowerId): Quarry | null {
  const here = captain.leg ? null : captain.island;
  const all = game.domains
    .filter((d) => d.island !== here)
    .flatMap((d) => quarryAt(game, captain, on, d.island) ?? []);
  const far = (q: Quarry) => wayTo(game, captain.island, q.island);
  return all.sort((a, b) => a.strength - b.strength || far(a) - far(b))[0] ?? null;
}

/** One moment of a raider's life: on the way, there, mending, or off again. The war ends it. */
function prowl(game: Game, captain: Captain, on: PowerId): GameEvent[] {
  if (powerOf(game, on).terms.kind !== "war") {
    captain.order = null;
    if (!harbourOf(game, captain)) goHome(game, captain);
    return [];
  }
  if (captain.leg) {
    if (game.tick < captain.leg.lands) return [];
    captain.leg = null;
  }
  if (harbourOf(game, captain)) {
    if (game.tick >= captain.ready && captain.ship.hull >= FORAY.sound)
      goRaiding(game, captain, on);
    return [];
  }
  const quarry = quarryAt(game, captain, on, captain.island);
  const events = quarry ? raid(game, captain, on, quarry) : [];
  if (!game.captains.includes(captain)) return events;
  const { hull, hands, hold } = captain.ship;
  const isFit = hull >= RAIDING.mend && hold.provisions >= hands * CREW.eats * FORAY.food;
  if (!isFit || !goRaiding(game, captain, on)) goHome(game, captain);
  return events;
}

/** Off after the next one, if there is one. */
function goRaiding(game: Game, captain: Captain, on: PowerId): boolean {
  const quarry = quarryFor(game, captain, on);
  if (quarry) setOut(game, captain, quarry.island);
  return quarry !== null;
}

/** Settled by numbers, like everything else that happens where the player can't see. */
function raid(game: Game, captain: Captain, on: PowerId, quarry: Quarry): GameEvent[] {
  const { ship, id, name, called } = captain;
  const { strength, odds, coin, fleet } = quarry;
  const won = next(game.rng) < odds;
  const share = strength / captainStrength(captain);
  const hurt = won ? RAIDING.hurt * Math.min(1, share) : FORAY.beaten * share;
  offend(game, on, OPINION.robbed);
  if (won) {
    game.coin += coin;
    powerOf(game, on).coin -= coin;
    if (fleet) disband(game, (f) => f === fleet);
  }
  const events: GameEvent[] = [{ type: "captain-raid", id, on, won, coin: won ? coin : 0 }];
  if (ship.hull <= hurt * HULL.max) {
    letGo(game, captain);
    return [...events, { type: "captain-sunk", name, called }];
  }
  ship.hull -= hurt * HULL.max;
  return [...events, ...sway(captain, won ? "won" : "lost")];
}

// ---- What they live on

/** In a harbour of the player's a ship is mended and fed. Anywhere else is no place to stay. */
function rest(game: Game, captain: Captain, days: number): void {
  const { order, ship } = captain;
  const depot = harbourOf(game, captain);
  if (!depot) {
    // Whoever is raiding or following has a reason to be there.
    if (order?.kind !== "raid" && order?.kind !== "escort" && !depotOn(game, captain.island))
      goHome(game, captain);
    return;
  }
  const by = RAIDING.mends * days;
  ship.hull = Math.min(HULL.max, ship.hull + by);
  ship.rig = Math.min(RIG.max, ship.rig + by);
  if (order?.kind === "raid" || order?.kind === "escort") provision(game, captain, depot);
}

/** Take food aboard for some days, leaving an island what it needs itself. */
function provision(game: Game, captain: Captain, { stores, holding }: Depot): void {
  const { hands, hold } = captain.ship;
  const wants = Math.ceil(hands * CREW.eats * COMPANY.packs) - hold.provisions;
  const keeps = holding ? Math.ceil(appetiteOf(game, holding).perDay * SUPPLY.keeps) : 0;
  const room = Math.floor((captainRoom(captain) - weightOf(hold)) / GOODS.provisions.weight);
  const n = Math.max(0, Math.min(wants, room, stores.provisions - keeps));
  stores.provisions -= n;
  hold.provisions += n;
}

/** As the player's crew does: from the hold, except in port. Hungry ones are slower. */
function eat(game: Game, captain: Captain, days: number): void {
  const { ship } = captain;
  const ashore =
    captain.leg === null ? depotOn(game, captain.island)?.harbour : isMoored(game, captain);
  if (ashore) ship.meal = 0;
  else ship.meal += ship.hands * CREW.eats * days;
  while (ship.meal >= 1 && ship.hold.provisions > 0) {
    ship.meal -= 1;
    ship.hold.provisions -= 1;
  }
  ship.hungry = ship.meal >= 1;
  ship.meal = Math.min(ship.meal, 1);
}

/** Beside the player in somebody else's port. */
function isMoored(game: Game, captain: Captain): boolean {
  return boatOfCaptain(game, captain)?.ship.anchored === true && inPort(game);
}
