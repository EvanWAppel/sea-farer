import { START } from "../content/tuning";
import { newShip } from "./berth";
import { dist } from "./geometry";
import { type Game, secondsOf } from "./state";
import { type Island, islandById, regionAt } from "./world";

/** The nearest port the player knows of. Home always is. */
function nearestPort({ world, home, ship }: Game): Island {
  const known = world.ports.map((p) => islandById(world, p.island)).filter((i) => i.seen);
  return known.reduce(
    (best, island) => (dist(island, ship) < dist(best, ship) ? island : best),
    islandById(world, home),
  );
}

/** The ship and everything aboard are gone. The stores, the coin and the chart are not. */
export function loseShip(game: Game): void {
  game.losses++;
  game.ship = newShip(game.world, nearestPort(game), secondsOf(game), START.washedUp);
  game.work = null;
  game.trades = [];
  game.meeting = null;
  game.battle = null;
  game.region = regionAt(game.world, game.ship).id;
}
