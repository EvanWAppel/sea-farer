import { embark } from "../../src/sim/game";
import { waysOnto } from "../../src/sim/holdings";
import { islandById } from "../../src/sim/world";
import { anchorBy } from "./game";
import { hold } from "./holdings";

/** A coal outpost without a garden, in the player's starting waters. */
export function coalPort(away = false) {
  const game = embark("Little Pit");
  const { world, home } = game;
  const start = islandById(world, home);
  const island = world.islands.find(
    (i) =>
      i.id !== home &&
      (i.region !== start.region) === away &&
      world.regions[i.region]?.ring !== "hub" &&
      (!away || waysOnto(game, i.id).includes("outpost")) &&
      !world.ports.some((p) => p.island === i.id) &&
      world.sites.some((s) => s.island === i.id),
  );
  if (!island) throw Error("No coast for the outpost");
  island.seen = true;
  const sites = world.sites.filter((s) => s.island === island.id);
  const seam = sites[0];
  if (!seam) throw Error("No shore site");
  for (const site of sites)
    Object.assign(site, { known: true, kind: site === seam ? "coal" : "ore" });
  anchorBy(game, island);
  game.region = island.region;
  game.coin = 500;
  game.firstDrive = false;
  const holding = hold(game, island.id);
  return { game, island, holding, seam };
}
