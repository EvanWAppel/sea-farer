import {
  CONTINENT,
  type Landmark as Drawn,
  LANDMARK_IDS,
  LANDMARKS,
  type LandmarkId,
  type MarkId,
  PLACED,
} from "../content/tales";
import { DISC, ISLANDS, REGIONS, SITES } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { next, type Rng } from "./rng";
import type { Site } from "./sites";
import type { Game } from "./state";
import {
  atCoast,
  channelTo,
  coastRadius,
  type Island,
  islandById,
  type Region,
  regionAt,
  shuffled,
  type World,
} from "./world";

/** A hand-made place, on an island of its own. */
export interface Landmark {
  id: MarkId;
  island: number;
  /** Whether the player has had what there is to have there. */
  told: boolean;
}

/** One that a planet was given when it was made, and not by hand. */
type Dealt = Landmark & { id: LandmarkId };

type Land = Pick<World, "regions" | "islands" | "home" | "sites" | "ports">;
type Round = Vec & { reach: number };

const RINGS = ["inner", "middle", "rim"] as const;
const drawn = (id: LandmarkId): Drawn => LANDMARKS[id];

// ---- Being at one

/** The landmark the ship is anchored beside whose card hasn't been read, if there is one. */
export function landmarkHere({ world, ship }: Game): MarkId | null {
  if (!ship.anchored) return null;
  const here = world.islands.filter((i) => atCoast(i, ship)).map((i) => i.id);
  return world.landmarks.find((l) => !l.told && here.includes(l.island))?.id ?? null;
}

/** It has been read, and won't come up again. */
export function tellLandmark(world: Pick<World, "landmarks">, id: MarkId): void {
  const landmark = world.landmarks.find((l) => l.id === id);
  if (!landmark) throw new Error(`no landmark ${id} on this planet`);
  landmark.told = true;
}

// ---- Where they are

/** The continents a new planet has, before there is any land for them. */
export const dealContinents = (rng: Rng): LandmarkId[] =>
  shuffled(
    rng,
    LANDMARK_IDS.filter((id) => drawn(id).continent),
  ).slice(0, PLACED.continents);

export const ringOf = (id: LandmarkId): Drawn["ring"] => drawn(id).ring;

/**
 * Choose islands on a new planet for its landmarks, name them and shape them. Continents come first,
 * each in the region in `wide` that has been given room for it: whatever is in the way is moved. Null
 * if there is no room for one anywhere.
 */
export function placeLandmarks(
  rng: Rng,
  land: Land,
  continents: readonly LandmarkId[],
  wide: readonly number[],
): Dealt[] | null {
  const used = new Set<number>(wide);
  const least = Math.max(
    CONTINENT.size[0],
    CONTINENT.over * Math.max(...land.islands.map((i) => i.reach)),
  );
  const raised: Dealt[] = [];
  for (const [i, id] of continents.entries()) {
    const island = raise(rng, land, id, wide[i] as number, least, used);
    if (island === null) return null;
    raised.push({ id, island, told: false });
  }
  const settled = settle(rng, land, used, (free) => free);
  for (const { id, island } of settled) {
    const { coast } = drawn(id);
    // No farther out than it was anywhere, so every channel is as wide as before.
    if (coast) shape(land, islandById(land, island), coast);
  }
  return [...raised, ...settled];
}

/**
 * The same for a planet that somebody has lived on, from an old save. Only names change, and only of
 * islands nobody holds. It gets no continents, as there is no making room for them.
 */
export function nameLandmarks(rng: Rng, land: Land, held: ReadonlySet<number>): Landmark[] {
  return settle(rng, land, new Set(), (free) => {
    const open = free.filter((i) => !held.has(i.id));
    // The player already has a name for the ones they know.
    const unseen = open.filter((i) => !i.seen);
    return unseen.length > 0 ? unseen : open;
  });
}

/** Give each landmark an island in its ring, in a region without one if there is one. */
function settle(
  rng: Rng,
  land: Land,
  used: Set<number>,
  among: (free: Island[]) => Island[],
): Dealt[] {
  const taken = new Set([land.home, ...land.ports.map((p) => p.island)]);
  const landmarks: Dealt[] = [];
  for (const id of deal(rng)) {
    const free = land.islands.filter(
      (i) => land.regions[i.region]?.ring === drawn(id).ring && !taken.has(i.id),
    );
    const fit = among(free);
    const apart = fit.filter((i) => !used.has(i.region));
    const [island] = shuffled(rng, apart.length > 0 ? apart : fit);
    // On a small planet from an old save there can be nowhere left.
    if (!island) continue;
    taken.add(island.id);
    used.add(island.region);
    island.name = drawn(id).name;
    landmarks.push({ id, island: island.id, told: false });
  }
  return landmarks;
}

/** Which landmarks a planet gets: as near as can be the same number from each ring. */
function deal(rng: Rng): LandmarkId[] {
  const rings = RINGS.map((ring) =>
    shuffled(
      rng,
      LANDMARK_IDS.filter((id) => drawn(id).ring === ring && !drawn(id).continent),
    ),
  );
  // The outer rings are bigger, so they come first when it doesn't come out even.
  const dealt: LandmarkId[] = [];
  for (let i = rings.length - 1; dealt.length < PLACED.landmarks; i = (i || rings.length) - 1) {
    const id = rings[i]?.pop();
    if (id) dealt.push(id);
    else if (rings.every((r) => r.length === 0)) throw new Error("not enough landmarks");
  }
  return dealt;
}

// ---- Shaping land

/** The coast this drawing gives an island that gets no farther than `reach` from its middle. */
function coastOf(shares: readonly number[], reach: number): number[] {
  const n = shares.length;
  return Array.from({ length: ISLANDS.coastPoints }, (_, i) => {
    const at = (i / ISLANDS.coastPoints) * n;
    const a = shares[Math.floor(at)] as number;
    const b = shares[(Math.floor(at) + 1) % n] as number;
    const ease = (1 - Math.cos((at % 1) * Math.PI)) / 2;
    // Rounded, because every coast is written into every save, and down, to stay in reach.
    return Math.floor(reach * (a + (b - a) * ease) * 10) / 10;
  });
}

/** The same drawing, with its beginning in this direction, as near as its points allow. */
function turned(shares: readonly number[], to: number): number[] {
  const n = shares.length;
  const by = Math.round((to / TAU) * n);
  return shares.map((_, i) => shares[(((i - by) % n) + n) % n] as number);
}

/** Give an island another coast, and move whatever there is to work on it to where the coast is now. */
function shape(land: Land, island: Island, shares: readonly number[], reach = island.reach): void {
  island.coast = coastOf(shares, reach);
  island.reach = Math.max(...island.coast);
  for (const site of land.sites) {
    if (site.island !== island.id) continue;
    const angle = Math.atan2(site.y - island.y, site.x - island.x);
    const shore = polar(angle, coastRadius(island, angle));
    Object.assign(site, { x: island.x + shore.x, y: island.y + shore.y });
  }
}

const HUB: Vec = { x: 0, y: 0 };
/** How far out there can be land. */
const EDGE = DISC.radius * DISC.landLimit;
/** Places tried for the middle of a continent, and for each thing it moves. */
const TRIES = { middle: 80, moved: 500 };

/**
 * Make a continent of the largest island in a region that has no harbour: `where`, or if its islands
 * happen to lie so that there is no room even there, another of that ring. Returns its id, or null.
 */
function raise(
  rng: Rng,
  land: Land,
  id: LandmarkId,
  where: number,
  least: number,
  used: Set<number>,
): number | null {
  const { ring, coast, name } = drawn(id);
  if (!coast) throw new Error(`${name} has no coast`);
  const others = land.regions.filter((r) => r.ring === ring && r.id !== where && !used.has(r.id));
  for (const region of [land.regions[where] as Region, ...shuffled(rng, others)]) {
    const plan = roomIn(rng, land, region, least);
    if (!plan) continue;
    used.add(region.id);
    const { island, at, moved } = plan;
    for (const { what, to } of moved) move(land, what, to);
    move(land, island, at);
    island.name = name;
    shape(land, island, turned(coast, Math.atan2(-at.y, -at.x)), at.reach);
    return island.id;
  }
  return null;
}

interface Plan {
  island: Island;
  at: Round;
  moved: { what: Island | Site; to: Vec }[];
}

/** The largest continent there is room for in a region, and what has to move for it. Null under `least`. */
function roomIn(rng: Rng, land: Land, region: Region, least: number): Plan | null {
  const harbours = new Set([land.home, ...land.ports.map((p) => p.island)]);
  const own = land.islands.filter((i) => i.region === region.id);
  const [island] = own.filter((i) => !harbours.has(i.id)).sort((a, b) => b.reach - a.reach);
  if (!island) return null;
  const abroad = land.islands.filter((i) => i.region !== region.id);
  const shoals = land.sites.filter((s) => s.island === null && s.region !== region.id);
  const roomAt = (at: Vec) =>
    Math.min(
      CONTINENT.size[1],
      EDGE - dist(at, HUB),
      ...abroad.map((o) => dist(o, at) - o.reach - REGIONS.strait),
      ...shoals.map((s) => dist(s, at) - SITES.offshore),
    );
  let best: Round = { x: region.x, y: region.y, reach: 0 };
  for (let i = 0; i < TRIES.middle; i++) {
    const at = near(rng, region, CONTINENT.off);
    const reach = roomAt(at);
    if (reach > best.reach && regionAt(land, at).id === region.id) best = { ...at, reach };
  }
  // Where the rest of the region won't fit around it, it has to be smaller.
  for (let { reach } = best; reach >= least; reach *= 0.94) {
    const at = { ...best, reach };
    const moved = clear(rng, land, region, island, at);
    if (moved) return { island, at, moved };
  }
  return null;
}

/** Somewhere no more than `off` from the middle of a region. */
function near(rng: Rng, region: Region, off: number): Vec {
  const step = polar(next(rng) * TAU, Math.sqrt(next(rng)) * off);
  return { x: region.x + step.x, y: region.y + step.y };
}

/** Find new places for the islands and shoals in a region that are in the way. Null if there are none. */
function clear(
  rng: Rng,
  land: Land,
  region: Region,
  island: Island,
  continent: Round,
): Plan["moved"] | null {
  const moved: Plan["moved"] = [];
  const isBlocked = (at: Vec, reach: number, by: number) =>
    dist(at, continent) - continent.reach - reach < by;
  const islands = land.islands.filter((i) => i !== island);
  const isMoving = (i: Island) =>
    i.region === region.id && isBlocked(i, i.reach, REGIONS.minChannel);
  const isLeaving = (s: Site) => s.region === region.id && isBlocked(s, 0, SITES.offshore);
  const atSea = land.sites.filter((s) => s.island === null);
  const shoals = atSea.filter((s) => !isLeaving(s));
  const round: (Round & { channel: number })[] = [
    { ...continent, channel: REGIONS.minChannel },
    ...islands
      .filter((i) => !isMoving(i))
      .map((i) => ({ x: i.x, y: i.y, reach: i.reach, channel: channelTo(i, region.id) })),
  ];
  const find = (reach: number, fits: (at: Vec) => boolean): Vec | null => {
    for (let i = 0; i < TRIES.moved; i++) {
      const at = near(rng, region, CONTINENT.spread);
      if (dist(at, HUB) + reach > EDGE || regionAt(land, at).id !== region.id) continue;
      if (fits(at)) return at;
    }
    return null;
  };
  // The largest first, as they are the hardest to find room for.
  for (const what of islands.filter(isMoving).sort((a, b) => b.reach - a.reach)) {
    const { reach } = what;
    const to = find(
      reach,
      (at) =>
        round.every((o) => dist(o, at) - o.reach - reach >= o.channel) &&
        shoals.every((s) => dist(s, at) - reach >= SITES.offshore),
    );
    if (!to) return null;
    moved.push({ what, to });
    round.push({ ...to, reach, channel: REGIONS.minChannel });
  }
  for (const what of atSea.filter(isLeaving)) {
    const to = find(0, (at) => round.every((o) => dist(o, at) - o.reach >= SITES.offshore));
    if (!to) return null;
    moved.push({ what, to });
  }
  return moved;
}

/** Put an island, and what is on it, or a shoal, somewhere else. */
function move(land: Land, what: Island | Site, { x, y }: Vec): void {
  const by = { x: x - what.x, y: y - what.y };
  if ("coast" in what)
    for (const site of land.sites)
      if (site.island === what.id) Object.assign(site, { x: site.x + by.x, y: site.y + by.y });
  Object.assign(what, { x, y });
}
