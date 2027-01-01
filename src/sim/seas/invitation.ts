import type { Game } from "../state";

/** An invitation can outlast a claim. Check the other shores before starting the scene. */
export function invitedHost(game: Game, host: string) {
  const ruler = game.world.islands.find((i) => i.name === host);
  return ruler &&
    game.world.islands.every(
      (i) =>
        i.region !== ruler.region ||
        i === ruler ||
        i.id === game.home ||
        game.holdings.some((h) => h.island === i.id),
    )
    ? ruler
    : undefined;
}
