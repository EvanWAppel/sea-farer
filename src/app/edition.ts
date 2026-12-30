import type { Course, Game } from "../sim/state";

/** The fleet pin shares save support with dev. Future ordinary promotions include the new controls. */
export const fleetOnly = import.meta.env.MODE === "fleet";

const parked = new WeakMap<Course, Course>();

export function hasHarvest(game: Game): boolean {
  return !!game.course?.harvest || game.captains.some((c) => c.course?.harvest);
}

/** Park the ship in place. Replacing or cancelling its course also releases the suspended order. */
export function parkHarvest(game: Game): void {
  for (const owner of [game, ...game.captains]) {
    const course = owner.course;
    if (!course?.harvest) continue;
    const ship = "id" in owner ? game.boats.find((b) => b.captain === owner.id)?.ship : game.ship;
    if (!ship) throw Error("Harvest order without a ship");
    if (owner === game) game.work = null;
    Object.assign(ship, { sail: 0, rudder: 0, speed: 0, turn: 0, anchored: true });
    parked.set(course, { ...course });
    delete course.harvest;
    Object.assign(course, { x: ship.x, y: ship.y, arrived: true });
  }
}

/** Restore the original orders on the saved copy only. The running fleet stays parked. */
export function forSaving(game: Game): Game {
  const course = game.course && parked.get(game.course);
  const captains = game.captains.map((c) => {
    const order = c.course && parked.get(c.course);
    return order ? { ...c, course: order } : c;
  });
  return { ...game, captains, ...(course ? { course } : {}) };
}
