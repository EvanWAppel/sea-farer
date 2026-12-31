import { POWER_IDS, type PowerId } from "../../src/content/powers";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { passTerms } from "../../src/sim/dealings";
import type { Game } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { type GameEvent, type Terms, ticksIn } from "../../src/sim/state";
import { freshGame, noPowers, ordinaryWaters } from "./game";
import { hold } from "./upkeep";

/** How often the game sees to slow things, in ticks. */
export const SLOW = TICKS_PER_SECOND / 2;

/**
 * Day 40, with the player holding a few guarded islands around home, and each power four just beyond
 * them. Everybody is about as mighty as the player, and thinks nothing of anybody.
 */
export function neighbours(held = 3, seed = "treaty"): Game {
  const game = freshGame(seed);
  noPowers(game);
  // This test puts rival powers beside the player. They can only fight,
  // launch fleets and raid one another in ordinary waters.
  ordinaryWaters(game.world);
  Object.assign(game, { tick: ticksIn(40), coin: 1000 });
  Object.assign(game.ship, { kind: "cutter", hands: 10, gear: ["muskets"] });
  const home = landOf(game, game.home);
  const near = game.world.islands
    .filter((i) => i !== home && game.world.regions[i.region]?.ring !== "hub")
    .sort((a, b) => dist(a, home) - dist(b, home))
    .map((i) => i.id);
  for (const island of near.splice(0, held)) hold(game, island, { garrison: 3 });
  for (const power of game.powers) {
    agreed(game, power.id, {});
    for (const id of POWER_IDS) power.toward[id] = 0;
    Object.assign(power, { view: 0, coin: 500, hears: game.tick, thinks: game.tick });
  }
  near.slice(0, 4 * POWER_IDS.length).forEach((island, i) => {
    const by = POWER_IDS[i % POWER_IDS.length] as PowerId;
    game.domains.push({ island, by, strength: 5, since: 0 });
    powerOf(game, by).seat ??= island;
  });
  return game;
}

export function agreed(game: Game, by: PowerId, some: Partial<Terms>): void {
  powerOf(game, by).terms = { kind: "peace", until: null, tribute: null, ...some };
}

export const atWar = (game: Game, by: PowerId): void => agreed(game, by, { kind: "war" });

export const viewOf = (game: Game, by: PowerId): number => powerOf(game, by).view;

/** Two of them at war with each other. */
export function foes(game: Game, a: PowerId, b: PowerId): void {
  powerOf(game, a).wars.push(b);
  powerOf(game, b).wars.push(a);
}

/** Let time pass for what is agreed and nothing else, at the game's own pace. */
export function passTime(game: Game, days: number, each?: (events: GameEvent[]) => void) {
  const events: GameEvent[] = [];
  for (const end = game.tick + ticksIn(days); game.tick < end; ) {
    game.tick += SLOW;
    const now = passTerms(game, SLOW / ticksIn(1));
    each?.(now);
    events.push(...now);
  }
  return events;
}
