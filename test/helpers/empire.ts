import type { Game } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import { type Holding, ticksIn } from "../../src/sim/state";
import { freshGame } from "./game";
import { hold, islandsIn } from "./upkeep";

/** How the islands of an empire are getting on, over and over, so that each has something to say. */
const STATES: ((game: Game) => Partial<Holding>)[] = [
  () => ({ garrison: 3, buildings: ["storehouse", "fort"], stability: 88 }),
  (game) => ({
    garrison: 1,
    stability: 31,
    stage: "raids",
    raid: { lands: game.tick + ticksIn(0.8), strength: 5.5 },
  }),
  () => ({ garrison: 0, stability: 49, stage: "grumbling", meal: 1, saidHungry: true }),
  (game) => ({
    garrison: 2,
    stability: 72,
    building: { id: "hall", ready: game.tick + ticksIn(1.3) },
  }),
  () => ({ garrison: 0, how: "force", stability: 12, stage: "unrest", meal: 1 }),
  () => ({
    garrison: 4,
    stability: 66,
    buildings: ["workshop"],
    jobs: [{ recipe: "planks", ticks: ticksIn(0.3) }],
  }),
];

/** A game a few days in, holding this many islands: around home first, then the next regions out. */
export function empireOf(count: number, seed = "Trivet Major"): Game {
  const game = freshGame(seed);
  game.tick = ticksIn(9.3);
  game.coin = 180;
  const from = regionOf(game, game.home);
  const regions = [from, ...game.world.regions.map((r) => r.id).filter((r) => r > 0 && r !== from)];
  const islands = regions.flatMap((r) => islandsIn(game, r).slice(0, 4)).slice(0, count);
  islands.forEach((island, i) => {
    const some = (STATES[i % STATES.length] as (typeof STATES)[number])(game);
    const days = { since: ticksIn(3), visited: game.tick - ticksIn(1 + (i % 9)) };
    const holding = hold(game, island, { how: "outpost", ...days, warned: ticksIn(8), ...some });
    if (!some.meal) holding.stores.provisions = 3 + i * 4;
    const land = game.world.islands[island];
    if (land) land.seen = true;
  });
  return game;
}
