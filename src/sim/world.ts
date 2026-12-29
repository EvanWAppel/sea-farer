import { HUB, ISLAND_NAMES, REGION_NAMES } from "../content/names";
import type { ThemeId } from "../content/themes";
import { DISC, ISLANDS, LANDING, REGIONS } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { type Landmark, nameLandmarks, placeLandmarks } from "./landmarks";
import { bringOil, makePorts, type Port } from "./market";
import { nicksFor, themesFor } from "./places";
import { type Hazard, makeHazards, makeRelics, type Relic } from "./rim";
import { int, next, type Rng, range, seedRng } from "./rng";
import { enrich, layFuel, makeSites, oldSites, type Site } from "./sites";

export type Ring = "hub" | "inner" | "middle" | "rim";

export interface Region extends Vec {
  id: number;
  ring: Ring;
  /** What the chart calls it, */
  name: string;
  /** and what the crew does. */
  nick: string;
  /** What it is like, which decides what is common there. The hub has none. */
  theme: ThemeId | null;
}

export interface Island extends Vec {
  id: number;
  region: number;
  name: string;
  /** What the crew calls it. */
  nick: string;
  /** Whether the player has ever been close enough to see it. */
  seen: boolean;
  /** Distance to the coast at evenly spaced angles, clockwise from east. */
  coast: number[];
  /** The farthest any coast point gets from the middle. */
  reach: number;
}

/** Offsets that make one planet's weather different from another's. */
export interface WindPattern {
  heading: number;
  phases: [number, number, number, number];
}

export interface World {
  regions: Region[];
  islands: Island[];
  sites: Site[];
  ports: Port[];
  home: number;
  wind: WindPattern;
  /** Share of the current that is left. All of it, until somebody has a word with the machine. */
  slack: number;
  landmarks: Landmark[];
  hazards: Hazard[];
  relics: Relic[];
}

const CENTRE: Vec = { x: 0, y: 0 };

/** The region whose centre is nearest. */
export function regionAt(world: Pick<World, "regions">, at: Vec): Region {
  let best: Region | undefined;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const region of world.regions) {
    const d = dist(region, at);
    if (d < bestDistance) {
      best = region;
      bestDistance = d;
    }
  }
  if (!best) throw new Error("a world needs at least one region");
  return best;
}

/** How far the coast is from the island's middle in this direction. */
export function coastRadius(island: Pick<Island, "coast">, angle: number): number {
  const n = island.coast.length;
  const at = ((((angle % TAU) + TAU) % TAU) / TAU) * n;
  const i = Math.floor(at) % n;
  const a = island.coast[i] as number;
  const b = island.coast[(i + 1) % n] as number;
  return a + (b - a) * (at - Math.floor(at));
}

export function islandById(world: Pick<World, "islands">, id: number): Island {
  const island = world.islands.find((i) => i.id === id);
  if (!island) throw new Error(`no island ${id}`);
  return island;
}

/** Whether this is close enough to an island's coast to count as being there. */
export function atCoast(island: Island, at: Vec): boolean {
  const angle = Math.atan2(at.y - island.y, at.x - island.x);
  return dist(at, island) - coastRadius(island, angle) <= LANDING;
}

export function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function makeRegions(rng: Rng): Region[] {
  // What they are like and what the crew calls them come afterwards, from generators of their own.
  const bare = { nick: "", theme: null };
  const regions: Region[] = [{ id: 0, ring: "hub", name: HUB.region, ...bare, ...CENTRE }];
  for (const { ring, count, at } of REGIONS.rings) {
    const names = shuffled(rng, REGION_NAMES[ring]);
    const turn = next(rng) * TAU;
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + range(rng, -0.16, 0.16)) / count) * TAU;
      const r = DISC.radius * (at + range(rng, -0.025, 0.025));
      const name = names[i];
      if (!name) throw new Error("not enough region names");
      regions.push({ id: regions.length, ring, name, ...bare, ...polar(angle, r) });
    }
  }
  return regions;
}

/** A closed coast: a circle bent by a few waves of falling size. */
function makeCoast(rng: Rng, size: number): number[] {
  const waves = [2, 3, 4, 5, 7, 9].map((k) => ({
    k,
    size: range(rng, 0.05, 0.24) / k ** 0.6,
    phase: next(rng) * TAU,
  }));
  return Array.from({ length: ISLANDS.coastPoints }, (_, i) => {
    const angle = (i / ISLANDS.coastPoints) * TAU;
    const bend = waves.reduce((sum, w) => sum + w.size * Math.sin(w.k * angle + w.phase), 0);
    // Rounded, because every coast is written into every save.
    return Math.round(size * Math.max(0.5, 1 + bend) * 10) / 10;
  });
}

function makeIslands(rng: Rng, regions: Region[]): Island[] {
  const namesFor = (ring: "inner" | "middle" | "rim") => {
    const { first, last } = ISLAND_NAMES[ring];
    return shuffled(
      rng,
      first.flatMap((a) => last.map((b) => `${a} ${b}`)),
    );
  };
  const names = { inner: namesFor("inner"), middle: namesFor("middle"), rim: namesFor("rim") };
  const islands: Island[] = [];
  const add = (region: Region, at: Vec, coast: number[], name: string | undefined) => {
    if (!name) throw new Error("not enough island names");
    const reach = Math.max(...coast);
    const id = islands.length;
    islands.push({ id, region: region.id, name, nick: "", coast, reach, seen: false, ...at });
  };

  for (const region of regions) {
    if (region.ring === "hub") {
      add(region, CENTRE, makeCoast(rng, ISLANDS.hubSize), HUB.island);
      continue;
    }
    const wanted = int(rng, REGIONS.minIslands, REGIONS.maxIslands);
    let placed = 0;
    for (let tries = 0; placed < wanted; tries++) {
      // A full region stops at the minimum; below it, islands shrink until they fit.
      if (tries > 300 && placed >= REGIONS.minIslands) break;
      if (tries > 3000) throw new Error(`no room for islands in region ${region.id}`);
      const [min, max] = placed === 0 ? ISLANDS.mainSize : ISLANDS.size;
      const spread = placed === 0 ? ISLANDS.mainSpread : ISLANDS.spread;
      const size = Math.max(70, range(rng, min, max) * (1 - tries / 1500));
      const coast = makeCoast(rng, size);
      const reach = Math.max(...coast);
      const offset = polar(next(rng) * TAU, Math.sqrt(next(rng)) * spread);
      const at = { x: region.x + offset.x, y: region.y + offset.y };
      const fits =
        dist(at, CENTRE) + reach <= DISC.radius * DISC.landLimit &&
        regionAt({ regions }, at).id === region.id &&
        islands.every((o) => dist(o, at) - o.reach - reach >= REGIONS.minChannel);
      if (!fits) continue;
      add(region, at, coast, names[region.ring].pop());
      placed++;
    }
  }
  return islands;
}

export function generateWorld(seed: string): World {
  const rng = seedRng(`world:${seed}`);
  const regions = makeRegions(rng);
  const islands = makeIslands(rng, regions);
  const homeRegion = int(rng, 1, REGIONS.rings[0].count);
  const home = islands.find((i) => i.region === homeRegion);
  if (!home) throw new Error("the home region has no islands");
  const wind: WindPattern = {
    heading: next(rng) * TAU,
    phases: [next(rng) * TAU, next(rng) * TAU, next(rng) * TAU, next(rng) * TAU],
  };
  const land = { regions, islands, home: home.id };
  // Ports were always drawn after the sites, from the same generator. The sites of older planets
  // are still drawn here, so that every seed's ports stay where they were.
  const before = oldSites(rng, land);
  const ports = makePorts(rng, land);
  bringOil(seed, land, ports);
  const rings = regions.map((r) => r.ring);
  const themes = themesFor(seed, rings);
  regions.forEach((region, i) => {
    region.theme = themes[i] as ThemeId | null;
  });
  // Landmarks reshape the islands they are on, and a continent moves its neighbours. They make room
  // among those older sites, which are then thrown away, so that every seed's land is where it was.
  // The sites there are now come after, spaced along the coasts as they end up, and hazards after those.
  const landmarks = placeLandmarks(seedRng(`landmarks:${seed}`), { ...land, sites: before, ports });
  const sites = makeSites(seed, land);
  const odd = { landmarks, ...makeWaters(seed, { ...land, sites, ports }) };
  // Landmarks rename their islands too, so the crew's names come last, and keep clear of those names.
  const nicks = nicksFor(
    seed,
    rings,
    islands.map((i) => i.region),
    [...regions, ...islands].map((place) => place.name),
  );
  regions.forEach((region, i) => {
    region.nick = nicks.regions[i] as string;
  });
  islands.forEach((island, i) => {
    island.nick = nicks.islands[i] as string;
  });
  const world = { ...land, wind, sites, ports, slack: 1, ...odd };
  enrich(seedRng(`riches:${seed}`), world);
  layFuel(seed, world);
  return world;
}

/**
 * What makes one part of the sea unlike another. Drawn from seeds of their own, so that adding to
 * them moves nothing else on any planet, and so that a planet from an old save can be given them.
 * On one of those somebody lives already: `held` are the islands that are taken, and no land moves.
 */
export function makeOddities(
  seed: string,
  land: Pick<World, "regions" | "islands" | "home" | "sites" | "ports">,
  held?: ReadonlySet<number>,
): Pick<World, "landmarks" | "hazards" | "relics"> {
  const rng = seedRng(`landmarks:${seed}`);
  const landmarks = held ? nameLandmarks(rng, land, held) : placeLandmarks(rng, land);
  return { landmarks, ...makeWaters(seed, land) };
}

/** What is in the water: hazards, each beside a site at sea if it can be, and relics clear of both. */
function makeWaters(
  seed: string,
  land: Pick<World, "regions" | "islands" | "home" | "sites" | "ports">,
): Pick<World, "hazards" | "relics"> {
  const hazards = makeHazards(seedRng(`hazards:${seed}`), land);
  return { hazards, relics: makeRelics(seedRng(`relics:${seed}`), { ...land, hazards }) };
}
