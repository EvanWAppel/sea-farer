import { validMarket } from "./market-route";
import type { Game, Supply } from "./state";

export function calls(order: Supply): number[] {
  return [order.from, order.to];
}

/** Same bounds on the order form and on imported saves. */
export function validRun<T extends Supply>(game: Game, o: T, saved = false): boolean {
  if (o.kind !== "supply" || o.from === o.to) return false;
  const ports = new Set([game.home, ...game.holdings.map((h) => h.island)]);
  if (!ports.has(o.from)) return false;
  return validMarket(game, o, saved);
}
