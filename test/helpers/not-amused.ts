import type { Game } from "../../src/sim/game";
import { freshNeon } from "../../src/sim/neon";

/** Recreate the three-island stopover from before Composure was charted. */
export function beforeComposure(g: Game) {
  const w = g.world;
  const stop = w.regions.find((r) => r.name === "Not Amused");
  const palace = w.islands.find((i) => i.region === stop?.id && i.name === "Composure");
  if (!stop || !palace) throw Error("Missing stopover");
  stop.name = "The Expected Hill";
  for (const [name, former] of [
    ["Crape", "The Listening Ear"],
    ["Long Face", "The Other Well"],
    ["Hold Still", "The Listening Window"],
  ] as const) {
    const i = w.islands.find((i) => i.region === stop.id && i.name === name);
    if (!i) throw Error(name);
    i.name = former;
  }
  w.islands = w.islands.filter((i) => i.id !== palace.id);
  g.neon = freshNeon(g.seed, w.islands);
  return palace;
}
