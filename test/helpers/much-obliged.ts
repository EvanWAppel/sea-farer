import type { Game } from "../../src/sim/game";
import { freshNeon } from "../../src/sim/neon";

/** Restore the unseated inner sea before High Dudgeon was charted. */
export function beforeCastle(g: Game) {
  const region = g.world.regions.find((r) => r.name === "Much Obliged");
  if (!region) throw Error("Missing nobles' sea");
  region.name = "Sea of Adequate Tranquility";
  g.world.islands = g.world.islands.filter((i) => i.name !== "High Dudgeon");
  delete g.seas["Much Obliged"];
  g.neon = freshNeon(g.seed, g.world.islands);
}
