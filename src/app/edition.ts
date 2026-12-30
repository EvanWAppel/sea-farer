import { syncRoster } from "../sim/roster";
import type { Captain, Course, Game, Supply } from "../sim/state";

/** The fleet pin shares save support with dev. Future ordinary promotions include the new controls. */
export const fleetOnly = import.meta.env?.MODE === "fleet";

const markets = new WeakMap<Captain, Supply>();
const parked = new WeakMap<Course, Course>();

export function hasHarvest(game: Game): boolean {
  return (
    game.meeting?.via !== undefined ||
    !!game.course?.harvest ||
    game.course?.chase !== undefined ||
    game.captains.some(
      (c) =>
        c.course?.harvest ||
        c.course?.chase !== undefined ||
        (c.order?.kind === "supply" && c.order.market) ||
        c.after?.market,
    )
  );
}

/** Park the ship in place. Replacing or cancelling its course also releases the suspended order. */
export function parkHarvest(game: Game): void {
  // A remote conversation cannot become a flagship battle or a cargo transfer.
  if (game.meeting?.via !== undefined) game.meeting = null;
  for (const c of game.captains) {
    if (c.order?.kind === "supply" && c.order.market) {
      markets.set(c, c.order);
      c.order = null;
    }
    if (c.after?.market) {
      markets.set(c, c.after);
      delete c.after;
    }
  }
  for (const owner of [game, ...game.captains]) {
    const course = owner.course;
    if (!course?.harvest && course?.chase === undefined) continue;
    const ship = "id" in owner ? game.boats.find((b) => b.captain === owner.id)?.ship : game.ship;
    if (!ship) throw Error("Harvest order without a ship");
    if (owner === game) game.work = null;
    Object.assign(ship, { sail: 0, rudder: 0, speed: 0, turn: 0, anchored: true });
    parked.set(course, { ...course });
    delete course.harvest;
    delete course.chase;
    Object.assign(course, { x: ship.x, y: ship.y, arrived: true });
  }
}

/** Restore the original orders on the saved copy only. The running fleet stays parked. */
export function forSaving(game: Game): Game {
  if (fleetOnly) {
    game.visitedMarkets ??= [];
    syncRoster(game);
    game.claimedSkiffs = [
      ...new Set([...(game.claimedSkiffs ?? []), ...game.holdings.map((h) => h.island)]),
    ];
  }
  const course = game.course && parked.get(game.course);
  const captains = game.captains.map((c) => {
    const saved = c.course && parked.get(c.course);
    const market = markets.get(c);
    const copy = { ...c, ...(saved ? { course: saved } : {}) };
    if (
      market &&
      (market.from === game.home || game.holdings.some((h) => h.island === market.from))
    ) {
      if (!c.order) copy.order = market;
      else if (c.order.kind === "supply" && c.order.workshop && !c.after) copy.after = market;
      else markets.delete(c);
    }
    return copy;
  });
  // The original fleet build predates named players and market visits.
  return {
    ...game,
    player: game.player ?? null,
    visitedMarkets: game.visitedMarkets ?? [],
    captains,
    ...(course ? { course } : {}),
  };
}
