import { SITE_KINDS } from "../content/sites";
import { depotOn } from "../sim/holdings";
import { localIsland } from "../sim/industry";
import type { Game } from "../sim/state";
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
