import { CAPTAINS, PATROL, RAIDING, SUPPLY } from "../content/captains";
import { GOOD_IDS, type Good, RECIPES, type Recipe } from "../content/goods";
import { BUILDINGS } from "../content/holdings";
import { CREW, HULL, RIG } from "../content/tuning";
import { captainRoom, captainStrength, feel, keepsCompany, makeUp, quit } from "./captains";
import { fitsOn, settleFuel } from "./cargo";
import { boatOfCaptain, endLeg, goHome, isTooDeep, sailDays, setOut } from "./convoy";
import { hasFought } from "./crews";
import { wayTo } from "./fleets";
import { turnBack } from "./forays";
import { type Depot, depotOn, holdingOn, shelve } from "./holdings";
import { calls, materials } from "./itinerary";
import { exchange, marketPort } from "./market-route";
import { inPort } from "./port";
import { heldIn, regionOf } from "./regions";
import type { Ship } from "./sailing";
import { appetiteOf } from "./stability";
import { type Captain, type Game, type GameEvent, type Order, ticksIn } from "./state";
import { effectsAboard } from "./trades";
import { accessOf } from "./waterway";

/** Where captains go, and what they carry there (T-702). They are numbers in a list, as fleets are. */

const _DAY = ticksIn(1);

// ---- Getting about

const isOurs = (game: Game, island: number): boolean =>
  island === game.home || holdingOn(game, island) !== null;

const isHarbour = (game: Game, island: number): boolean => depotOn(game, island)?.harbour === true;

/** Every island of the player's, home first. */
const islandsOf = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

/** What the crew eats in this many days at sea. */
export const mealsFor = (ship: Ship, days: number): number =>
  ship.hands * CREW.eats * effectsAboard(ship).appetite * days;

/** Everything a captain does about the ship and the sea now, if they are in harbour. */
export function sailOn(game: Game, captain: Captain, days: number): GameEvent[] {
  const { leg, order, ship } = captain;
  if (leg || captain.course) return [];
  if (isHarbour(game, captain.island)) {
    if (ship.hull < HULL.max || ship.rig < RIG.max) mend(captain, days);
    makeUp(game, captain);
  }
  if (game.tick < captain.ready) return [];
  if (keepsCompany(captain)) return [];
  const hasHadEnough = captain.loyalty <= 0;
  if (hasHadEnough && isHarbour(game, captain.island)) return quit(game, captain);
  if (!hasHadEnough && order?.kind === "supply" && order.market) {
    if (!marketPort(game, order.to) || !isOurs(game, order.from))
      return endMarket(game, captain, order);
    if (isTooDeep(game, captain, order)) return turnBack(game, captain);
    if (captain.island !== order.from) setOut(game, captain, order.from);
    else loadMarket(game, captain, order);
    return [];
  }
  if (hasHadEnough || !isOurs(game, captain.island)) goHome(game, captain);
  else if (order && isTooDeep(game, captain, order)) return turnBack(game, captain);
  else if (order?.kind === "supply") carry(game, captain, order);
  else if (order?.kind === "patrol") watch(game, captain, order.region);
  return [];
}

/** Put a captain who is due ashore. If it isn't the player's any more they find out now, and don't stay. */
export function land(game: Game, captain: Captain): GameEvent[] {
  const { ship, island, order, leg } = captain;
  if (captain.course || keepsCompany(captain) || !leg || game.tick < leg.lands) return [];
  endLeg(game, captain);
  if (order?.kind === "supply" && order.market && island === order.to) {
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
  if (order.workshop || order.stops) {
    deliver(game, captain, depot, order, leg.loaded ?? leg.from);
    return [];
  }
  if (island === order.to) unload(captain, depot, crewFood(game, captain, order.from));
  if (island === order.from) {
    const food = order.market ? ration(game, captain, [order.to, order.from]) : 0;
    unload(captain, depot, food);
  }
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
  if (!here || !order.market) return;
  const food = ration(game, c, [order.to, order.from]);
  unload(c, here, food);
  const { hold } = c.ship;
  take(c, here, "provisions", food - hold.provisions);
  const { sell, buy } = order.market;
  take(c, here, sell, here.stores[sell]);
  if (hold[sell] > (sell === "provisions" ? food : 0) || (buy && here.stores[buy] < here.room))
    setOut(game, c, order.to);
}

function deliver(game: Game, c: Captain, depot: Depot, order: Supply, from: number) {
  const { hold } = c.ship;
  const id = depot.island;
  if (id === order.from) {
    unload(c, depot, 0);
    delete c.pickups;
    return;
  }
  if (order.workshop) {
    if (id === order.to && from === order.from) supplyWorks(game, c, depot);
    return;
  }
  const ports = calls(order);
  const at = ports.indexOf(id);
  const stop = order.stops?.[at - 1];
  if (!c.pickups || !stop || ports[at - 1] !== from) return;
  const { good, amount, target } = stop;
  const food = good === "provisions" ? ration(game, c, [...ports.slice(at + 1), order.from]) : 0;
  const available = hold[good] - food - (c.pickups?.[good] ?? 0);
  const wanted = amount - (target ? depot.stores[good] : 0);
  hold[good] -= shelve(depot, good, Math.max(0, Math.min(available, wanted)));
}

/** A new building might already stand there by the time we arrive. Only pay out of local stores. */
function supplyWorks(game: Game, c: Captain, d: Depot) {
  const h = d.holding;
  if (!h) return;
  if (!d.workshop && h.building?.id !== "workshop") {
    for (const [good, n] of materials) {
      const load = Math.min(c.ship.hold[good], Math.max(0, n - d.stores[good]));
      c.ship.hold[good] -= shelve(d, good, load);
    }
    if (h.building || materials.some(([g, n]) => d.stores[g] < n)) return;
    if (!game.testing) for (const [g, n] of materials) shelve(d, g, -n);
    h.building = { id: "workshop", ready: game.tick + ticksIn(BUILDINGS.workshop.days) };
  }
  finishDelivery(game, c);
}

function finishDelivery(game: Game, c: Captain) {
  c.order = c.after ?? null;
  delete c.after;
  if (c.island !== game.home) setOut(game, c, game.home);
}

function runItinerary(game: Game, c: Captain, o: Supply) {
  const ports = calls(o);
  const i = ports.indexOf(c.island);
  const here = depotOn(game, c.island);
  if (!here) return;
  // A ship given a new loop may already be at a drop. Visit the source before any calls.
  if (i < 0 || (i > 0 && o.stops && !c.pickups)) {
    setOut(game, c, o.from);
    return;
  }
  if (i > 0) {
    const pickup = o.stops?.[i - 1]?.pickup;
    if (pickup) {
      const { good, amount } = pickup;
      const before = c.ship.hold[good];
      take(c, here, good, amount);
      c.pickups ??= {};
      const picked = c.pickups;
      picked[good] = (picked[good] ?? 0) + c.ship.hold[good] - before;
    }
    setOut(game, c, ports[i + 1] ?? o.from);
    return;
  }

  const there = depotOn(game, o.to);
  if (!there) return;
  if (o.workshop && (there.workshop || there.holding?.building?.id === "workshop")) {
    finishDelivery(game, c);
    return;
  }
  unload(c, here, 0);
  delete c.pickups;
  const { hold } = c.ship;
  const food = ration(game, c, [...ports.slice(1), o.from]);
  if (o.workshop) {
    // Wait at the source if nothing useful can be shipped yet.
    const needed = materials.filter(([g, n]) => there.stores[g] < n);
    if (needed.length && !needed.some(([g]) => here.stores[g] > 0 || hold[g] > 0)) return;
    if (!needed.length && there.holding?.building) return;
  }
  take(c, here, "provisions", food - hold.provisions);
  if (o.workshop) {
    for (const [g, n] of materials) take(c, here, g, n - there.stores[g] - hold[g]);
  } else {
    c.pickups = {};
    const wanted: Partial<Record<Good, number>> = { provisions: food };
    for (const stop of o.stops ?? []) {
      const d = depotOn(game, stop.island);
      if (!d) continue;
      const { good, amount, target } = stop;
      const room = d.room - d.stores[good];
      const need = Math.max(0, Math.min(room, amount - (target ? d.stores[good] : 0)));
      wanted[good] = (wanted[good] ?? 0) + need;
      take(c, here, good, wanted[good] - hold[good]);
    }
  }
  setOut(game, c, o.to);
}

/** What a workshop turns into goods, and the goods it turns it into. */
const REFINING = Object.values<Recipe>(RECIPES).filter(({ makes }) => "good" in makes);
const REFINED = REFINING.flatMap(({ makes }) => ("good" in makes ? [makes.good] : []));

/** Ready to leave one end of a run for the other, or to go to where it begins. */
function carry(game: Game, captain: Captain, order: Supply): void {
  if (order.workshop || order.stops) {
    runItinerary(game, captain, order);
    return;
  }
  const { from, to, cargo } = order;
  const { island } = captain;
  if (cargo && (island === from || island === to)) {
    const outward = island === from;
    const destination = outward ? to : from;
    const here = depotOn(game, island);
    const there = depotOn(game, destination);
    if (!here || !there) return;
    const food = crewFood(game, captain, destination) * (outward ? 2 : 1);
    unload(captain, here, food);
    take(
      captain,
      here,
      "provisions",
      Math.min(here.stores.provisions, food - captain.ship.hold.provisions),
    );
    const goods = outward ? cargo.out : cargo.back;
    // Give each requested good a share first. Use any spare space in the chosen order.
    const available = (good: Good) => Math.min(here.stores[good], there.room - there.stores[good]);
    const loads = goods
      .map((good) => ({ good, left: available(good) }))
      .filter((load) => load.left > 0);
    for (const [i, load] of loads.entries()) {
      const { good, left } = load;
      const room = fitsOn(captain.ship, captainRoom(captain), good);
      const share = Math.min(left, Math.floor(room / (loads.length - i)));
      take(captain, here, good, share);
      load.left -= share;
    }
    for (const { good, left } of loads) take(captain, here, good, left);
    setOut(game, captain, destination);
    return;
  }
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
  settleFuel(captain.ship);
  const fits = fitsOn(captain.ship, captainRoom(captain), good);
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
    if (captain.after && calls(captain.after).includes(island)) delete captain.after;
    const over =
      (order?.kind === "supply" && calls(order).includes(island)) ||
      (order?.kind === "patrol" && heldIn(game, order.region) === 0);
    if (!over) return [];
    delete captain.pickups;
    captain.order = captain.after ?? null;
    delete captain.after;
    if (captain.order) return [];
    return [{ type: "captain-idle", id: captain.id, why: "island" }];
  });
}
