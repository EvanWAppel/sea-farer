import { GOOD_IDS, type Good } from "../content/goods";
import { BUILDINGS } from "../content/holdings";
import { localIsland } from "./industry";
import { validCargo } from "./manifest";
import { validMarket } from "./market-route";
import type { Game, Supply } from "./state";

const quantity = (n: unknown) => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
const item = (v: unknown) =>
  !!v &&
  typeof v === "object" &&
  "good" in v &&
  GOOD_IDS.includes(v.good as Good) &&
  "amount" in v &&
  quantity(v.amount);

export function calls(order: Supply): number[] {
  return [order.from, ...(order.stops?.map((s) => s.island) ?? [order.to])];
}

/** Same bounds on the order form and on imported saves. Older two-port orders can span seas. */
export function validRun(game: Game, o: Supply, saved = false): boolean {
  if (o.kind !== "supply" || o.from === o.to) return false;
  const ports = new Set([game.home, ...game.holdings.map((h) => h.island)]);
  if (!ports.has(o.from)) return false;
  if (o.market !== undefined) return validMarket(game, o, saved);
  if (!ports.has(o.to)) return false;
  if (o.cargo !== undefined) return !("stops" in o || "workshop" in o) && validCargo(game, o.cargo);
  if (o.workshop !== undefined)
    return (
      o.workshop === true &&
      !("stops" in o) &&
      o.to !== game.home &&
      localIsland(game, o.from) &&
      localIsland(game, o.to)
    );
  if (o.stops === undefined) return true;
  if (
    !Array.isArray(o.stops) ||
    o.stops.length >= ports.size ||
    o.stops[0]?.island !== o.to ||
    !localIsland(game, o.from)
  )
    return false;
  ports.delete(o.from);
  return o.stops.every(
    (s) =>
      item(s) &&
      ports.delete(s.island) &&
      localIsland(game, s.island) &&
      typeof s.target === "boolean" &&
      (s.pickup === undefined || item(s.pickup)),
  );
}

export const materials = Object.entries(BUILDINGS.workshop.needs) as [Good, number][];
