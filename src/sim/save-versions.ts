import { UR_GAMESH } from "../content/ur-gamesh";
import { isRecord } from "./faults";
import { freshMemory } from "./ur-people";

/** After version 23, raise this whenever the shape of Game changes and add a step to MIGRATIONS. */
export const SAVE_VERSION = 27;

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
  // A completed problem survives. Version 25 didn't record which answer settled it.
  25: (game) => {
    if (!isRecord(game)) return game;
    const memory = freshMemory();
    const world = game.world;
    if (game.testing === true && isRecord(world) && Array.isArray(world.regions))
      memory.quick = world.regions.some(
        (r) => isRecord(r) && r.id === game.region && r.name === UR_GAMESH,
      );
    const claims = game.claims;
    if (
      isRecord(world) &&
      Array.isArray(world.islands) &&
      Array.isArray(world.regions) &&
      isRecord(claims) &&
      Array.isArray(claims.problems) &&
      Array.isArray(claims.forced)
    ) {
      const ur = world.regions.find((r) => isRecord(r) && r.name === UR_GAMESH);
      const ids = world.islands.filter((i) => isRecord(i) && i.region === ur?.id).map((i) => i.id);
      memory.bought = claims.problems
        .filter(
          (p) =>
            isRecord(p) &&
            p.claimed &&
            p.step !== null &&
            ids.includes(p.island) &&
            !(claims.forced as unknown[]).includes(p.island),
        )
        .map((p) => p.island);
    }
    return { ...game, memory };
  },
  26: openWater,
};

/** A ship already at sea has no remembered departure. Use the nearer shore on her first tick.
 * Old engines and paid orders stand, even at home. A captain waiting in an old save is
 * turning round in port, so leave putBack absent. */
function openWater(game: unknown) {
  if (!isRecord(game)) return game;
  if (game.firstDrive === true) game.firstDrive = false;
  return game;
}
