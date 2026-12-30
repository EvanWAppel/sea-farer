import { GOOD_IDS } from "../content/goods";
import { captainRoom } from "./captains";
import { fitsOn, settleFuel } from "./cargo";
import { depotOn, holdingOn, portOn } from "./holdings";
import { localIsland } from "./industry";
import { dealsIn, type Port, trade } from "./market";
import { isShut } from "./port";
import type { Captain, Game, GameEvent, Supply } from "./state";
import { islandById } from "./world";

/** Open to the same ships as an ordinary sale. Do not reveal undiscovered markets. */
export function marketPort(game: Game, island: number): Port | null {
  const port = portOn(game, island);
  if (!port || !localIsland(game, island) || !islandById(game.world, island).seen) return null;
  if (!game.visitedMarkets.includes(island) || holdingOn(game, island) || isShut(game, island))
    return null;
  return port;
}

/** A saved ship may still be on the way when the market closes or changes hands. */
export function validMarket(game: Game, order: Supply, saved: boolean): boolean {
  const { market, from, to } = order;
  if (
    !market ||
    typeof market !== "object" ||
    "cargo" in order ||
    "stops" in order ||
    "workshop" in order
  )
    return false;
  if (!localIsland(game, from)) return false;
  const port = saved ? portOn(game, to) : marketPort(game, to);
  if (!port || !localIsland(game, to) || !islandById(game.world, to).seen) return false;
  const { sell, buy, budget } = market;
  if (
    !GOOD_IDS.includes(sell) ||
    !dealsIn(port, sell) ||
    !Number.isSafeInteger(budget) ||
    budget < 0
  )
    return false;
  if (buy === undefined) return budget === 0;
  return buy !== sell && GOOD_IDS.includes(buy) && dealsIn(port, buy) && budget > 0;
}

/** Settle once at the pier, leaving any unsold goods aboard for the return journey. */
export function exchange(
  game: Game,
  c: Captain,
  order: Supply,
  port: Port,
  reserve: number,
): GameEvent[] {
  const depot = depotOn(game, order.from);
  if (!depot || !order.market) return [];
  const { sell, buy, budget } = order.market;
  const { ship } = c;
  const { hold } = ship;
  const offer = hold[sell] - (sell === "provisions" ? reserve : 0);
  const here = { market: port, port };
  const events = trade(game, here, hold, sell, "sell", offer);
  settleFuel(ship);
  if (!buy) return events;
  const aboard = hold[buy] - (buy === "provisions" ? reserve : 0);
  const space = depot.room - depot.stores[buy] - Math.max(0, aboard);
  const room = Math.min(space, fitsOn(ship, captainRoom(c), buy));
  events.push(...trade(game, here, hold, buy, "buy", room, budget));
  settleFuel(ship);
  return events;
}
