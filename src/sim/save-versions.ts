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
  24: (game) =>
    game && typeof game === "object" && !Array.isArray(game)
      ? {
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
        }
      : game,
};
