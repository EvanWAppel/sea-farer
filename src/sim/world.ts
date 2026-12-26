import { HUB, ISLAND_FIRST, ISLAND_LAST, REGION_NAMES } from "../content/names";
import { DISC, ISLANDS, REGIONS } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { int, next, type Rng, range, seedRng } from "./rng";

export type Ring = "hub" | "inner" | "middle" | "rim";

export interface Region extends Vec {
  id: number;
  ring: Ring;
  name: string;
}

export interface Island extends Vec {
  id: number;
  region: number;
  name: string;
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
  home: number;
  wind: WindPattern;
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

function shuffled<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

function makeRegions(rng: Rng): Region[] {
  const names = shuffled(rng, REGION_NAMES);
  const regions: Region[] = [{ id: 0, ring: "hub", name: HUB.region, ...CENTRE }];
  for (const { ring, count, at } of REGIONS.rings) {
    const turn = next(rng) * TAU;
    for (let i = 0; i < count; i++) {
      const angle = turn + ((i + range(rng, -0.16, 0.16)) / count) * TAU;
      const r = DISC.radius * (at + range(rng, -0.025, 0.025));
      const name = names[regions.length - 1];
      if (!name) throw new Error("not enough region names");
      regions.push({ id: regions.length, ring, name, ...polar(angle, r) });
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
    return size * Math.max(0.5, 1 + bend);
  });
}

function makeIslands(rng: Rng, regions: Region[]): Island[] {
  const names = shuffled(
    rng,
    ISLAND_FIRST.flatMap((a) => ISLAND_LAST.map((b) => `${a} ${b}`)),
  );
  const islands: Island[] = [];
  const add = (region: Region, at: Vec, coast: number[], name: string | undefined) => {
    if (!name) throw new Error("not enough island names");
    const reach = Math.max(...coast);
    islands.push({ id: islands.length, region: region.id, name, coast, reach, ...at });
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
      const size = Math.max(60, range(rng, min, max) * (1 - tries / 1500));
      const coast = makeCoast(rng, size);
      const reach = Math.max(...coast);
      const offset = polar(next(rng) * TAU, Math.sqrt(next(rng)) * spread);
      const at = { x: region.x + offset.x, y: region.y + offset.y };
      const fits =
        dist(at, CENTRE) + reach <= DISC.radius * DISC.landLimit &&
        regionAt({ regions }, at).id === region.id &&
        islands.every((o) => dist(o, at) - o.reach - reach >= REGIONS.minChannel);
      if (!fits) continue;
      add(region, at, coast, names[islands.length]);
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
  return {
    regions,
    islands,
    home: home.id,
    wind: {
      heading: next(rng) * TAU,
      phases: [next(rng) * TAU, next(rng) * TAU, next(rng) * TAU, next(rng) * TAU],
    },
  };
}
