import { CAPTAINS, PATROL, RAIDING, SUPPLY } from "../content/captains";
import { GOOD_IDS, GOODS, type Good, RECIPES, type Recipe } from "../content/goods";
import { CREW, HULL, RIG } from "../content/tuning";
import { captainRoom, captainStrength, feel, keepsCompany, makeUp, quit } from "./captains";
import { weightOf } from "./cargo";
import { boatOfCaptain, endLeg, goHome, isTooDeep, sailDays, setOut } from "./convoy";
import { hasFought } from "./crews";
import { wayTo } from "./fleets";
import { turnBack } from "./forays";
import { type Depot, depotOn, holdingOn, shelve } from "./holdings";
import { inPort } from "./port";
import { heldIn, regionOf } from "./regions";
import type { Ship } from "./sailing";
import { appetiteOf } from "./stability";
import { type Captain, type Game, type GameEvent, type Order, ticksIn } from "./state";
import { effectsAboard } from "./trades";

/** Where captains go, and what they carry there (T-702). They are numbers in a list, as fleets are. */

const _DAY = ticksIn(1);

// ---- Getting about

const isOurs = (game: Game, island: number): boolean =>
  island === game.home || holdingOn(game, island) !== null;

const isHarbour = (game: Game, island: number): boolean => depotOn(game, island)?.harbour === true;

/** Every island of the player's, home first. */
const islandsOf = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

const nearestTo = (game: Game, from: number, islands: readonly number[]): number | undefined =>
  islands.toSorted((a, b) => wayTo(game, from, a) - wayTo(game, from, b))[0];

/** What the crew eats in this many days at sea. */
export const mealsFor = (ship: Ship, days: number): number =>
  ship.hands * CREW.eats * effectsAboard(ship).appetite * days;

/** Everything a captain does about the ship and the sea now, if they are in harbour. */
export function sailOn(game: Game, captain: Captain, days: number): GameEvent[] {
  const { leg, order, ship } = captain;
  if (leg) return [];
  if (isHarbour(game, captain.island)) {
    if (ship.hull < HULL.max || ship.rig < RIG.max) mend(captain, days);
    makeUp(game, captain);
  }
  if (game.tick < captain.ready) return [];
  if (keepsCompany(captain)) return [];
  const hasHadEnough = captain.loyalty <= 0;
  if (hasHadEnough && isHarbour(game, captain.island)) return quit(game, captain);
  if (hasHadEnough || !isOurs(game, captain.island)) goHome(game, captain);
  else if (order && isTooDeep(game, captain, order)) return turnBack(game, captain);
  else if (order?.kind === "supply") carry(game, captain, order);
  else if (order?.kind === "patrol") watch(game, captain, order.region);
  return [];
}

/** Put a captain who is due ashore. If it isn't the player's any more they find out now, and don't stay. */
export function land(game: Game, captain: Captain): void {
  const { ship, island, order, leg } = captain;
  if (keepsCompany(captain) || !leg || game.tick < leg.lands) return;
  endLeg(game, captain);
  const depot = depotOn(game, island);
  captain.ready = game.tick + (depot ? ticksIn(CAPTAINS.turnround) : 0);
  if (!depot) return;
  if (depot.holding) callOn(game, depot.holding);
  if (depot.harbour) Object.assign(ship, { meal: 0, hungry: false });
  if (order?.kind !== "supply") {
    putAshore(captain, depot);
    return;
  }
  if (island === order.to) unload(captain, depot, crewFood(game, captain, order.from));
  if (island === order.from) unload(captain, depot, 0);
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
  if (leg ? isMoored(game, captain) : isHarbour(game, island)) {
    Object.assign(ship, { meal: 0, hungry: false });
    return;
  }
  if (!leg && !keepsCompany(captain)) return;
  ship.meal += mealsFor(ship, days);
  while (ship.meal >= 1 && ship.hold.provisions > 0) {
    ship.meal -= 1;
    ship.hold.provisions -= 1;
  }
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

// ---- Supply runs

type Supply = Extract<Order, { kind: "supply" }>;

/** What a workshop turns into goods, and the goods it turns it into. */
const REFINING = Object.values<Recipe>(RECIPES).filter(({ makes }) => "good" in makes);
const REFINED = REFINING.flatMap(({ makes }) => ("good" in makes ? [makes.good] : []));

/** Ready to leave one end of a run for the other, or to go to where it begins. */
function carry(game: Game, captain: Captain, { from, to }: Supply): void {
  const { island } = captain;
  if (island === from) {
    fill(game, captain, from, to);
    setOut(game, captain, to);
    return;
  }
  if (island === to) bringBack(game, captain, from, to);
  setOut(game, captain, from);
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
  const fits = Math.floor((captainRoom(captain) - weightOf(hold)) / GOODS[good].weight);
  const amount = Math.min(most, fits);
  if (amount > 0) hold[good] -= shelve(depot, good, -amount);
}

/** Load what the other end is short of, food first, once whatever came back is ashore. */
function fill(game: Game, captain: Captain, from: number, to: number): void {
  const [here, there] = [depotOn(game, from) as Depot, depotOn(game, to) as Depot];
  const { ship } = captain;
  unload(captain, here, 0);
  const spare = (good: Good) => here.stores[good] - keptAt(game, here, good);
  // What they eat on the way there and back is on top of what they bring.
  const eats = 2 * crewFood(game, captain, to);
  const food = eats + shortOf(game, there, "provisions") - ship.hold.provisions;
  take(captain, here, "provisions", Math.min(food, spare("provisions")));
  for (const good of GOOD_IDS)
    if (good !== "provisions" && here.stores[good] > 0)
      take(
        captain,
        here,
        good,
        Math.min(shortOf(game, there, good) - ship.hold[good], spare(good)),
      );
  if (ship.hold.provisions > 0) ship.hungry = false;
}

/** On the way back, anything but food that the other end is short of, or that a workshop here makes. */
function bringBack(game: Game, captain: Captain, from: number, to: number): void {
  const [here, there] = [depotOn(game, to) as Depot, depotOn(game, from) as Depot];
  for (const good of GOOD_IDS) {
    if (good === "provisions" || here.stores[good] === 0) continue;
    const made = here.workshop && REFINED.includes(good);
    const stocks = Math.min(made ? SUPPLY.stocks : 0, there.room) - there.stores[good];
    const lacks = Math.max(stocks, shortOf(game, there, good));
    take(captain, here, good, Math.min(lacks, here.stores[good] - keptAt(game, here, good)));
  }
}

/** What a place keeps for itself: some days of food, and whatever its workshop could use. */
export function keptAt(game: Game, depot: Depot, good: Good): number {
  if (good !== "provisions") return usedAt(depot, good);
  const { holding } = depot;
  return holding ? Math.ceil(appetiteOf(game, holding).perDay * SUPPLY.keeps) : 0;
}

/** What a captain would bring a place, if there were enough. Home likes some of everything, and any food. */
export function shortOf(game: Game, depot: Depot, good: Good): number {
  const { holding, stores, room } = depot;
  if (good !== "provisions") {
    const wants = Math.max(usedAt(depot, good), holding ? 0 : SUPPLY.stocks);
    return Math.min(wants, room) - stores[good];
  }
  if (!holding) return Number.POSITIVE_INFINITY;
  const { perDay, grows, given } = appetiteOf(game, holding);
  return Math.min(room, Math.ceil((perDay - grows - given) * SUPPLY.fills)) - stores.provisions;
}

/** How much of a good the workshop there could use: for more of what is on its queue, or for anything if it is idle. */
function usedAt({ workshop, jobs }: Depot, good: Good): number {
  if (!workshop) return 0;
  const queued = new Set(
    jobs.flatMap((job) => ("recipe" in job && job.ticks > 0 ? [job.recipe] : [])),
  );
  const work: Recipe[] = queued.size > 0 ? [...queued].map((id) => RECIPES[id]) : REFINING;
  return work.reduce((sum, { needs }) => sum + (needs[good] ?? 0), 0) * SUPPLY.batches;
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
  setOut(game, captain, nearestTo(game, island, bases) as number);
}

export const isWatching = (
  game: Game,
  { order, leg, island, ship }: Captain,
  region: number,
): boolean =>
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
  return game.captains.flatMap((captain): GameEvent[] => {
    const { order } = captain;
    const over =
      (order?.kind === "supply" && (order.from === island || order.to === island)) ||
      (order?.kind === "patrol" && heldIn(game, order.region) === 0);
    if (!over) return [];
    captain.order = null;
    return [{ type: "captain-idle", id: captain.id, why: "island" }];
  });
}
