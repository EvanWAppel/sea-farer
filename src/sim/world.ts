import { HOME_SEA } from "../content/home-sea";
import { AUDIBLE, HUB, ISLAND_NAMES, OPPOSITE, REGION_NAMES } from "../content/names";
import { type LandmarkId, PLACED } from "../content/tales";
import type { ThemeId } from "../content/themes";
import { DISC, ISLANDS, LANDING, RADIUS, REGIONS } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { dealContinents, fitsLandmark, type Landmark, placeLandmarks } from "./landmarks";
import { bringOil, makePorts, openPort, type Port, sellOil } from "./market";
import { nicksFor, themesFor } from "./places";
import { bandOrHub, withDifficulty } from "./regions";
import { type Hazard, makeHazards, makeRelics, type Relic } from "./rim";
import { int, next, pick, type Rng, range, seedRng } from "./rng";
import { enrich, layFuel, makeSites, type Site } from "./sites";

export type Ring = "hub" | "inner" | "deep" | "rim" | "stopover";

export interface Region extends Vec {
  id: number;
  ring: Ring;
  difficulty: number;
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

type Unrated = Omit<Region, "difficulty">;

function makeRegions(rng: Rng, wide: readonly LandmarkId[]) {
  const bare = { nick: "", theme: null };
  const regions: Unrated[] = [{ id: 0, ring: "hub", name: HUB.region, ...bare, ...CENTRE }];
  let homeRegion = 0;
  for (const { ring, count, turn } of REGIONS.rings) {
    const fixed = new Map<number, string>();
    if (ring === "rim") {
      homeRegion = regions.length;
      fixed.set(0, HOME_SEA.region.name);
      fixed.set(REGIONS.audible, AUDIBLE);
      fixed.set(count / 2, OPPOSITE);
    }
    const names = shuffled(
      rng,
      REGION_NAMES[ring].filter((n) => ![...fixed.values()].includes(n)),
    );
    for (let i = 0; i < count; i++) {
      const angle = ((i + turn) / count) * TAU - Math.PI / 2;
      const name = fixed.get(i) ?? names.pop();
      if (!name) throw new Error("not enough region names");
      const inset = ring === "rim" && i === REGIONS.inset.step ? REGIONS.inset.by : 0;
      const at =
        i === 0 && ring === "rim" ? { x: 0, y: -RADIUS.rim } : polar(angle, RADIUS[ring] - inset);
      regions.push({ id: regions.length, ring, name, ...bare, ...at });
    }
  }
  const rated = regions.map((region) => withDifficulty(region, homeRegion));
  const chosen: number[] = [];
  for (const id of wide) {
    const free = rated.filter(
      (r) => r.id !== homeRegion && fitsLandmark(id, r) && !chosen.includes(r.id),
    );
    chosen.push(pick(rng, free).id);
  }
  return { regions: rated, wide: chosen, homeRegion };
}

function moved(at: Vec) {
  return { x: at.x - HOME_SEA.region.x, y: at.y + (-RADIUS.rim - HOME_SEA.region.y) };
}

/** A closed coast: a circle bent by a few waves of falling size. */
export function makeCoast(rng: Rng, size: number): number[] {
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

/** The least open water there can be between an island and another in this region. */
export const channelTo = (island: Pick<Island, "region">, region: number): number =>
  island.region === region ? REGIONS.minChannel : REGIONS.strait;

/** Every island there is, or null in the rare case that some region has no room for enough of them. */
function makeIslands(rng: Rng, regions: Unrated[], wide: readonly number[]): Island[] | null {
  const namesFor = (ring: "inner" | "deep" | "rim") => {
    const { first, last } = ISLAND_NAMES[ring];
    return shuffled(
      rng,
      first
        .flatMap((a) => last.map((b) => `${a} ${b}`))
        .filter((n) => !HOME_SEA.islands.some((i) => i.name === n || i.nick === n)),
    );
  };
  const names = { inner: namesFor("inner"), deep: namesFor("deep"), rim: namesFor("rim") };
  const islands: Island[] = [];
  const add = (region: Unrated, at: Vec, coast: number[], name: string | undefined) => {
    if (!name) throw new Error("not enough island names");
    const reach = Math.max(...coast);
    const id = islands.length;
    islands.push({ id, region: region.id, name, nick: "", coast, reach, seen: false, ...at });
  };

  for (const region of regions) {
    if (region.ring === "stopover") throw Error("stopovers follow the frozen islands");
    if (region.ring === "hub") {
      add(region, CENTRE, makeCoast(rng, ISLANDS.hubSize), HUB.island);
      continue;
    }
    if (region.name === HOME_SEA.region.name) {
      for (const i of HOME_SEA.islands) add(region, moved(i), [...i.coast], i.name);
      continue;
    }
    // A continent will want most of the room there is.
    const most = wide.includes(region.id) ? REGIONS.minIslands : REGIONS.maxIslands;
    const wanted =
      region.ring === "deep" ? int(rng, ...REGIONS.deep) : int(rng, REGIONS.minIslands, most);
    const { spread: widest, size: sizes } = ISLANDS;
    const farthest = widest + REGIONS.strait + 2 * sizes[1];
    const near = islands.filter((o) => dist(o, region) - o.reach < farthest);
    let placed = 0;
    for (let tries = 0; placed < wanted; tries++) {
      // A full region stops at the minimum; below it, islands shrink until they fit.
      if (tries > 300 && placed >= REGIONS.minIslands) break;
      if (tries > 3000) return null;
      const [min, max] = placed === 0 ? ISLANDS.mainSize : ISLANDS.size;
      const spread = placed === 0 ? ISLANDS.mainSpread : ISLANDS.spread;
      const size = Math.max(70, range(rng, min, max) * (1 - tries / 1500));
      const offset = polar(next(rng) * TAU, Math.sqrt(next(rng)) * spread);
      const at = { x: region.x + offset.x, y: region.y + offset.y };
      const fits = (reach: number) =>
        dist(at, CENTRE) + reach <= DISC.radius - DISC.landLimit &&
        near.every((o) => dist(o, at) - o.reach - reach >= channelTo(o, region.id));
      // Most places are no good, and a coast, which gets about this far at least, is slow to make.
      if (!fits(size * 0.98)) continue;
      const coast = makeCoast(rng, size);
      if (!fits(Math.max(...coast))) continue;
      add(region, at, coast, names[region.ring].pop());
      near.push(islands.at(-1) as Island);
      placed++;
    }
  }
  return islands;
}

/** How often to begin a planet again, if there is no room for its continents, which hardly ever happens. */
const GOES = 20;

export function generateWorld(seed: string): World {
  for (let go = 0; go < GOES; go++) {
    const world = drawWorld(seed, go === 0 ? seed : `${seed}:${go}`);
    if (world) return world;
  }
  throw new Error(`no land fits on ${seed}`);
}

/** The planet of this name, with its land drawn `from` a seed. Null if there is no room for all of it. */
function drawWorld(seed: string, from: string): World | null {
  const rng = seedRng(`world:${from}`);
  const marks = seedRng(`landmarks:${from}`);
  const continents = dealContinents(marks);
  const { regions, wide, homeRegion } = makeRegions(rng, continents);
  const islands = makeIslands(rng, regions, wide);
  if (!islands) return null;

  const home = islands.find((i) => i.region === homeRegion);
  if (!home) throw new Error("the home region has no islands");
  const wind: WindPattern = {
    heading: next(rng) * TAU,
    phases: [next(rng) * TAU, next(rng) * TAU, next(rng) * TAU, next(rng) * TAU],
  };
  const land = { regions, islands, home: home.id };
  const ports = makePorts(rng, land);
  bringOil(seed, land, ports);
  const rings = regions.map((r) => r.ring);
  const themes = themesFor(seed, regions.map(bandOrHub), homeRegion);
  regions.forEach((region, i) => {
    region.theme = themes[i] as ThemeId | null;
  });
  // Landmarks reshape the islands they are on, and a continent moves its neighbours. The sites come
  // after, spaced along the coasts as they end up, and hazards after those.
  const landmarks = placeLandmarks(marks, { ...land, ports }, continents, wide);
  if (!landmarks || landmarks.length !== PLACED.landmarks + PLACED.continents) return null;
  const sites = makeSites(seed, land);
  const odd = { landmarks, ...makeWaters(seed, { ...land, sites, ports }) };
  // Landmarks rename their islands too, so the crew's names come last, and keep clear of those names.
  const nicks = nicksFor(
    seed,
    rings,
    islands.map((i) => i.region),
    [...regions, ...islands]
      .map((place) => place.name)
      .concat(HOME_SEA.region.nick, ...HOME_SEA.islands.map((i) => i.nick)),
  );
  regions.forEach((region, i) => {
    region.nick = i === homeRegion ? HOME_SEA.region.nick : (nicks.regions[i] as string);
  });
  islands.forEach((island, i) => {
    const original = island.region === homeRegion ? HOME_SEA.islands[i - home.id] : undefined;
    island.nick = original?.nick ?? (nicks.islands[i] as string);
  });
  const world = { ...land, wind, sites, ports, slack: 1, ...odd };
  enrich(seedRng(`riches:${seed}`), world);
  layFuel(seed, world);
  const index = (island: number) => home.id + island - HOME_SEA.home;
  world.sites = sites.filter((s) => s.region !== homeRegion);
  world.sites.forEach((s, id) => {
    s.id = id;
  });
  for (const s of HOME_SEA.sites) {
    const own = "home" in s && s.home;
    world.sites.push({
      ...s,
      ...moved(s),
      region: homeRegion,
      island: s.island === null ? null : index(s.island),
      id: world.sites.length,
      stock: s.max,
      known: own,
      home: own,
      shutUntil: null,
      unease: 0,
    });
  }
  world.ports = ports.filter((p) => islands[p.island]?.region !== homeRegion);
  for (const p of HOME_SEA.ports) {
    const port = openPort(index(p.island), [...p.makes], [...p.lacks]);
    if ("oil" in p && p.oil) sellOil(port);
    world.ports.push(port);
  }
  return world;
}

/** What is in the water: hazards, each beside a site at sea if it can be, and relics clear of both. */
function makeWaters(
  seed: string,
  land: Pick<World, "regions" | "islands" | "home" | "sites" | "ports">,
): Pick<World, "hazards" | "relics"> {
  const spread = REGIONS.waters;
  const hazards = makeHazards(seedRng(`hazards:${seed}`), land, spread);
  return { hazards, relics: makeRelics(seedRng(`relics:${seed}`), { ...land, hazards }, spread) };
}
