import { STARTERS, type StarterId } from "../content/drives";
import { FITTINGS, type Fitting, GADGETS } from "../content/fittings";
import {
  type Gear,
  GOOD_IDS,
  GOODS,
  type Good,
  type Goods,
  RECIPES,
  type Recipe,
} from "../content/goods";
import { HULLS, type HullId } from "../content/hulls";
import type { PowerId } from "../content/powers";
import { LOCAL } from "../content/reasonable";
import { FLEET, HULL, RIG, TICKS_PER_SECOND } from "../content/tuning";
import { moor, newShip } from "./berth";
import { newName } from "./boats";
import { capacity, cargoWeight, fitsOn, settleFuel, weightOf } from "./cargo";
import { crewFor } from "./company";
import { levelOf } from "./experience";
import { barToFit, mostHands, roomIn } from "./fittings";
import { callHome } from "./fleets";
import { dist, type Vec } from "./geometry";
import { type Depot, depotOn, harbourHere } from "./holdings";
import { spareHands } from "./people";
import { barToQueue, enqueue } from "./queue";
import { savePart } from "./refits";
import { forgetIsland } from "./routes";
import type { Ship } from "./sailing";
import {
  type Boat,
  type Game,
  type GameEvent,
  type Holding,
  type LaidUp,
  type Refusal,
  refuse,
  secondsOf,
} from "./state";
import { effectsWith } from "./trades";
import { islandById } from "./world";

/** Building, keeping and changing ships (T-501, T-505). */

/** At rest, with nobody at the helm and nothing on their minds. */
export const AT_REST = {
  anchored: true,
  aground: null,
  speed: 0,
  turn: 0,
  rudder: 0,
  sail: 0,
  hungry: false,
  meal: 0,
} as const satisfies Partial<Ship>;

/** Whether one more ship can be kept on an island, counting those on its queue or on their way. */
export function hasBerth(game: Game, island: number): boolean {
  const { laidUp, home } = game;
  const most = island === home ? FLEET.home : FLEET.away;
  const queued = depotOn(game, island)?.jobs.filter((job) => "hull" in job).length ?? 0;
  return laidUp.filter((l) => l.island === island).length + queued < most;
}

/** The weight the player could carry in this ship, with everything strange that comes along. */
const roomWith = (game: Game, ship: Ship): number => roomIn(ship) + effectsWith(game, ship).hold;

/** Ticks a ship with half a crew takes from one place to another. */
export const sailTicks = (kind: HullId, from: Vec, to: Vec): number =>
  Math.round((dist(from, to) / (HULLS[kind].speed * FLEET.pace)) * TICKS_PER_SECOND);

/** What stands in the way of building this hull here, or null if nothing does. */
export function barToBuild(game: Game, hull: HullId): Refusal | null {
  const depot = harbourHere(game);
  if (!depot) return "not-in-port";
  const { island } = depot;
  if (HULLS[hull].level > levelOf(game)) return "level";
  if (!HULLS[hull].home && !depot.yard) return "no-yard";
  if (!hasBerth(game, island)) return "no-room";
  return barToQueue(game, depot, { hull });
}

/**
 * Put a new hull on the queue of the harbour here. It is named now, and is a ship once the work
 * on it is done. Only building asks for a level: a ship that is captured or bought doesn't.
 */
export function buildShip(game: Game, hull: HullId): GameEvent[] {
  const bar = barToBuild(game, hull);
  if (bar) return refuse(bar);
  enqueue(game, harbourHere(game) as Depot, { hull }, newName(game, game.rng));
  return [];
}

/** A ship that is laid up in this harbour and ready to be used, by its place in the list. */
function keptHere(game: Game, { island }: Depot, which: number): LaidUp | null {
  const berthed = game.laidUp[which];
  return berthed?.island === island && berthed.how === "kept" ? berthed : null;
}

/** Change to a ship that is laid up here, leaving this one in its place. */
export function takeShip(game: Game, which: number): GameEvent[] {
  const depot = harbourHere(game);
  if (!depot) return refuse("not-in-port");
  const berthed = keptHere(game, depot, which);
  if (!berthed) return refuse("not-now");
  const { ship: old, called, people } = game;
  const { ship } = berthed;

  const aboard = Math.min(old.hands + ship.hands, mostHands(ship));
  // Whoever has a name comes along, and nobody means nobody to sail it.
  if (aboard < Math.max(1, people.length)) return refuse("no-hands");
  moveOver(old, ship, roomWith(game, ship));

  const { heading } = old;
  Object.assign(ship, AT_REST, clearOf(game, depot.island, ship.kind), { heading });
  Object.assign(old, AT_REST);
  game.firstDrive = false;
  delete game.course;
  game.ship = ship;
  game.called = berthed.called;
  game.work = null;
  Object.assign(berthed, { called, ship: old });
  return [];
}

/** Move hands and cargo between ships as far as there is room for them, food first. */
export function moveOver(from: Ship, to: Ship, room: number): void {
  const hands = from.hands + to.hands;
  to.hands = Math.min(hands, mostHands(to));
  from.hands = hands - to.hands;
  for (const good of ["provisions", ...GOOD_IDS] as const) {
    settleFuel(to);
    const fits = fitsOn(to, room, good);
    const n = Math.min(from.hold[good], Math.max(0, fits));
    from.hold[good] -= n;
    to.hold[good] += n;
  }
}

/** Where the player's ship lies, or straight out from there if this hull would touch the coast. */
function clearOf({ world, ship }: Game, id: number, kind: HullId): Vec {
  const island = islandById(world, id);
  const clear = moor(island, Math.atan2(ship.y - island.y, ship.x - island.x), kind);
  return dist(ship, island) < dist(clear, island) ? clear : { x: ship.x, y: ship.y };
}

/** Coin for a ship as it stands: by its condition, and by what its fittings took to make. */
export function offerFor({ ship }: Pick<LaidUp, "ship">): number {
  const sound = (ship.hull / HULL.max + ship.rig / RIG.max) / 2;
  const fittings = ship.gear.reduce((sum, id) => sum + worthOf(id), 0);
  return Math.floor(FLEET.sells * (HULLS[ship.kind].worth * sound + fittings));
}

/** What a fitting is worth in coin: the goods it takes. Nobody knows what gadgets take. */
function worthOf(id: Gear): number {
  const fitting: Fitting = FITTINGS[id];
  if (fitting.found) return GADGETS.worth;
  const recipe = Object.values<Recipe>(RECIPES).find(
    ({ makes }) => "gear" in makes && makes.gear === id,
  );
  if (!recipe) throw new Error(`nothing makes ${id}`);
  const needs = Object.entries(recipe.needs as Partial<Goods>) as [Good, number][];
  return needs.reduce((sum, [good, n]) => sum + GOODS[good].value * n, 0);
}

/** Sell a ship that is laid up here, all but what nobody can make another of. */
export function sellShip(game: Game, which: number): GameEvent[] {
  const depot = harbourHere(game);
  if (!depot) return refuse("not-in-port");
  const berthed = keptHere(game, depot, which);
  if (!berthed || berthed.ship.hands > 0 || weightOf(berthed.ship.hold) > 0)
    return refuse("not-now");
  game.coin += offerFor(berthed);
  game.laidUp.splice(which, 1);
  return savePart(game, berthed.ship.drive);
}

/** Move a fitting from the locker to the ship, or back. */
export function putOn(game: Game, id: Gear): GameEvent[] {
  if (!harbourHere(game)) return refuse("not-in-port");
  if (!game.locker.includes(id)) return refuse("short");
  const gear = [...game.ship.gear, id];
  const bar = barToFit(game.ship, id) ?? barToChange(game, gear);
  if (bar) return refuse(bar);
  game.ship.gear = gear;
  game.locker = without(game.locker, id);
  return [];
}

export function takeOff(game: Game, id: Gear): GameEvent[] {
  if (!harbourHere(game)) return refuse("not-in-port");
  if (!game.ship.gear.includes(id)) return refuse("short");
  const gear = without(game.ship.gear, id);
  const bar = barToChange(game, gear);
  if (bar) return refuse(bar);
  game.ship.gear = gear;
  game.locker.push(id);
  return [];
}

const without = (gear: readonly Gear[], id: Gear): Gear[] => gear.toSpliced(gear.indexOf(id), 1);

/** Whether what is aboard would no longer fit with these fittings. */
function barToChange(game: Game, gear: Gear[]): "too-heavy" | "crew-full" | null {
  const after = { ...game.ship, gear };
  if (after.hands > mostHands(after)) return "crew-full";
  const room = roomWith(game, after);
  return room < capacity(game) && cargoWeight(after) > room ? "too-heavy" : null;
}

/** Ships that have been brought home. One that was built is launched off its queue. */
export function passFleet(game: Game): GameEvent[] {
  const events: GameEvent[] = [];
  for (const berthed of game.laidUp) {
    const { how, ready, called, island, ship } = berthed;
    if (how === "kept" || game.tick < ready) continue;
    berthed.how = "kept";
    events.push({ type: "brought-in", called, hull: ship.kind, island });
  }
  return events;
}

/**
 * Send a beaten boat to the nearest harbour with room for it, with some of the crew, or some of a
 * captain's who has them to spare. Says why not, or returns null once it is on its way.
 */
export function sendHome(game: Game, boat: Boat): Refusal | null {
  const { ship, world } = game;
  const hands = Math.ceil(HULLS[boat.ship.kind].minHands * FLEET.prize);
  const crew = hands <= spareHands(game) ? ship : crewFor(game, hands);
  if (!crew) return "no-hands";
  const [to] = [game.home, ...game.holdings.map((h) => h.island)]
    .filter((id) => depotOn(game, id)?.harbour && hasBerth(game, id))
    .map((id) => islandById(world, id))
    .sort((a, b) => dist(a, boat.ship) - dist(b, boat.ship));
  if (!to) return "no-room";

  crew.hands -= hands;
  game.coin += boat.coin;
  boat.coin = 0;
  game.boats = game.boats.filter((b) => b !== boat);
  Object.assign(boat.ship, AT_REST, { hands });
  game.laidUp.push({
    called: boat.name,
    ship: boat.ship,
    island: to.id,
    ready: game.tick + sailTicks(boat.ship.kind, boat.ship, to),
    how: "coming",
  });
  return null;
}

/**
 * An island isn't yours any more, nor are the ships kept there, nor the hulls on its queue. Those on
 * their way find out when they arrive, and go home. Returns the names of the ones that are lost.
 */
export function loseFleet(
  game: Game,
  { island, jobs }: Pick<Holding, "island" | "jobs">,
): string[] {
  const { world, home, laidUp } = game;
  const lost = laidUp.filter((l) => l.island === island && l.how !== "coming");
  game.laidUp = laidUp.filter((l) => !lost.includes(l));
  for (const due of game.laidUp) {
    if (due.island !== island) continue;
    due.ready += sailTicks(due.ship.kind, islandById(world, island), islandById(world, home));
    due.island = home;
  }
  const ordered = jobs.flatMap((job) => ("hull" in job ? [job.called] : []));
  return [...lost.map((l) => l.called), ...ordered];
}

/** An island has stopped being the player's, and so have the ships there. Nobody comes to attack it. */
export function holdingLost(
  game: Game,
  holding: Pick<Holding, "island" | "jobs">,
  why: "revolt" | PowerId | null,
): GameEvent[] {
  const { island } = holding;
  // Every island past the gap needs a fresh choice, even if the old port returns.
  const cut = new Set([island]);
  for (const id of cut)
    for (const h of game.holdings)
      if (h.link === id) {
        h.link = null;
        h.linkedAt = null;
        cut.add(h.island);
      }
  callHome(game, (f) => f.why === "attack" && f.to === island);
  const ships = loseFleet(game, holding);
  const lost: GameEvent = { type: "holding-lost", island, why, ...(ships.length > 0 && { ships }) };
  return [lost, ...forgetIsland(game, island)];
}

/** A ready skiff at home. As with building one, change command from the Ship page. */
export function buySkiff(game: Game, drive: StarterId): GameEvent[] {
  if (harbourHere(game)?.island !== game.home) return refuse("not-in-port");
  if (!STARTERS.includes(drive)) return refuse("not-now");
  if (!hasBerth(game, game.home)) return refuse("no-room");
  const cost = LOCAL.skiff[drive];
  if (game.coin < cost) return refuse("no-coin");
  const island = game.home;
  const ship = newShip(
    game.world,
    islandById(game.world, island),
    secondsOf(game),
    0,
    "skiff",
    drive,
  );
  ship.hands = 0;
  const called = newName(game, game.rng);
  game.coin -= cost;
  game.laidUp.push({ called, ship, island, how: "kept", ready: game.tick });
  return [{ type: "launched", called, hull: "skiff", island }];
}
