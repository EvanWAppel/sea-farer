import { CAPTAINS, PATROL, RAIDING, SUPPLY } from "../content/captains";
import { DRIVES } from "../content/drives";
import { GOOD_IDS, type Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { rules as blue } from "../content/seas/blue-murder-words";
import { CREW, DAY_SECONDS, HULL, RIG } from "../content/tuning";
import { captainRoom, captainStrength, feel, keepsCompany, makeUp, quit } from "./captains";
import { fitsOn, settleFuel } from "./cargo";
import { boatOfCaptain, endLeg, goHome, isTooDeep, sailDays, setOut } from "./convoy";
import { hasFought } from "./crews";
import { wayTo } from "./fleets";
import { turnBack } from "./forays";
import { type Depot, depotOn, holdingOn, shelve } from "./holdings";
import { calls } from "./itinerary";
import { exchange, marketPort } from "./market-route";
import { inPort } from "./port";
import { heldIn, regionOf } from "./regions";
import type { Ship } from "./sailing";
import { dayOff, holiday } from "./seas/blue-effects";
import { type Captain, type Game, type GameEvent, type Supply, ticksIn } from "./state";
import { effectsAboard } from "./trades";
import { accessOf } from "./waterway";

/** Where captains go, and what they carry there (T-702). They are numbers in a list, as fleets are. */

// ---- Getting about

const isOurs = (game: Game, island: number): boolean =>
  island === game.home || holdingOn(game, island) !== null;

const isHarbour = (game: Game, island: number): boolean => depotOn(game, island)?.harbour === true;

/** Every island of the player's, home first. */
const islandsOf = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

/** What the crew eats in this many days at sea. */
export const mealsFor = (ship: Ship, days: number): number =>
  (ship.hands * CREW.eats * effectsAboard(ship).appetite +
    (ship.drive === "horse"
      ? (DAY_SECONDS * HULLS[ship.kind].radius) / HULLS.skiff.radius / DRIVES.horse.burns.lasts
      : 0)) *
  days;

/** Everything a captain does about the ship and the sea now, if they are in harbour. */
export function sailOn(game: Game, captain: Captain, days: number): GameEvent[] {
  const { leg, order, ship } = captain;
  if (leg || captain.course || (dayOff(game) && isOurs(game, captain.island))) return [];
  if (isHarbour(game, captain.island)) {
    if (ship.hull < HULL.max || ship.rig < RIG.max)
      mend(captain, days * (holiday(game) ? blue.repair : 1));
    makeUp(game, captain);
  }
  if (game.tick < captain.ready) return [];
  if (keepsCompany(captain)) return [];
  const hasHadEnough = captain.loyalty <= 0;
  if (hasHadEnough && isHarbour(game, captain.island)) return quit(game, captain);
  if (!hasHadEnough && order?.kind === "supply") {
    if (!marketPort(game, order.to) || !isOurs(game, order.from))
      return endMarket(game, captain, order);
    if (isTooDeep(game, captain, order)) return turnBack(game, captain);
    if (captain.island !== order.from) setOut(game, captain, order.from);
    else loadMarket(game, captain, order);
    return [];
  }
  if (hasHadEnough || !isOurs(game, captain.island)) goHome(game, captain);
  else if (order && isTooDeep(game, captain, order)) return turnBack(game, captain);
  else if (order?.kind === "patrol") watch(game, captain, order.region);
  return [];
}

/** Put a captain who is due ashore. If it isn't the player's any more they find out now, and don't stay. */
export function land(game: Game, captain: Captain): GameEvent[] {
  const { ship, island, order, leg } = captain;
  if (captain.course || keepsCompany(captain) || !leg || game.tick < leg.lands) return [];
  endLeg(game, captain);
  if (order?.kind === "supply" && island === order.to) {
    const port = marketPort(game, island);
    if (!port || !isOurs(game, order.from)) return endMarket(game, captain, order);
    captain.ready = game.tick + ticksIn(CAPTAINS.turnround);
    return (leg.loaded ?? leg.from) === order.from
      ? exchange(game, captain, order, port, crewFood(game, captain, order.from))
      : [];
  }
  const depot = depotOn(game, island);
  captain.ready = game.tick + (depot ? ticksIn(CAPTAINS.turnround) : 0);
  if (!depot) return [];
  if (depot.holding) callOn(game, depot.holding);
  if (depot.harbour) Object.assign(ship, { meal: 0, hungry: false });
  if (order?.kind !== "supply") {
    putAshore(captain, depot);
    return [];
  }
  if (island === order.from) unload(captain, depot, ration(game, captain, [order.to, order.from]));
  return [];
}

/** A captain's call brings the last visit only part of the way up to now. */
function callOn(game: Game, holding: { visited: number }): void {
  holding.visited += Math.round((game.tick - holding.visited) * SUPPLY.visit);
}

/**
 * As the player's crew does: from the hold at sea, and for nothing in harbour. Hungry ones are slower.
 * Escorts and raiders are never at home anywhere else. The others are looked after wherever they stop.
 */
export function eat(game: Game, captain: Captain, days: number): void {
  const { ship, leg, island } = captain;
  if (!captain.course && (leg ? isMoored(game, captain) : isHarbour(game, island))) {
    Object.assign(ship, { meal: 0, hungry: false });
    return;
  }
  if (!leg && !keepsCompany(captain) && !captain.course) return;
  ship.meal += mealsFor(ship, days);
  while (ship.meal >= 1 && ship.hold.provisions > 0) {
    ship.meal -= 1;
    ship.hold.provisions -= 1;
  }
  if (dayOff(game) && ship.meal >= 1) ship.meal = 0;
  ship.hungry = ship.meal >= 1;
  ship.meal = Math.min(ship.meal, 1);
}

/** Beside the player in somebody else's port. */
const isMoored = (game: Game, captain: Captain): boolean =>
  boatOfCaptain(game, captain)?.ship.anchored === true && inPort(game);

/** A little each day in any harbour of the player's, out of the captain's pay. */
function mend({ ship }: Captain, days: number): void {
  ship.hull = Math.min(HULL.max, ship.hull + RAIDING.mends * days);
  ship.rig = Math.min(RIG.max, ship.rig + RAIDING.mends * days);
}

// ---- Selling voyages

/** Food stays aboard until the crew has sailed the remaining legs. */
function ration(game: Game, c: Captain, ports: number[]) {
  let at = c.island,
    days = 0;
  for (const to of ports) {
    days += sailDays(game, c, to, at);
    at = to;
  }
  return Math.ceil(mealsFor(c.ship, days) * SUPPLY.spare);
}

function endMarket(game: Game, c: Captain, order: Supply): GameEvent[] {
  c.order = null;
  if (!isOurs(game, order.from)) goHome(game, c);
  else if (c.island !== order.from) setOut(game, c, order.from);
  return [{ type: "captain-idle", id: c.id, why: "island" }];
}

function loadMarket(game: Game, c: Captain, order: Supply) {
  const here = depotOn(game, order.from);
  if (!here) return;
  const food = ration(game, c, [order.to, order.from]);
  unload(c, here, food);
  const { hold } = c.ship;
  if (c.ship.meal >= 1) {
    take(c, here, "provisions", 1 - hold.provisions);
    if (hold.provisions > 0) {
      hold.provisions--;
      c.ship.meal--;
      c.ship.hungry = false;
    }
  }
  take(c, here, "provisions", food - hold.provisions);
  const { sell, buy } = order.market;
  take(c, here, sell, here.stores[sell]);
  if (hold[sell] > (sell === "provisions" ? food : 0) || (buy && here.stores[buy] < here.room))
    setOut(game, c, order.to);
}

/** Provisions the crew wants for the way from here to there, with some over. */
const crewFood = (game: Game, captain: Captain, to: number): number =>
  Math.ceil(mealsFor(captain.ship, sailDays(game, captain, to)) * SUPPLY.spare);

/** Put everything ashore that there is room for, but this much food. */
function unload({ ship }: Captain, depot: Depot, food: number): void {
  for (const good of GOOD_IDS) {
    const most = ship.hold[good] - (good === "provisions" ? food : 0);
    if (most > 0) ship.hold[good] -= shelve(depot, good, most);
  }
}

/** Whoever carries nothing for a living has no use for whatever is left of an old cargo. */
export const putAshore = (captain: Captain, depot: Depot): void =>
  unload(captain, depot, Number.POSITIVE_INFINITY);

/** Take up to this many aboard, as far as there is room. */
function take(captain: Captain, depot: Depot, good: Good, most: number): void {
  if (most <= 0) return;
  const { hold } = captain.ship;
  settleFuel(captain.ship);
  const fits = fitsOn(captain.ship, captainRoom(captain), good);
  const amount = Math.min(most, fits);
  if (amount > 0) hold[good] -= shelve(depot, good, -amount);
}

// ---- Patrols

/** Sail round a region, or go to where that can be done from. Not in a ship that needs mending. */
function watch(game: Game, captain: Captain, region: number): void {
  const { ship, island } = captain;
  if (ship.hull < RAIDING.mend) {
    if (!isHarbour(game, island)) goHome(game, captain);
    return;
  }
  if (regionOf(game, island) === region) return;
  // Away from there, they are here to be mended, and may as well have all of it done.
  if (ship.hull < HULL.max && isHarbour(game, island)) return;
  const bases = islandsOf(game).filter((id) => regionOf(game, id) === region);
  const distance = (to: number) => wayTo(game, island, to, accessOf(ship));
  setOut(
    game,
    captain,
    bases.reduce((a, b) => (distance(a) <= distance(b) ? a : b)),
  );
}

export const isWatching = (
  game: Game,
  { order, leg, island, ship, course }: Captain,
  region: number,
): boolean =>
  !course &&
  order?.kind === "patrol" &&
  order.region === region &&
  leg === null &&
  ship.hull >= RAIDING.mend &&
  regionOf(game, island) === region &&
  isOurs(game, island);

/** What the player's patrols add to the defence of every island of the player's in a region. */
export function patrolOver(game: Game, region: number): number {
  let sum = 0;
  for (const captain of game.captains)
    if (isWatching(game, captain, region)) sum += captainStrength(captain);
  return sum;
}

/**
 * Patrols have met a raid this strong, next to what was there to meet it, and it shows. Those who
 * have `fought` it already, beside the player, have had their share.
 */
export function wearPatrols(
  game: Game,
  region: number,
  against: number,
  held: boolean,
  fought: readonly number[],
): GameEvent[] {
  const watching = game.captains.filter(
    (c) => isWatching(game, c, region) && !fought.includes(c.id),
  );
  return watching.flatMap((captain) => {
    captain.ship.hull -= PATROL.hurt * Math.min(1, against);
    hasFought(captain.ship, held);
    return feel(captain, held ? "won" : "lost");
  });
}

/** An island isn't the player's any more. No order about it stands, and whoever had one has nothing to do. */
export function forgetIsland(game: Game, island: number): GameEvent[] {
  game.industry = game.industry.filter((w) => w.island !== island);
  return game.captains.flatMap((captain): GameEvent[] => {
    const { order } = captain;
    const over =
      (order?.kind === "supply" && calls(order).includes(island)) ||
      (order?.kind === "patrol" && heldIn(game, order.region) === 0);
    if (!over) return [];
    captain.order = null;
    return [{ type: "captain-idle", id: captain.id, why: "island" }];
  });
}
