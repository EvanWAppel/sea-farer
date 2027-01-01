import { isRecord } from "./faults";

/** After version 23, raise this whenever the shape of Game changes and add a step to MIGRATIONS. */
export const SAVE_VERSION = 25;

/**
 * Each entry turns a save of that version into the next one, whatever later versions look like.
 * They run before the save is checked, so they must leave nonsense as nonsense for findFault to
 * name, not trip over it.
 */
export const MIGRATIONS: Record<number, (game: unknown) => unknown> = {
  // Old sides have no bearing. The pilot takes a fresh one at the next helm order.
  23: (game) => game,
  24: (game) => {
    if (!isRecord(game)) return game;
    // Full inventories only. Manifests, orders and the home market are partial.
    const empty = (goods: unknown) => {
      if (isRecord(goods)) goods.bitumen = 0;
    };
    const rows = (value: unknown) => (Array.isArray(value) ? value.filter(isRecord) : []);
    for (const owner of [game, ...rows(game.boats), ...rows(game.laidUp), ...rows(game.captains)]) {
      if (isRecord(owner.ship)) empty(owner.ship.hold);
    }
    for (const depot of [game, ...rows(game.holdings)]) empty(depot.stores);
    if (isRecord(game.world))
      for (const port of rows(game.world.ports)) {
        empty(port.stock);
        empty(port.usual);
      }
    return {
      ...game,
      claims: {
        problems: [],
        things: [],
        forced: [],
        conflicts: [],
        burned: [],
        altar: null,
        rites: null,
        reply: null,
      },
    };
  },
};
