import { SEA_CLAIMS } from "../content/claiming";
import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { START } from "../content/tuning";
import { newShip } from "./berth";
import { newName } from "./boats";
import { losePassengers } from "./claiming";
import { canReach } from "./depths";
import { dist } from "./geometry";
import { isShut } from "./port";
import { seedRng } from "./rng";
import { type Game, secondsOf } from "./state";
import { type Island, islandById, regionAt } from "./world";

/**
 * The nearest port the player knows of that would let them in, or harbour of their own, that a skiff
 * can get home from: that is all they will have. Home always is one.
 */
function nearestPort(game: Game): Island {
  const { world, home, ship, holdings } = game;
  const open = world.ports.filter((p) => !isShut(game, p.island));
  const known = open.map((p) => islandById(world, p.island)).filter((i) => i.seen);
  const built = holdings
    .filter((h) => h.buildings.includes("harbour"))
    .map((h) => islandById(world, h.island));
  const from = [...known, ...built].filter((i) =>
    canReach(world, i, islandById(world, home), HULLS.skiff.draft),
  );
  return from.reduce(
    (best, island) => (dist(island, ship) < dist(best, ship) ? island : best),
    islandById(world, home),
  );
}

export function lostCargo(game: Game, good: Good, n: number) {
  if (n > 0)
    for (const sea of SEA_CLAIMS) if (game.seas[sea.sea]) sea.onLoss?.(game, { [good]: n });
}

/** The ship and everything aboard are gone. The stores, the coin and the chart are not. */
export function loseShip(game: Game): void {
  for (const sea of SEA_CLAIMS) if (game.seas[sea.sea]) sea.onLoss?.(game);
  game.losses++;
  const { world } = game;
  delete game.course;
  game.ship = newShip(world, nearestPort(game), secondsOf(game), START.washedUp, "skiff");
  // The old name went down with it.
  game.called = newName(game, seedRng(`ship:${game.seed}:${game.losses}`));
  game.work = null;
  losePassengers(game);
  game.trades = [];
  game.people = [];
  game.meeting = null;
  game.battle = null;
  // Whatever had hold of the old ship has let go.
  for (const hazard of game.world.hazards) hazard.held = null;
  game.sky.took = null;
  // Whoever rode out part of a storm in it isn't here to have learnt anything.
  for (const storm of game.sky.systems) if (storm.ridden !== null) storm.ridden = 0;
  game.region = regionAt(game.world, game.ship).id;
}
