import { SEA_CLAIMS } from "../content/claiming";
import { UR_GAMESH } from "../content/ur-gamesh";
import { isRecord } from "./faults";
import { freshNeon } from "./neon";
import { blankSea } from "./sea-memory";
import { freshMemory } from "./ur-people";

/** After version 23, raise this whenever the shape of Game changes and add a step to MIGRATIONS. */
export const SAVE_VERSION = 29;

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
  // Before the beach offered a choice, resume without asking the player to land again.
  26: (game) => (isRecord(game) ? { ...game, gender: "neither" } : game),
  // Give older saves their seed's first signs.
  27: (game) => {
    if (!isRecord(game) || typeof game.seed !== "string" || !isRecord(game.world)) return game;
    const land = game.world.islands;
    if (!Array.isArray(land) || !land.every(isRecord)) return game;
    const shores = land.flatMap(({ id, region }) =>
      typeof id === "number" && typeof region === "number" ? [{ id, region }] : [],
    );
    return { ...game, neon: freshNeon(game.seed, shores) };
  },
  28: (game) => {
    if (!isRecord(game) || !isRecord(game.world) || !isRecord(game.claims)) return game;
    const { islands, regions, home: worldHome } = game.world;
    const { problems, forced, conflicts } = game.claims;
    if (![islands, regions, problems, forced, conflicts, game.holdings].every(Array.isArray))
      return game;
    const rows = (a: unknown) => (a as unknown[]).filter(isRecord);
    const seas: Record<string, unknown> = {};
    const next = { ...game, seas };
    const memory = isRecord(game.memory)
      ? { seen: false, pressed: false, arrived: false, settled: null, facts: {}, ...game.memory }
      : isRecord(game.seas)
        ? game.seas[UR_GAMESH]
        : undefined;
    if (rows(regions).some((r) => r.name === UR_GAMESH)) {
      seas[UR_GAMESH] = memory;
      Reflect.deleteProperty(next, "memory");
    } else Object.assign(next, { memory });
    // A local purchase or show of force may predate the contact's problem.
    for (const sea of SEA_CLAIMS) {
      if (
        sea.sea === UR_GAMESH ||
        (sea.home && !rows(islands).some((i) => i.id === worldHome && i.name === sea.home))
      )
        continue;
      const region = rows(regions).find((r) => r.name === sea.sea);
      if (!region) continue;
      const lands = rows(islands).filter((i) => i.region === region.id);
      const held = rows(game.holdings);
      for (const h of held) {
        const i = lands.find((i) => i.id === h.island);
        if (
          !i ||
          !sea.problems.some((p) => p.island === i.name) ||
          rows(problems).some((p) => p.island === i.id)
        )
          continue;
        (problems as unknown[]).push({ island: i.id, step: 0, since: game.tick, claimed: true });
        seas[sea.sea] ??= blankSea();
        const local = seas[sea.sea] as ReturnType<typeof blankSea>;
        if (h.how === "force") (forced as unknown[]).push(i.id);
        else local.bought.push(i.id as number);
      }
      const host = lands.find((i) => i.name === sea.conflict?.island);
      if (
        host &&
        sea.all &&
        lands.every((i) => i.id === game.home || held.some((h) => h.island === i.id)) &&
        !rows(conflicts).some((c) => c.island === host.id)
      )
        (conflicts as unknown[]).push({ island: host.id, result: null });
    }
    return next;
  },
};
