import { START } from "../content/tuning";
import { newShip } from "./berth";
import { newName } from "./boats";
import { dist } from "./geometry";
import { seedRng } from "./rng";
import { type Game, secondsOf } from "./state";
import { type Island, islandById, regionAt } from "./world";

/** The nearest port the player knows of, or harbour of their own. Home always is. */
function nearestPort({ world, home, ship, holdings }: Game): Island {
  const known = world.ports.map((p) => islandById(world, p.island)).filter((i) => i.seen);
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
  game.region = regionAt(game.world, game.ship).id;
}
