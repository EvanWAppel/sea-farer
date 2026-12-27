import { START } from "../content/tuning";
import { newShip } from "./berth";
import { type Game, secondsOf } from "./state";
import { islandById, regionAt } from "./world";

/** The ship and everything aboard are gone. Home, its stores, the coin and the chart are not. */
export function loseShip(game: Game): void {
  const home = islandById(game.world, game.home);
  game.losses++;
  game.ship = newShip(game.world, home, secondsOf(game), START.washedUp);
  game.work = null;
  game.trades = [];
  game.meeting = null;
  game.battle = null;
  game.region = regionAt(game.world, game.ship).id;
}
