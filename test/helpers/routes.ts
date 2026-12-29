import type { Goods } from "../../src/content/goods";
import { HULLS, type HullId } from "../../src/content/hulls";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { passCaptains } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import type { Game, GameEvent } from "../../src/sim/game";
import { type Rng, seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { type Captain, type Holding, ticksIn } from "../../src/sim/state";
import { noPowers } from "./game";
import { bareGame, hold, islandsOut } from "./upkeep";

const STEP = TICKS_PER_SECOND / 2;
/** Captains do things by the hour, so this is how long to wait for one to do something. */
export const HOUR = 1 / 24;

/**
 * Put somebody ordinary in command of a sound, empty ship with a full crew, wherever this is. It can
 * cross deep water, or it could go nowhere but its own cluster.
 */
export function commission(
  game: Game,
  island: number,
  more: Partial<Omit<Captain, "ship">> = {},
  ship: Partial<Ship> = {},
): Captain {
  const kind: HullId = ship.kind ?? "sloop";
  const sound = {
    hands: HULLS[kind].minHands,
    gear: [],
    hull: 100,
    rig: 100,
    hold: noGoods(),
    meal: 0,
    xp: 0,
  };
  const captain: Captain = {
    id: game.nextCaptain++,
    name: `Captain ${game.nextCaptain}`,
    // Changes the pace and what they can carry, and nothing else.
    habit: "early",
    loyalty: 60,
    owed: 0,
    called: `Ship ${game.nextCaptain}`,
    ship: { ...game.ship, anchored: true, hungry: false, ...sound, ...ship, kind },
    island,
    leg: null,
    ready: game.tick,
    order: null,
    offer: null,
    ...more,
  };
  game.captains.push(captain);
  return captain;
}

/** Let time pass for captains and nobody else, at the game's own pace. */
export function passFor(game: Game, days: number, each?: () => void): GameEvent[] {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += STEP;
    events.push(...passCaptains(game, STEP / ticksIn(1)));
    each?.();
  }
  return events;
}

/** A planet with nothing on it but the player's islands, which this makes: all in one region. */
export function archipelago(count = 2, some: Partial<Holding> = {}) {
  const game = bareGame("archipelago");
  noPowers(game);
  Object.assign(game, { coin: 1000, tick: ticksIn(20) });
  const islands = islandsOut(game, "inner").slice(0, count);
  const holdings = islands.map((id) => hold(game, id, { garrison: 2, ...some }));
  return { game, islands, holdings };
}

/** A copy of all but the land, with its own luck, for trying something many times over. */
export function another(game: Game, luck: string | Rng): Game {
  const { world, ...rest } = game;
  const rng = typeof luck === "string" ? seedRng(luck) : luck;
  return { ...structuredClone(rest), world, rng };
}

/** Everything the player has anywhere of every good. */
export function allGoods(game: Game): Goods {
  const all = noGoods();
  const ships = [game.ship, ...game.captains.map((c) => c.ship), ...game.laidUp.map((l) => l.ship)];
  const places = [game.stores, ...game.holdings.map((h) => h.stores), ...ships.map((s) => s.hold)];
  for (const place of places)
    for (const good of Object.keys(all) as (keyof Goods)[]) all[good] += place[good];
  return all;
}
