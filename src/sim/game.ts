import { DAY_SECONDS, DISC, SAILBOAT, SEED_LENGTH, TICKS_PER_SECOND } from "../content/tuning";
import { type Vec, wrap } from "./geometry";
import { type Rng, seedRng } from "./rng";
import { canAnchor, type Rudder, type Sail, type Ship, sail } from "./sailing";
import { coastRadius, generateWorld, type Island, regionAt, type World } from "./world";

/** The whole game. Plain data, so it can be saved as it stands. */
export interface Game {
  seed: string;
  rng: Rng;
  tick: number;
  world: World;
  home: number;
  ship: Ship;
  /** The region the ship is in. */
  region: number;
  /** Ships lost so far. */
  losses: number;
}

export type Command =
  { type: "rudder"; to: Rudder } | { type: "sail"; set: Sail } | { type: "anchor"; down: boolean };

export type GameEvent =
  | { type: "aground"; island: number }
  | { type: "anchor-dragged" }
  | { type: "entered-region"; region: number }
  | { type: "lost-over-rim" };

export function secondsOf(game: Game): number {
  return game.tick / TICKS_PER_SECOND;
}

export function dayOf(game: Game): number {
  return Math.floor(secondsOf(game) / DAY_SECONDS) + 1;
}

export function islandById(world: World, id: number): Island {
  const island = world.islands.find((i) => i.id === id);
  if (!island) throw new Error(`no island ${id}`);
  return island;
}

/** A basic boat at anchor off the hubward side of an island, pointing out to sea. */
function boatAt(island: Island): Ship {
  const hubward = Math.atan2(-island.y, -island.x);
  const r = coastRadius(island, hubward) + SAILBOAT.radius + 50;
  const at: Vec = { x: island.x + Math.cos(hubward) * r, y: island.y + Math.sin(hubward) * r };
  return {
    ...at,
    heading: wrap(hubward),
    speed: 0,
    turn: 0,
    rudder: 0,
    sail: 0,
    anchored: true,
    aground: null,
  };
}

export function newGame(name: string): Game {
  const seed = name.slice(0, SEED_LENGTH);
  const world = generateWorld(seed);
  const home = islandById(world, world.home);
  const ship = boatAt(home);
  return {
    seed,
    rng: seedRng(`play:${seed}`),
    tick: 0,
    world,
    home: home.id,
    ship,
    region: regionAt(world, ship).id,
    losses: 0,
  };
}

function obey(game: Game, command: Command): GameEvent[] {
  const { ship } = game;
  switch (command.type) {
    case "rudder":
      ship.rudder = command.to;
      return [];
    case "sail":
      ship.sail = command.set;
      if (command.set > 0) ship.anchored = false;
      return [];
    case "anchor":
      if (command.down && !canAnchor(ship)) return [{ type: "anchor-dragged" }];
      ship.anchored = command.down;
      if (command.down) ship.sail = 0;
      return [];
  }
}

/** Obey the commands, then advance the game one tick in place. Returns what happened. */
export function step(game: Game, commands: readonly Command[]): GameEvent[] {
  const events = commands.flatMap((c) => obey(game, c));
  const hit = sail(game.ship, game.world, secondsOf(game));
  if (hit) events.push({ type: "aground", island: hit.id });
  game.tick++;

  if (Math.hypot(game.ship.x, game.ship.y) > DISC.radius) {
    events.push({ type: "lost-over-rim" });
    game.losses++;
    game.ship = boatAt(islandById(game.world, game.home));
    game.region = regionAt(game.world, game.ship).id;
    return events;
  }

  const region = regionAt(game.world, game.ship).id;
  if (region !== game.region) {
    game.region = region;
    events.push({ type: "entered-region", region });
  }
  return events;
}
