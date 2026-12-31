import {
  CONTINENT,
  type Landmark as Drawn,
  LANDMARK_IDS,
  LANDMARKS,
  type LandmarkId,
  type MarkId,
  PLACED,
} from "../content/tales";
import { DISC, ISLANDS, REGIONS } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { bandOf } from "./regions";
import { next, type Rng } from "./rng";
import type { Game } from "./state";
import {
  atCoast,
  channelTo,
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

/** There is nothing to work at yet when landmarks are placed: sites are laid out round them. */
type Land = Pick<World, "regions" | "islands" | "home" | "ports">;
type Round = Vec & { reach: number };

const BANDS = ["easy", "middling", "hard"] as const;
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

/** The Mainland stays inner. In the deep the smaller landmarks pay middling rewards. */
export function fitsLandmark(id: LandmarkId, region: Region): boolean {
  if (id === "mainland") return region.ring === "inner";
  const { band, continent } = drawn(id);
  if (region.ring === "deep") return !continent && band === "middling";
  return region.ring === "rim" && bandOf(region) === band;
}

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
  const settled = settle(rng, land, used);
  for (const { id, island } of settled) {
    const { coast } = drawn(id);
    // No farther out than it was anywhere, so every channel is as wide as before.
    if (coast) shape(islandById(land, island), coast);
  }
  return [...raised, ...settled];
}

/** Give each landmark an island in its band, in a region without one if there is one. */
function settle(rng: Rng, land: Land, used: Set<number>): Dealt[] {
  const taken = new Set([land.home, ...land.ports.map((p) => p.island)]);
  const wideRegions = new Set(used);
  const landmarks: Dealt[] = [];
  for (const id of deal(rng)) {
    const fit = land.islands.filter(
      (i) =>
        i.region !== islandById(land, land.home).region &&
        fitsLandmark(id, land.regions[i.region] as Region) &&
        !wideRegions.has(i.region) &&
        !taken.has(i.id),
    );
    const apart = fit.filter((i) => !used.has(i.region));
    const [island] = shuffled(rng, apart.length > 0 ? apart : fit);
    if (!island) continue;
    taken.add(island.id);
    used.add(island.region);
    island.name = drawn(id).name;
    landmarks.push({ id, island: island.id, told: false });
  }
  return landmarks;
}

/** Which landmarks a planet gets: as near as can be the same number from each band. */
function deal(rng: Rng): LandmarkId[] {
  const bands = BANDS.map((band) =>
    shuffled(
      rng,
      LANDMARK_IDS.filter((id) => drawn(id).band === band && !drawn(id).continent),
    ),
  );
  // Start with the hard band when the count does not divide evenly.
  const dealt: LandmarkId[] = [];
  for (let i = bands.length - 1; dealt.length < PLACED.landmarks; i = (i || bands.length) - 1) {
    const id = bands[i]?.pop();
    if (id) dealt.push(id);
    else if (bands.every((r) => r.length === 0)) throw new Error("not enough landmarks");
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

/** Give an island another coast. */
function shape(island: Island, shares: readonly number[], reach = island.reach): void {
  island.coast = coastOf(shares, reach);
  island.reach = Math.max(...island.coast);
}

const HUB: Vec = { x: 0, y: 0 };
/** How far out there can be land. */
const EDGE = DISC.radius - DISC.landLimit;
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
  const { coast, name } = drawn(id);
  if (!coast) throw new Error(`${name} has no coast`);
  const others = land.regions.filter(
    (r) =>
      fitsLandmark(id, r) &&
      r.id !== islandById(land, land.home).region &&
      r.id !== where &&
      !used.has(r.id),
  );
  for (const region of [land.regions[where] as Region, ...shuffled(rng, others)]) {
    const plan = roomIn(rng, land, region, least);
    if (!plan) continue;
    used.add(region.id);
    const { island, at, moved } = plan;
    for (const { what, to } of moved) Object.assign(what, to);
    Object.assign(island, { x: at.x, y: at.y, name });
    shape(island, turned(coast, Math.atan2(-at.y, -at.x)), at.reach);
    return island.id;
  }
  return null;
}

interface Plan {
  island: Island;
  at: Round;
  moved: { what: Island; to: Vec }[];
}

/** The largest continent there is room for in a region, and what has to move for it. Null under `least`. */
function roomIn(rng: Rng, land: Land, region: Region, least: number): Plan | null {
  const harbours = new Set([land.home, ...land.ports.map((p) => p.island)]);
  const own = land.islands.filter((i) => i.region === region.id);
  const [island] = own.filter((i) => !harbours.has(i.id)).sort((a, b) => b.reach - a.reach);
  if (!island) return null;
  const abroad = land.islands.filter((i) => i.region !== region.id);
  const roomAt = (at: Vec) =>
    Math.min(
      CONTINENT.size[1],
      EDGE - dist(at, HUB),
      ...abroad.map((o) => dist(o, at) - o.reach - REGIONS.strait),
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

/** Find new places for the islands in a region that are in the way. Null if there are none. */
function clear(
  rng: Rng,
  land: Land,
  region: Region,
  island: Island,
  continent: Round,
): Plan["moved"] | null {
  const moved: Plan["moved"] = [];
  const islands = land.islands.filter((i) => i !== island);
  const isMoving = (i: Island) =>
    i.region === region.id && dist(i, continent) - continent.reach - i.reach < REGIONS.minChannel;
  const round: (Round & { channel: number })[] = [
    { ...continent, channel: REGIONS.minChannel },
    ...islands
      .filter((i) => !isMoving(i))
      .map((i) => ({ x: i.x, y: i.y, reach: i.reach, channel: channelTo(i, region.id) })),
  ];
  const find = (reach: number): Vec | null => {
    for (let i = 0; i < TRIES.moved; i++) {
      const at = near(rng, region, CONTINENT.spread);
      if (dist(at, HUB) + reach > EDGE || regionAt(land, at).id !== region.id) continue;
      if (round.every((o) => dist(o, at) - o.reach - reach >= o.channel)) return at;
    }
    return null;
  };
  // The largest first, as they are the hardest to find room for.
  for (const what of islands.filter(isMoving).sort((a, b) => b.reach - a.reach)) {
    const { reach } = what;
    const to = find(reach);
    if (!to) return null;
    moved.push({ what, to });
    round.push({ ...to, reach, channel: REGIONS.minChannel });
  }
  return moved;
}
