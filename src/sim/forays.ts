import { RAIDING, SUPPLY } from "../content/captains";
import { COMPANY, FORAY } from "../content/company";
import { GOODS } from "../content/goods";
import { OPINION, type PowerId } from "../content/powers";
import { HULL } from "../content/tuning";
import { captainRoom, captainStrength, feel, keepsCompany } from "./captains";
import { cargoWeight } from "./cargo";
import { boatOfCaptain, endLeg, goHome, isTooDeep, letGo, nearestIsland, setOut } from "./convoy";
import { hasFought } from "./crews";
import { offend } from "./dealings";
import { canReach, draftOf } from "./depths";
import { disband, guardedBy, wayTo } from "./fleets";
import { type Depot, depotOn, domainOn } from "./holdings";
import { powerOf } from "./powers";
import { holdOdds } from "./raids";
import { landOf } from "./regions";
import { next } from "./rng";
import { mealsFor, putAshore } from "./routes";
import { appetiteOf } from "./stability";
import type { Captain, Domain, Fleet, Game, GameEvent } from "./state";

/**
 * Captains with orders to escort or to raid, when nobody is near enough to see: how they follow, whom
 * they rob, and what they live on (T-702).
 */

/** Everything they do over a stretch of time. */
export function passCompany(game: Game): GameEvent[] {
  const events: GameEvent[] = [];
  // One of them can be lost on the way through. Everybody else is seen to by passCaptains.
  for (const captain of [...game.captains]) {
    if (captain.course) continue;
    const { order } = captain;
    // Nobody leaves in the middle of a fight.
    if (order?.kind === "escort" && !game.battle && isTooDeep(game, captain, order)) {
      events.push(...turnBack(game, captain));
      continue;
    }
    if (order?.kind === "escort") follow(game, captain);
    if (order?.kind === "raid") events.push(...prowl(game, captain, order.on));
    if (!keepsCompany(captain)) continue;
    const depot = harbourOf(game, captain);
    if (!depot) continue;
    putAshore(captain, depot);
    provision(game, captain, depot);
  }
  return events;
}

/** The harbour of the player's that a captain is in, if they are in one. */
function harbourOf(game: Game, { leg, island }: Captain): Depot | null {
  const depot = leg ? null : depotOn(game, island);
  return depot?.harbour ? depot : null;
}

/** They can't go where the player has gone, or where they were told to, and make for home instead. */
export function turnBack(game: Game, captain: Captain): GameEvent[] {
  delete captain.after;
  delete captain.pickups;
  captain.order = null;
  if (!harbourOf(game, captain)) goHome(game, captain);
  return [{ type: "captain-idle", id: captain.id, why: "deep" }];
}

// ---- Escorts out of sight

/** From island to island, always the one nearest the player, until near enough to be seen. */
function follow(game: Game, captain: Captain): void {
  if (boatOfCaptain(game, captain) || game.tick < (captain.leg?.lands ?? captain.ready)) return;
  endLeg(game, captain);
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
  if (coin < RAIDING.least) return null;
  return { island, strength, fleet, odds: holdOdds(captainStrength(captain), strength), coin };
}

/**
 * Where a captain sent against a power would go: the weakest thing it has, the nearest if several
 * are. Not to where they are already: whatever was there, they have just had.
 */
export function quarryFor(game: Game, captain: Captain, on: PowerId): Quarry | null {
  const here = captain.leg ? null : captain.island;
  const from = landOf(game, captain.island);
  const canGet = (id: number) =>
    canReach(game.world, from, landOf(game, id), draftOf(captain.ship));
  const all = game.domains
    .filter((d) => d.island !== here && canGet(d.island))
    .flatMap((d) => quarryAt(game, captain, on, d.island) ?? []);
  const far = (q: Quarry) => wayTo(game, captain.island, q.island);
  return all.sort((a, b) => a.strength - b.strength || far(a) - far(b))[0] ?? null;
}

/** One moment of a raider's life: on the way, there, mending, or off again. The war ends it. */
function prowl(game: Game, captain: Captain, on: PowerId): GameEvent[] {
  if (powerOf(game, on).terms.kind !== "war") {
    captain.order = null;
    if (!harbourOf(game, captain)) goHome(game, captain);
    return [{ type: "captain-idle", id: captain.id, why: "peace" }];
  }
  if (captain.leg) {
    if (game.tick < captain.leg.lands) return [];
    endLeg(game, captain);
  }
  if (harbourOf(game, captain)) {
    if (game.tick >= captain.ready && captain.ship.hull >= FORAY.sound)
      goRaiding(game, captain, on);
    return [];
  }
  const quarry = quarryAt(game, captain, on, captain.island);
  const events = quarry ? raid(game, captain, on, quarry) : [];
  if (!game.captains.includes(captain)) return events;
  const { hull, hold } = captain.ship;
  const isFit = hull >= RAIDING.mend && hold.provisions >= mealsFor(captain.ship, FORAY.food);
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
    else robbed(domainOn(game, quarry.island) as Domain);
  }
  const events: GameEvent[] = [{ type: "captain-raid", id, on, won, coin: won ? coin : 0 }];
  if (ship.hull <= hurt * HULL.max) {
    letGo(game, captain);
    return [...events, { type: "captain-sunk", name, called }];
  }
  ship.hull -= hurt * HULL.max;
  hasFought(ship, won);
  return [...events, ...feel(captain, won ? "won" : "lost")];
}

/** It takes a power a while to put a place it has been robbed of back in order. */
function robbed(domain: Domain): void {
  domain.strength *= 1 - RAIDING.wears;
}

// ---- What they live on

/** Take food aboard for some days, leaving an island what it needs itself. */
function provision(game: Game, captain: Captain, { stores, holding }: Depot): void {
  const { hold } = captain.ship;
  const wants = Math.ceil(mealsFor(captain.ship, COMPANY.packs)) - hold.provisions;
  const keeps = holding ? Math.ceil(appetiteOf(game, holding).perDay * SUPPLY.keeps) : 0;
  const room = Math.floor(
    (captainRoom(captain) - cargoWeight(captain.ship)) / GOODS.provisions.weight,
  );
  const n = Math.max(0, Math.min(wants, room, stores.provisions - keeps));
  stores.provisions -= n;
  hold.provisions += n;
}
