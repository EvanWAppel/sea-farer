import { POWER_IDS, type PowerId } from "../../src/content/powers";
import type { Band } from "../../src/content/tuning";
import type { Game } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { bandOrHub, landOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { think } from "../../src/sim/schemes";
import type { Domain, Fleet, GameEvent, Power } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import type { Island } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { freshGame, noPowers } from "./game";

/** A planet where nobody has anything yet, well into the game, with everybody of one mind. */
export function emptyRealm(seed = "realm"): Game {
  const game = freshGame(seed);
  noPowers(game);
  game.tick = ticksIn(40);
  for (const power of game.powers) {
    for (const id of POWER_IDS) power.toward[id] = 0;
    power.terms.kind = "peace";
    power.coin = 1000;
    power.thinks = game.tick + ticksIn(1);
  }
  return game;
}

/** Give a power an island. The first it gets is its seat. */
export function give(game: Game, by: PowerId, island: number, strength = 4): Domain {
  const domain = { island, by, strength, since: game.tick };
  game.domains = [...game.domains.filter((d) => d.island !== island), domain];
  powerOf(game, by).seat ??= island;
  return domain;
}

export function war(game: Game, a: PowerId, b: PowerId): void {
  powerOf(game, a).wars.push(b);
  powerOf(game, b).wars.push(a);
}

/** Islands in a difficulty band, away from the player's home region, with a harbour or without. */
export function islandsWith(game: Game, ring: Band, port: boolean): Island[] {
  const { regions, islands, ports } = game.world;
  const home = landOf(game, game.home).region;
  return islands.filter(
    (i) =>
      bandOrHub(seaOf(regions, i.region)) === ring &&
      i.region !== home &&
      ports.some((p) => p.island === i.id) === port,
  );
}

/** Put a fleet at sea without anybody paying for it. */
export function afloat(game: Game, some: Pick<Fleet, "by" | "why" | "to"> & Partial<Fleet>): Fleet {
  const from = powerOf(game, some.by).seat ?? some.to;
  const fleet = {
    id: game.nextFleet++,
    strength: 5,
    from,
    left: game.tick,
    lands: game.tick + 15,
    ...some,
  };
  game.fleets.push(fleet);
  return fleet;
}

export interface Thought {
  game: Game;
  power: Power;
  events: GameEvent[];
  /** What it sent, if it sent anything. */
  fleet: Fleet | null;
}

/** What a power does with one decision, over many turns of luck. Each is made in a copy of all but the land. */
export function thoughts(game: Game, id: PowerId, times = 400): Thought[] {
  return Array.from({ length: times }, (_, i) => {
    const { world, ...rest } = game;
    const copy: Game = { ...structuredClone(rest), world, rng: seedRng(`thought ${i}`) };
    const power = powerOf(copy, id);
    const events = think(copy, power);
    return { game: copy, power, events, fleet: copy.fleets[game.fleets.length] ?? null };
  });
}

/** How many of them were this errand. */
export const errands = (all: Thought[], why: Fleet["why"]): number =>
  all.filter((t) => t.fleet?.why === why).length;
