import {
  BERTH,
  CREW,
  DISC,
  FULL_HOLD,
  GEAR,
  HULL,
  NO_SAIL,
  SEED_LENGTH,
  SKIFF,
  START,
  TICKS_PER_SECOND,
} from "../content/tuning";
import { loadOf, noGoods } from "./cargo";
import { windAt } from "./fields";
import { polar, type Vec, wrap } from "./geometry";
import { collect, craft, hire, inPort, load, repair, settle, store } from "./port";
import { seedRng } from "./rng";
import { canAnchor, type Handling, type Impact, type Ship, sail } from "./sailing";
import { lookAround, passSites, siteInReach, startWork, work } from "./sites";
import { type Command, type Game, type GameEvent, refuse, secondsOf, ticksIn } from "./state";
import { effectsOf, passTrades } from "./trades";
import { coastRadius, generateWorld, type Island, islandById, regionAt, type World } from "./world";

export type { Command, Game, GameEvent } from "./state";
export { dayOf, isNight, secondsOf } from "./state";

/** Slow things, like eating and regrowing, are worked out this often. */
const SLOW_TICKS = TICKS_PER_SECOND / 2;

/** How far you could go this way from here before touching land, looking no farther than `limit`. */
export function clearWater(world: World, from: Vec, heading: number, limit: number): number {
  const ux = Math.cos(heading);
  const uy = Math.sin(heading);
  let clear = limit;
  for (const island of world.islands) {
    const along = (island.x - from.x) * ux + (island.y - from.y) * uy;
    if (along <= 0) continue;
    const aside = Math.abs((island.x - from.x) * uy - (island.y - from.y) * ux);
    const wide = island.reach + SKIFF.radius * 3;
    if (aside < wide) clear = Math.min(clear, along - Math.sqrt(wide * wide - aside * aside));
  }
  return Math.max(0, clear);
}

/** Off which side of an island a new boat waits: the one with the wind behind it and most open sea. */
function berth(world: World, island: Island, time: number): number {
  const downwind = windAt(world.wind, island, time).to;
  let best = downwind;
  let bestScore = -1;
  for (let i = -4; i <= 4; i++) {
    const angle = downwind + (i / 4) * BERTH.lean;
    const clear = clearWater(world, moor(island, angle), angle, BERTH.look);
    const score = clear - Math.abs(i) * BERTH.step;
    if (score > bestScore) {
      best = angle;
      bestScore = score;
    }
  }
  return best;
}

function moor(island: Island, angle: number): Vec {
  const off = polar(angle, coastRadius(island, angle) + SKIFF.radius + BERTH.off);
  return { x: island.x + off.x, y: island.y + off.y };
}

/** A new skiff at anchor beside an island, pointing out to sea with the wind behind it. */
export function newShip(world: World, island: Island, time: number, provisions: number): Ship {
  const angle = berth(world, island, time);
  return {
    ...moor(island, angle),
    heading: wrap(angle),
    speed: 0,
    turn: 0,
    rudder: 0,
    sail: 0,
    anchored: true,
    aground: null,
    hull: HULL.max,
    hands: SKIFF.hands,
    hungry: false,
    meal: 0,
    hold: noGoods({ provisions }),
    gear: [],
  };
}

export function newGame(name: string): Game {
  const seed = name.slice(0, SEED_LENGTH);
  const world = generateWorld(seed);
  const home = islandById(world, world.home);
  const ship = newShip(world, home, 0, START.provisions);
  const game: Game = {
    seed,
    rng: seedRng(`play:${seed}`),
    tick: 0,
    world,
    home: home.id,
    ship,
    region: regionAt(world, ship).id,
    losses: 0,
    stores: noGoods(),
    job: null,
    work: null,
    trades: [],
  };
  home.seen = true;
  lookAround(game);
  return game;
}

/** Carry out one order. It counts at once, even while time is stopped. */
export function obey(game: Game, command: Command): GameEvent[] {
  const { ship } = game;
  switch (command.type) {
    case "rudder":
      ship.rudder = command.to;
      return [];
    case "sail":
      ship.sail = command.set;
      if (command.set > 0) weighAnchor(game);
      return [];
    case "anchor":
      if (!command.down) {
        weighAnchor(game);
        return [];
      }
      if (!canAnchor(ship)) return [{ type: "anchor-dragged" }];
      // It stops the boat there and then. Kept speed would make a stop in port free.
      Object.assign(ship, { anchored: true, sail: 0, speed: 0 });
      // Anchoring at a place to work means getting to work. A finished job is handed over even if
      // time is stopped, or the workshop would look busy with something it has already made.
      return [...collect(game), ...(siteInReach(game)?.shutUntil === null ? startWork(game) : [])];
    case "work":
      if (command.on) return startWork(game);
      game.work = null;
      return [];
    case "patch":
      return patch(game);
    case "jettison":
      ship.hold[command.good] -= Math.min(command.amount, ship.hold[command.good]);
      return [];
    case "store":
      return store(game, command.good, command.amount);
    case "load":
      return load(game, command.good, command.amount);
    case "craft":
      return craft(game, command.recipe);
    case "repair":
      return repair(game);
    case "hire":
      return hire(game);
    case "settle":
      return settle(game, command.trade);
  }
}

function weighAnchor(game: Game): void {
  game.ship.anchored = false;
  game.work = null;
}

/** A quick mend at sea: enough to keep the water out. */
function patch(game: Game): GameEvent[] {
  const { ship } = game;
  const { timber, mends, upTo, still } = HULL.patch;
  if (ship.hull >= upTo) return refuse("sound-enough");
  if (ship.speed > still) return refuse("not-stopped");
  if (ship.hold.timber < timber) return refuse("short");
  ship.hold.timber -= timber;
  ship.hull = Math.min(upTo, ship.hull + mends);
  return [];
}

export function handlingOf(game: Game): Handling {
  const { ship } = game;
  const effects = effectsOf(game);
  const laden = 1 - FULL_HOLD * loadOf(game);
  const crew = ship.hungry ? CREW.hungry : 1;
  const sails = ship.gear.includes("sails") ? GEAR.sailSpeed : 1;
  const hull = ship.hull < HULL.holed ? HULL.drag : 1;
  return {
    speed: effects.speed * laden * crew * sails * hull,
    turn: effects.turn * laden * crew,
    current: effects.current,
    noSail: NO_SAIL + effects.noSail,
  };
}

/** Obey the commands, then advance the game one tick in place. Returns what happened. */
export function step(game: Game, commands: readonly Command[]): GameEvent[] {
  const events = commands.flatMap((c) => obey(game, c));
  const { ship, world } = game;
  const hit = sail(ship, world, secondsOf(game), handlingOf(game));
  game.tick++;

  if (hit) events.push(...collide(game, hit));
  if (ship.hull < HULL.holed && !inPort(game)) ship.hull -= HULL.leak / 60 / TICKS_PER_SECOND;
  if (Math.hypot(ship.x, ship.y) > DISC.radius) return [...events, ...lose(game, "lost-over-rim")];
  if (ship.hull <= 0) return [...events, ...lose(game, "sunk")];

  if (game.tick % SLOW_TICKS === 0) {
    const days = SLOW_TICKS / ticksIn(1);
    events.push(...eat(game, days));
    passSites(game, days);
    lookAround(game);
  }
  events.push(...work(game, ship.hungry ? CREW.hungry : 1), ...collect(game), ...passTrades(game));

  const region = regionAt(world, ship).id;
  if (region !== game.region) {
    game.region = region;
    events.push({ type: "entered-region", region });
  }
  return events;
}

function collide(game: Game, { island, speed }: Impact): GameEvent[] {
  const { ship } = game;
  const force = Math.max(0, speed - HULL.gentle) / (SKIFF.speed - HULL.gentle);
  const hurt = HULL.worst * force ** HULL.curve * effectsOf(game).hurt;
  const damage = Math.min(ship.hull, HULL.mostAtOnce, hurt);
  const was = ship.hull;
  ship.hull -= damage;
  const events: GameEvent[] = [{ type: "aground", island: island.id, damage }];
  if (was >= HULL.holed && ship.hull < HULL.holed && ship.hull > 0) events.push({ type: "holed" });
  return events;
}

/** The crew eats, except in port, where somebody's aunt sees to it. */
function eat(game: Game, days: number): GameEvent[] {
  const { ship } = game;
  if (inPort(game)) ship.meal = 0;
  else ship.meal += ship.hands * CREW.eats * effectsOf(game).appetite * days;
  while (ship.meal >= 1 && ship.hold.provisions > 0) {
    ship.meal -= 1;
    ship.hold.provisions -= 1;
  }
  const hungry = ship.meal >= 1;
  ship.meal = Math.min(ship.meal, 1);
  if (hungry === ship.hungry) return [];
  ship.hungry = hungry;
  return hungry ? [{ type: "hungry" }] : [];
}

/** The ship and everything aboard are gone. Home, its stores and the chart are not. */
function lose(game: Game, how: "lost-over-rim" | "sunk"): GameEvent[] {
  const home = islandById(game.world, game.home);
  game.losses++;
  game.ship = newShip(game.world, home, secondsOf(game), START.washedUp);
  game.work = null;
  game.trades = [];
  game.region = regionAt(game.world, game.ship).id;
  return [{ type: how }];
}
