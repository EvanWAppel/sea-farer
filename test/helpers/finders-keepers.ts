import { shores } from "../../src/content/seas/finders-keepers";
import type { Game } from "../../src/sim/game";
import { freshNeon } from "../../src/sim/neon";

/** Restore the Company's eight original shores before its ninth island was added. */
export function beforeFinders(g: Game) {
  const { world } = g;
  const region = world.regions.find((r) => r.name === "Finders Keepers");
  if (!region) throw Error("Missing Company sea");
  region.name = "The Long Pause";
  for (const [name, old] of shores) {
    const land = world.islands.find((i) => i.region === region.id && i.name === name);
    if (!land) throw Error(name);
    if (old) land.name = old;
    else world.islands = world.islands.filter((i) => i !== land);
  }
  g.neon = freshNeon(g.seed, world.islands);
}
