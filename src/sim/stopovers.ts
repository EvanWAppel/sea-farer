import { ISLAND_NAMES } from "../content/names";
import { ISLANDS, STOPOVERS } from "../content/tuning";
import { polar, TAU } from "./geometry";
import { bringOil, makePorts } from "./market";
import { nicksFor, themesFor } from "./places";
import { bandOf } from "./regions";
import { int, next, range, seedRng } from "./rng";
import { layFuel, makeSites } from "./sites";
import { type Island, makeCoast, type Region, shuffled, type World } from "./world";

/** Add to the thawed planet only. Nothing here draws on the planet's or the player's luck. */
export function addStopovers(world: World, former: Pick<Island, "name" | "nick">[]) {
  const { seed, gaps, spread } = STOPOVERS;
  const rng = seedRng(seed);
  const used = [...former, ...world.regions, ...world.islands].flatMap((p) => [p.name, p.nick]);
  // Use the generator's two-part place names for the clusters as well as the islands.
  const pool = (ring: "rim" | "inner") => {
    const { first, last } = ISLAND_NAMES[ring];
    return shuffled(
      rng,
      first.flatMap((a) => last.map((b) => `${a} ${b}`)).filter((n) => !used.includes(n)),
    );
  };
  const names = { rim: pool("rim"), inner: pool("inner") };
  const regions: Region[] = [],
    islands: Island[] = [];
  for (const [a, b] of gaps) {
    const from = world.regions[a],
      to = world.regions[b];
    if (!from || !to || (from.ring !== "rim" && from.ring !== "inner") || from.ring !== to.ring)
      throw Error("missing stopover gap");
    const available = names[from.ring];
    const name = () => {
      const n = available.pop();
      if (!n) throw Error("not enough stopover names");
      return n;
    };
    const region: Region = {
      id: world.regions.length + regions.length,
      ring: "stopover",
      difficulty: to.difficulty,
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
      name: name(),
      nick: "",
      theme: null,
    };
    regions.push(region);
    const count = int(rng, ...STOPOVERS.islands);
    const angle = next(rng) * TAU;
    for (let i = 0; i < count; i++) {
      const off = polar(angle + (i * TAU) / count, spread);
      const coast = makeCoast(rng, range(rng, ...ISLANDS.size));
      islands.push({
        id: world.islands.length + islands.length,
        region: region.id,
        name: name(),
        nick: "",
        seen: false,
        x: region.x + off.x,
        y: region.y + off.y,
        coast,
        reach: Math.max(...coast),
      });
    }
  }
  const themes = themesFor(seed, regions.map(bandOf));
  const nicks = nicksFor(
    seed,
    regions.map((r) => r.ring),
    islands.map((i) => i.region),
    used.concat([...regions, ...islands].map((p) => p.name)),
  );
  for (const [i, r] of regions.entries()) {
    r.theme = themes[i] ?? null;
    r.nick = nicks.regions[i] as string;
  }
  for (const [i, land] of islands.entries()) land.nick = nicks.islands[i] as string;

  world.regions.push(...regions);
  world.islands.push(...islands);
  const local = { regions, islands: world.islands, home: world.home };
  const ports = makePorts(rng, local);
  bringOil(seed, world, ports);
  world.ports.push(...ports);
  const sites = makeSites(seed, local, true);
  layFuel(seed, { regions: world.regions, sites });
  for (const site of sites) world.sites.push({ ...site, id: world.sites.length });
}
