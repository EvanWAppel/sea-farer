import { GOOD_IDS, type Good } from "../content/goods";
import { LOCAL } from "../content/reasonable";
import { levelOf } from "./experience";
import type { Game, Manifest } from "./state";

export const slotsFor = (g: Pick<Game, "xp">) =>
  LOCAL.slots.filter((level) => level <= levelOf(g)).length;

export function validCargo(game: Pick<Game, "xp">, cargo: unknown): cargo is Manifest {
  if (!cargo || typeof cargo !== "object" || !("out" in cargo) || !("back" in cargo)) return false;
  const leg = (items: unknown): items is Good[] =>
    Array.isArray(items) &&
    items.length <= slotsFor(game) &&
    new Set(items).size === items.length &&
    items.every((g) => GOOD_IDS.includes(g));
  return leg(cargo.out) && cargo.out.length > 0 && leg(cargo.back);
}
