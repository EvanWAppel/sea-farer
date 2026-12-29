import { START } from "../content/tuning";
import { newShip } from "./berth";
import { newName } from "./boats";
import { dist } from "./geometry";
import { isShut } from "./port";
import { seedRng } from "./rng";
import { type Game, secondsOf } from "./state";
import { type Island, islandById, regionAt } from "./world";

/** The nearest port the player knows of that would let them in, or harbour of their own. Home always is. */
function nearestPort(game: Game): Island {
  const { world, home, ship, holdings } = game;
  const open = world.ports.filter((p) => !isShut(game, p.island));
  const known = open.map((p) => islandById(world, p.island)).filter((i) => i.seen);
  const built = holdings
    .filter((h) => h.buildings.includes("harbour"))
    .map((h) => islandById(world, h.island));
  return [...known, ...built].reduce(
    (best, island) => (dist(island, ship) < dist(best, ship) ? island : best),
    islandById(world, home),
  );
}

/** The ship and everything aboard are gone. The stores, the coin and the chart are not. */
export function loseShip(game: Game): void {
  game.losses++;
  game.ship = newShip(game.world, nearestPort(game), secondsOf(game), START.washedUp);
  // The old name went down with it.
  game.called = newName(game, seedRng(`ship:${game.seed}:${game.losses}`));
  game.work = null;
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
