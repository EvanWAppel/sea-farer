import type { Goods } from "../content/goods";
import { BUILDINGS } from "../content/holdings";
import { SHIPPING } from "../content/shipping-words";
import { SITE_KINDS } from "../content/sites";
import { depotOn } from "../sim/holdings";
import { localIsland } from "../sim/industry";
import type { Drop, Game, Supply } from "../sim/state";
import { officialName } from "./places";

export function shippingPorts(game: Game) {
  return [game.home, ...game.holdings.map((h) => h.island)].map((island) => {
    const depot = depotOn(game, island);
    if (!depot) throw Error("Missing depot");
    const sites = game.world.sites
      .filter((s) => s.known && s.island === island)
      .map((s) => SITE_KINDS[s.kind].name);
    return { ...depot, local: localIsland(game, island), name: officialName(game, island), sites };
  });
}

export type RouteKind = keyof typeof SHIPPING.types;
export type ShippingPort = ReturnType<typeof shippingPorts>[number];
export type Assignment = { which: number } | { id: number };

export function workshopShortfall(stores: Goods) {
  const { needs } = BUILDINGS.workshop;
  return {
    planks: Math.max(0, needs.planks - stores.planks),
    metal: Math.max(0, needs.metal - stores.metal),
  };
}

export function newDrop(island: number): Drop {
  return { island, good: "provisions", amount: SHIPPING.quantity, target: false };
}

/** Reorder the draft without mutating the captain's existing route. */
export function earlier(stops: Drop[], index: number): Drop[] {
  const next = stops.slice();
  const [call] = next.splice(index, 1);
  if (call) next.splice(index - 1, 0, call);
  return next;
}

export function supplyOrder(kind: RouteKind, from: number, stops: Drop[]): Supply | null {
  const first = stops[0];
  if (!first) return null;
  const order: Supply = { kind: "supply", from, to: first.island };
  if (kind === "workshop") order.workshop = true;
  if (kind === "repeat") order.stops = structuredClone(stops);
  return order;
}
