import { TRAFFIC } from "../content/boats";
import { CAPTAINS, HABITS, type Habit } from "../content/captains";
import { COMPANY } from "../content/company";
import { HULLS } from "../content/hulls";
import { DAY_SECONDS, DISC, ROUGH } from "../content/tuning";
import { classFor, fitOut, isEnemy, isSafe, match, roadstead, sightOf } from "./boats";
import { hasSailed } from "./crews";
import { crossingBar, withoutGuide } from "./deep-passage";
import { canPlot, crossingNeeded, passCrossing, reachableWaters } from "./deeps";
import { crossingAt, depthAt, watersOf } from "./depths";
import { clearWaterNear } from "./field";
import { callHome, placeOf, trackOf, wayTo } from "./fleets";
import { dist, type Vec } from "./geometry";
import { handlingFor } from "./handling";
import { depotHere, depotOn, holdingOn } from "./holdings";
import { calls } from "./itinerary";
import { reasonable } from "./reasonableSea";
import { bandOrHub, easyAtHub, landOf, onRim } from "./regions";
import { seedRng } from "./rng";
import type { Ship } from "./sailing";
import {
  type Boat,
  type Captain,
  type Fleet,
  type Game,
  type GameEvent,
  type Leg,
  type Order,
  ticksIn,
} from "./state";
import { strengthOf } from "./strength";
import { type Access, accessOf, highest } from "./waterway";
import { regionAt } from "./world";

/**
 * Fleets as they are met: one boat each, for as long as the player is near enough to look (T-601).
 * And captains, in the same way (T-702).
 */

const fleetOf = (game: Game, { fleet }: Boat): Fleet | null =>
  game.fleets.find((f) => f.id === fleet) ?? null;

/** How near the player anything has to come to be a boat: just out of sight, however good the eyes aboard. */
const nearFor = (game: Game) => Math.max(TRAFFIC.appear[1], sightOf(game) * 1.1);

/** Give a boat to every fleet that has come near enough to the player and hasn't got one. */
export function callFleets(game: Game): void {
  const near = nearFor(game);
  for (const fleet of game.fleets) {
    const at = placeOf(game, fleet);
    if (
      dist(at, game.ship) > near ||
      !isSafe(at) ||
      (fleet.why !== "trade" && reasonable(game.world, at))
    )
      continue;
    if (!game.boats.some((b) => b.fleet === fleet.id)) {
      const boat = boatOf(game, fleet, at);
      if ((fleet.why === "trade" && !isEnemy(game, boat)) || !reasonable(game.world, boat.ship))
        game.boats.push(boat);
    }
  }
}

/**
 * The boat a fleet is seen as. What it looks like is up to the fleet and not to chance, so that one
 * lost from sight and met again is the same ship.
 */
function boatOf(game: Game, { id, by, why, strength, to, robbed }: Fleet, at: Vec): Boat {
  const { seed, world } = game;
  const rng = seedRng(`fleet:${seed}:${id}`);
  const waters = bandOrHub(regionAt(world, at));
  const band = easyAtHub(waters);
  const kind = why === "trade" ? "trader" : "patrol";
  const { cls, gadgets } = classFor(kind, by, waters);
  const build = match(rng, cls, band, [1, 1], strength, gadgets);
  const island = landOf(game, to);
  const heading = Math.atan2(island.y - at.y, island.x - at.x);
  const clear = clearWaterNear(world, at, HULLS[build.kind].radius, 0, heading);
  const boat = fitOut(game, rng, kind, band, build, clear);
  boat.ship.heading = heading;
  boat.bound = roadstead(game, island, boat.ship);
  if (robbed) boat.coin = 0;
  return Object.assign(boat, { flag: by, fleet: id });
}

/** Whether a boat has something better to do than chase anybody. */
export function isOnErrand(game: Game, boat: Boat): boolean {
  const fleet = fleetOf(game, boat);
  return fleet !== null && fleet.why !== "patrol";
}

/** The boat of whichever fleet is on its way to take this island, if it has one. */
export function boatBoundFor(game: Game, island: number): Boat | null {
  const sent = game.fleets.find((f) => f.why === "attack" && f.to === island);
  return game.boats.find((b) => sent && b.fleet === sent.id) ?? null;
}

/** After a fight, a fleet is no stronger than the ship that is left, and nor is the raid it is. */
export function countLosses(game: Game, boat: Boat): void {
  const fleet = fleetOf(game, boat);
  if (!fleet) return;
  fleet.strength = Math.min(fleet.strength, strengthOf(boat.ship));
  const raid = fleet.why === "attack" ? holdingOn(game, fleet.to)?.raid : null;
  if (raid) raid.strength = fleet.strength;
}

/** A fleet gives up its coin once, however often it is lost from sight and met again. */
export function wasRobbed(game: Game, boat: Boat): void {
  const fleet = fleetOf(game, boat);
  if (fleet) fleet.robbed = true;
}

/** A fleet's boat has been beaten, and that is the end of the fleet, and of the raid if it was one. */
export function loseFleet(game: Game, boat: Boat): void {
  callHome(game, (f) => f.id === boat.fleet);
}

// ---- Captains

export const boatOfCaptain = (game: Game, { id }: Captain): Boat | null =>
  game.boats.find((b) => b.captain === id) ?? null;

export const beingPutBack = (game: Game, captain: Captain) =>
  captain.putBack === true && game.tick < captain.ready;

function dailyPace({ ship, habit }: Captain): number {
  const { pace = 1 }: Habit = HABITS[habit];
  const how = handlingFor(ship, false);
  const speed = HULLS[ship.kind].speed * Math.max(how.speed, how.thrust) * CAPTAINS.pace * pace;
  return speed * DAY_SECONDS;
}

/** Days it would take a captain to get to an island, with the ship as it is. */
export function sailDays(game: Game, captain: Captain, to: number, from = captain.island): number {
  return wayTo(game, from, to, routeAccess(game, captain.ship)) / dailyPace(captain);
}

/** Send a captain to an island, from wherever they are nearest. They are a number until somebody looks. */
export function setOut(game: Game, captain: Captain, to: number, from = captain.island): void {
  const target = landOf(game, to);
  if (crossingBar(game, captain.ship, landOf(game, from), target)) return;
  const pace = dailyPace(captain);
  const access = routeAccess(game, captain.ship);
  const days = wayTo(game, from, to, access) / pace;
  // Never there already, so that there is a way to be on.
  const lands = game.tick + Math.max(2 * TRAFFIC.think, ticksIn(days));
  Object.assign(captain, {
    island: to,
    leg: {
      from,
      left: game.tick,
      lands,
      pace,
      ...(accessOf(captain.ship) === "ocean" && access === "deep" && { rim: true }),
    },
  });
}

/** The end of a captain's way, if they are on one. The crew has learnt what there was to learn on it. */
export function endLeg(game: Game, captain: Captain): void {
  const { ship, leg, island } = captain;
  if (leg) hasSailed(ship, wayTo(game, leg.from, island, routeAccess(game, ship, leg)));
  captain.leg = null;
}

/** Where a captain is, by the numbers. */
export const whereabouts = (game: Game, { leg, island, course, ship }: Captain): Vec =>
  course
    ? ship
    : leg
      ? placeOf(game, { ...leg, to: island }, routeAccess(game, ship, leg))
      : landOf(game, island);

export function selectedVessel(game: Game, captain?: Captain): Ship {
  if (!captain) return game.ship;
  const boat = boatOfCaptain(game, captain);
  if (boat) return boat.ship;
  const { x, y } = whereabouts(game, captain);
  return { ...captain.ship, x, y };
}

/** Use the boat's actual displacement in sight and the timed track elsewhere.
 * A captain's own ship is authoritative when the boat disappears. */
export function captainCrossing(
  game: Game,
  captain: Captain,
  ship: Ship,
  from: Vec,
  ticks = 1,
): GameEvent | null {
  if (crossingBar(game, ship, from, ship)) {
    Object.assign(ship, { x: from.x, y: from.y, sail: 0, speed: 0, turn: 0, rudder: 0 });
    putBack(game, captain, ship, captain.leg?.from ?? captain.island);
    return { type: "captain-idle", id: captain.id, why: "deep" };
  }
  const { course } = captain;
  const c = crossingAt(game.world, ship);
  if (!c) {
    if (ship.departure !== undefined && depthAt(game.world, ship) === "shallow") {
      delete ship.departure;
      delete captain.ship.departure;
    }
    return null;
  }
  const back = passCrossing(game, ship, c, from, ticks, course);
  captain.ship.hull = ship.hull;
  if (ship.departure === undefined) delete captain.ship.departure;
  else captain.ship.departure = ship.departure;
  if (ship.hull <= 0) {
    letGo(game, captain);
    return { type: "captain-sunk", name: captain.name, called: captain.called };
  }
  if (!back) return null;
  putBack(game, captain, ship);
  return { type: "turned-back" };
}

function putBack(game: Game, captain: Captain, ship: Ship, port?: number) {
  const { course } = captain;
  captain.ready = game.tick + ticksIn(ROUGH.turnDays);
  captain.putBack = true;
  const { x, y, heading } = ship;
  Object.assign(captain.ship, { x, y, heading });
  if (course)
    captain.course = {
      x,
      y,
      speed: course.speed,
      arrived: true,
      ...(course.from !== undefined && { from: course.from }),
    };
  else {
    captain.order = null;
    captain.leg = null;
    captain.island = port ?? nearestIsland(game, ship, ship);
  }
}

export function crossingOnLeg(game: Game, captain: Captain, ticks: number) {
  const { leg, ship, island } = captain;
  if (!leg || captain.course || boatOfCaptain(game, captain) || !ticks) return null;
  const track = trackOf(game, { ...leg, to: island }, routeAccess(game, ship, leg));
  const at = track(game.tick);
  return captainCrossing(
    game,
    captain,
    { ...ship, ...at, anchored: false },
    track(game.tick - ticks),
    ticks,
  );
}

/** The island nearest a place, leaving out the hub, where nobody goes. */
export function nearestIsland(game: Game, at: Vec, ship?: Ship): number {
  const { world } = game;
  const rim = ship && withoutGuide(game);
  const reachable = ship && accessOf(ship) !== "ocean" ? reachableWaters(world, ship, at) : null;
  const shelves = reachable && watersOf(world).shelves;
  let best = -1;
  let nearest = Number.POSITIVE_INFINITY;
  for (const island of world.islands) {
    const d = dist(island, at);
    const sea = world.regions[island.region];
    if (rim && sea && !onRim(sea)) continue;
    if (d >= nearest || world.regions[island.region]?.ring === "hub") continue;
    const shelf = shelves?.[island.region];
    if (reachable && (!shelf || !reachable.has(shelf))) continue;
    best = island.id;
    nearest = d;
  }
  return best < 0 && ship ? nearestIsland(game, at) : best;
}

/** Every island of the player's, home first. */
const islandsOf = (game: Game): number[] => [game.home, ...game.holdings.map((h) => h.island)];

/** In company it is the boat that counts, otherwise the island on the orders. */
function orderFrom(game: Game, captain: Captain) {
  const boat = boatOfCaptain(game, captain);
  return landOf(game, boat ? nearestIsland(game, boat.ship, captain.ship) : captain.island);
}

function stopsFor(game: Game, order: Order): Vec[] {
  switch (order.kind) {
    case "supply":
      return calls(order).map((id) => landOf(game, id));
    case "patrol":
      return islandsOf(game)
        .map((id) => landOf(game, id))
        .filter((i) => i.region === order.region);
    case "escort":
      return [game.ship];
    case "raid":
      return game.domains.filter((d) => d.by === order.on).map((d) => landOf(game, d.island));
  }
}

export function isTooDeep(game: Game, captain: Captain, order: Order): boolean {
  const from = orderFrom(game, captain);
  const canGet = (at: Vec) => canRoute(game, captain.ship, from, at);
  const stops = stopsFor(game, order);
  return order.kind === "supply" ? !stops.every(canGet) : stops.length > 0 && !stops.some(canGet);
}

/** On a run every call must be possible. For a raid any target will do. */
export function orderNeeds(game: Game, captain: Captain, order: Order) {
  const from = orderFrom(game, captain);
  const stops = stopsFor(game, order).filter((at) => !canRoute(game, captain.ship, from, at));
  if (accessOf(captain.ship) === "ocean") {
    const stop = stops[0];
    if (stop) return crossingBar(game, captain.ship, from, stop);
  }
  const needs = stops.map((at) => crossingNeeded(game.world, from, at) || Infinity);
  return order.kind === "supply" ? Math.max(...needs) : Math.min(...needs);
}

/** The harbour of the player's nearest an island, that a ship can get to if there is one. There is always home. */
export function harbourNear(game: Game, island: number, ship?: Ship): number {
  const all = islandsOf(game).filter((id) => depotOn(game, id)?.harbour);
  const from = landOf(game, island);
  const open = ship ? all.filter((id) => canRoute(game, ship, from, landOf(game, id))) : all;
  const choices = open.length ? open : all;

  const far = (id: number) => wayTo(game, island, id, ship && routeAccess(game, ship));
  return choices.reduce((best, id) => (far(id) < far(best) ? id : best));
}

/** Make for the nearest harbour of the player's, from wherever they are. */
export function goHome(game: Game, captain: Captain): void {
  const island = nearestIsland(game, whereabouts(game, captain), captain.ship);
  setOut(game, captain, harbourNear(game, island, captain.ship), island);
}

/** Whether a captain is somewhere to be met: on a way, or with orders that keep them out of harbour. */
const isOut = (game: Game, { leg, order, ready }: Captain): boolean =>
  leg !== null || (game.tick >= ready && (order?.kind === "escort" || order?.kind === "patrol"));

/** Give a boat to every captain who is out and near enough, and see to those who have one. */
export function callCaptains(game: Game): void {
  const near = nearFor(game);
  for (const captain of game.captains) {
    const boat = boatOfCaptain(game, captain);
    if (boat) {
      keepUp(game, captain, boat);
      continue;
    }
    if (!isOut(game, captain)) continue;
    const at = whereabouts(game, captain);
    // They go wherever there is land, which is farther out than other people think wise.
    if (dist(at, game.ship) > near || Math.hypot(at.x, at.y) > DISC.radius - TRAFFIC.lost) continue;
    const met = boatFor(game, captain, at);
    Object.assign(captain.ship, { x: met.ship.x, y: met.ship.y });
    game.boats.push(met);
  }
}

/** What the boat and the captain's own ship have in common, copied so that neither changes the other. */
const conditionOf = ({ hold, gear, ...ship }: Ship) => ({
  ...{ kind: ship.kind, hands: ship.hands, hull: ship.hull, rig: ship.rig },
  ...{ hungry: ship.hungry, meal: ship.meal, xp: ship.xp },
  ...{ drive: ship.drive, fire: ship.fire, charge: ship.charge },
  ...(ship.departure !== undefined && { departure: ship.departure }),
  ...(ship.tarred && { tarred: ship.tarred }),
  ...(ship.clay && { clay: ship.clay }),
  hold: { ...hold },
  gear: [...gear],
});

/** The boat a captain is seen as: their own ship, nobody else's idea of it. */
export function boatFor(game: Game, captain: Captain, at: Vec): Boat {
  const { id, called, ship, island } = captain;
  const to = landOf(game, island);
  const heading = Math.atan2(to.y - at.y, to.x - at.x);
  const clear = clearWaterNear(game.world, at, HULLS[ship.kind].radius, 0, heading);
  const afloat = { speed: 0, turn: 0, rudder: 0, sail: 2, anchored: false, aground: null } as const;
  return {
    id: game.nextBoat++,
    kind: "patrol",
    name: called,
    ship: { ...conditionOf(ship), ...afloat, ...clear, heading },
    coin: 0,
    bound: null,
    mood: "sailing",
    shy: 0,
    captain: id,
  };
}

/**
 * The boat is as the captain's ship is, and the captain is where the boat is. One with no reason to
 * be out goes from sight once it is in harbour.
 */
function keepUp(game: Game, captain: Captain, boat: Boat): void {
  const { x, y, heading } = boat.ship;
  const { leg, order } = captain;
  // Anybody else's way is counted at the end of it, seen or not.
  if (!captain.course && order?.kind === "escort")
    hasSailed(captain.ship, dist(captain.ship, boat.ship));
  Object.assign(boat.ship, conditionOf(captain.ship));
  Object.assign(captain.ship, { x, y, heading });
  if (captain.course) return;
  if (order?.kind === "escort") {
    keepPlace(game, captain, boat);
    return;
  }
  const isDone = leg === null && (order === null || order.kind === "raid");
  if (isDone && (boat.ship.anchored || dist(boat.ship, game.ship) > sightOf(game)))
    game.boats = game.boats.filter((b) => b !== boat);
}

/**
 * An escort is in harbour when the player is, and otherwise on a way that starts near its boat and
 * ends near the player: so when the boat is lost from sight, the number goes on from there.
 */
function keepPlace(game: Game, captain: Captain, boat: Boat): void {
  const depot = depotHere(game);
  if (depot?.harbour && dist(boat.ship, game.ship) <= COMPANY.beside)
    Object.assign(captain, { island: depot.island, leg: null });
  else
    setOut(
      game,
      captain,
      nearestIsland(game, game.ship, captain.ship),
      nearestIsland(game, boat.ship, captain.ship),
    );
}

/** A captain of the player's no more, and nor is the boat, if there was one. */
export function letGo(game: Game, captain: Captain): void {
  game.captains = game.captains.filter((c) => c !== captain);
  game.boats = game.boats.filter((b) => b.captain !== captain.id);
}

/** The dates and the track must still agree if a pilot comes aboard mid-voyage. */
export function routeAccess(game: Game, ship: Ship, leg?: Leg): Access {
  const draft = accessOf(ship);
  if (draft !== "ocean") return draft;
  return (leg ? leg.rim : withoutGuide(game)) ? "deep" : { draft, fitness: highest };
}
export function canRoute(game: Game, ship: Ship, from: Vec, to: Vec) {
  if (crossingBar(game, ship, from, to)) return false;
  return canPlot(game.world, ship, from, to);
}
