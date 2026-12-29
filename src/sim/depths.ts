import { HULLS, type HullId } from "../content/hulls";
import { DEPTHS, type Depth, DISC, SHELF } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { next, seedRng } from "./rng";
import { isRich, type Site } from "./sites";
import { coastRadius, type Island, type World } from "./world";

/**
 * How deep the sea is. It follows from where the land is, so nothing of it is saved but whether it has
 * any depths at all. Every cluster of islands stands on a shelf of shallows. Between those it is deep,
 * and toward the rim it is ocean. On a planet from before there was deep water it is one shelf all over.
 */

/** A closed line round a place, as an island's coast is: how far off it is at evenly spaced angles. */
export interface Outline extends Vec {
  coast: number[];
  /** The farthest it gets. */
  reach: number;
}

export interface Shelf extends Outline {
  region: number;
}

type Land = Pick<World, "regions" | "islands" | "sites" | "hazards" | "depths">;

/** Water that can be sailed all through without leaving it. Every one can be crossed by way of its middle. */
type Pool = Outline;

/** The pools a hull can sail, and how to get from each to the ones it runs into. */
interface Chart {
  pools: readonly Pool[];
  /** By pool, and then by neighbour: a place that is well inside both. */
  joins: readonly ReadonlyMap<number, Vec>[];
  /** Which pools hang together: the same number means that there is a way. */
  parts: readonly number[];
}

export interface Waters {
  shelves: readonly Shelf[];
  /** Where the ocean begins, round the hub. */
  ocean: Outline;
  charts: Partial<Record<Depth, Chart>>;
}

// ---- Drawing the lines

const { points: POINTS } = SHELF;
const STEP = TAU / POINTS;
const at = (i: number) => ((i % POINTS) + POINTS) % POINTS;

/** The largest of the values this near each one, or their mean. */
const over = (line: readonly number[], far: number, of: (some: number[]) => number): number[] =>
  line.map((_, i) =>
    of(Array.from({ length: far * 2 + 1 }, (_, k) => line[at(i + k - far)] as number)),
  );
const mean = (some: number[]) => some.reduce((sum, n) => sum + n, 0) / some.length;

/** Bends that are the same every time for the same place, from 0 to twice `size`. */
function bends(name: string, size: number): number[] {
  const rng = seedRng(name);
  const waves = [3, 5, 8].map((k) => ({ k, phase: next(rng) * TAU }));
  return Array.from({ length: POINTS }, (_, i) =>
    waves.reduce((sum, { k, phase }) => sum + (size / 3) * (1 + Math.sin(k * i * STEP + phase)), 0),
  );
}

/**
 * Whether a site at sea is there to stay. What comes for a day and goes again is always rich, and
 * keeps clear of hazards, which is where every rich one that stays is.
 */
const isFixed = (site: Site, { hazards }: Pick<Land, "hazards">): boolean =>
  site.home || !isRich(site) || hazards.some((h) => dist(h, site) <= h.reach);

/** The shallows round a region's islands and its places to work at sea: all of them, and some room. */
function shelfOf(world: Land, region: World["regions"][number]): Shelf {
  const { x, y, id } = region;
  const far = new Array<number>(POINTS).fill(0);
  /** Take in everything within `room` of a place. */
  const include = (place: Vec, room: number) => {
    const out = Math.hypot(place.x - x, place.y - y);
    const angle = Math.atan2(place.y - y, place.x - x);
    const half = out <= room ? Math.PI : Math.asin(room / out);
    const last = Math.min(POINTS - 1, Math.ceil((2 * half) / STEP) + 1);
    const from = Math.floor((angle - half) / STEP);
    for (let i = from; i <= from + last; i++) {
      const off = i * STEP - angle;
      const aside = out * Math.sin(off);
      // The points just to either side of it are level with it, so that the line takes in all of it.
      const past = Math.abs(aside) < room ? Math.sqrt(room * room - aside * aside) : 0;
      const edge = past > 0 ? out * Math.cos(off) + past : out;
      far[at(i)] = Math.max(far[at(i)] as number, edge);
    }
  };
  for (const island of world.islands) {
    if (island.region !== id) continue;
    for (const [i, off] of island.coast.entries()) {
      const shore = polar((i / island.coast.length) * TAU, off);
      include({ x: island.x + shore.x, y: island.y + shore.y }, SHELF.coast);
    }
  }
  for (const site of world.sites)
    if (site.region === id && site.island === null && isFixed(site, world))
      include(site, SHELF.site);
  const isBare =
    world.islands.filter((i) => i.region === id).length < (region.ring === "hub" ? 1 : 2);
  const least = isBare ? SHELF.bare : Math.max(...far) * SHELF.least;
  const filled = far.map((n) => Math.max(n, least));
  // Never closer in than it has to be, whatever smoothing it does.
  const smooth = over(over(filled, SHELF.smooth, mean), SHELF.smooth, mean);
  const bend = bends(`shelf:${id}:${x.toFixed(0)}:${y.toFixed(0)}`, SHELF.wobble);
  const coast = smooth.map((n, i) => Math.max(n, filled[i] as number) + (bend[i] as number));
  return { region: id, x, y, coast, reach: Math.max(...coast) };
}

/** The line past which it is ocean: short of the shelves at the rim, and bending in toward each. */
function oceanOf(world: Land, shelves: readonly Shelf[]): Outline {
  const { short, between } = SHELF.ocean;
  const [nearest, farthest] = between.map((share) => share * DISC.radius) as [number, number];
  const rim = shelves.filter((s) =>
    world.regions.some((r) => r.id === s.region && r.ring === "rim"),
  );
  const line = Array.from({ length: POINTS }, (_, i) => {
    let out = farthest;
    for (const shelf of rim) {
      const off = Math.hypot(shelf.x, shelf.y);
      const angle = i * STEP - Math.atan2(shelf.y, shelf.x);
      const aside = Math.abs(off * Math.sin(angle));
      const room = shelf.reach + short;
      if (Math.cos(angle) <= 0 || aside >= room) continue;
      out = Math.min(out, off * Math.cos(angle) - Math.sqrt(room * room - aside * aside));
    }
    return Math.max(nearest, out);
  });
  const lowest = over(line, 1, (some) => Math.min(...some));
  const bend = bends(`ocean:${world.regions.length}`, SHELF.wobble);
  const coast = over(lowest, 2, mean).map((n, i) => n + (bend[i] as number));
  return { x: 0, y: 0, coast, reach: Math.max(...coast) };
}

/**
 * The sea with no depths to it: shallows all over, and past the rim as well, for whoever looks ahead.
 * Everybody goes by these lines, so with them any hull goes anywhere, and nothing has an edge.
 */
const ALL_SHALLOW: Waters = (() => {
  const reach = 2 * DISC.radius;
  const whole = { x: 0, y: 0, coast: new Array<number>(POINTS).fill(reach), reach };
  return { shelves: [{ ...whole, region: 0 }], ocean: whole, charts: {} };
})();

/** What was worked out for each planet, by its list of islands, which never changes in play. */
const known = new WeakMap<readonly Island[], Waters>();

/** The lines on the sea of this planet: every shelf, and where the ocean begins. For drawing, too. */
export function watersOf(world: Land): Waters {
  if (!world.depths) return ALL_SHALLOW;
  const before = known.get(world.islands);
  if (before) return before;
  const shelves = world.regions.map((region) => shelfOf(world, region));
  const waters = { shelves, ocean: oceanOf(world, shelves), charts: {} };
  known.set(world.islands, waters);
  return waters;
}

/** Say that a copy of a planet with some of its islands left out has the same sea as all of it. */
export function sameWaters(world: Land, copy: Land): void {
  known.set(copy.islands, watersOf(world));
}

// ---- Asking how deep it is

/** Whether a place is on the inside of a line. */
export function isWithin(line: Outline, x: number, y: number): boolean {
  const dx = x - line.x;
  const dy = y - line.y;
  // Every boat asks this of every shelf, so rule most of them out cheaply.
  const square = dx * dx + dy * dy;
  if (square >= line.reach * line.reach) return false;
  const off = coastRadius(line, Math.atan2(dy, dx));
  return square < off * off;
}

/** How deep the sea is here. */
export function depthAt(world: Land, { x, y }: Vec): Depth {
  const { shelves, ocean } = watersOf(world);
  for (const shelf of shelves) if (isWithin(shelf, x, y)) return "shallow";
  return isWithin(ocean, x, y) ? "deep" : "ocean";
}

const rankOf = (depth: Depth): number => DEPTHS.indexOf(depth);

/** How many bands too deep a depth is for a ship that can sail another. */
export const bandsPast = (depth: Depth, draft: Depth): number =>
  Math.max(0, rankOf(depth) - rankOf(draft));

/** Whether water this deep, or shallower, is what it is here. */
export const isSailable = (world: Land, where: Vec, draft: Depth): boolean =>
  draft === "ocean" || rankOf(depthAt(world, where)) <= rankOf(draft);

export const draftOf = ({ kind }: { kind: HullId }): Depth => HULLS[kind].draft;

/** How closely a course is looked at. The narrowest strait there is, is many times as wide. */
const LOOK_STEP = 60;

/** How far this course stays in water no deeper than `draft`, looking no farther than `far`. */
export function sailableAhead(
  world: Land,
  from: Vec,
  heading: number,
  far: number,
  draft: Depth,
): number {
  if (draft === "ocean") return far;
  const [ux, uy] = [Math.cos(heading), Math.sin(heading)];
  for (let d = Math.min(LOOK_STEP, far); ; d = Math.min(far, d + LOOK_STEP)) {
    if (!isSailable(world, { x: from.x + ux * d, y: from.y + uy * d }, draft))
      return Math.max(0, d - LOOK_STEP);
    if (d >= far) return far;
  }
}

/** Whether a straight line from here to there stays in water no deeper than `draft`. */
export function isStraight(world: Land, from: Vec, to: Vec, draft: Depth): boolean {
  const far = dist(from, to);
  if (far === 0) return isSailable(world, to, draft);
  return sailableAhead(world, from, Math.atan2(to.y - from.y, to.x - from.x), far, draft) === far;
}

// ---- Finding a way

/** Places looked at where two pools might run into each other are this far in from an edge. */
const IN = [0.97, 0.85, 0.6];

/** A place as far inside both of two pools as there is one, or null if they don't meet. */
function joinOf(a: Pool, b: Pool): Vec | null {
  if (dist(a, b) >= a.reach + b.reach) return null;
  let best: Vec | null = null;
  let least = IN[0] as number;
  const depthIn = (pool: Pool, place: Vec) =>
    dist(pool, place) / coastRadius(pool, Math.atan2(place.y - pool.y, place.x - pool.x));
  for (const [one, other] of [
    [a, b],
    [b, a],
  ] as const)
    for (const [i, off] of one.coast.entries())
      for (const share of IN) {
        const step = polar((i / one.coast.length) * TAU, off * share);
        const place = { x: one.x + step.x, y: one.y + step.y };
        const deepest = Math.max(share, depthIn(other, place));
        if (deepest > least || (deepest === least && best)) continue;
        best = place;
        least = deepest;
      }
  return best;
}

/** The pools there are for a ship of this draft. In the ocean's there is only the one, and no edge to it. */
function chartOf(world: Land, draft: Depth): Chart {
  const waters = watersOf(world);
  const before = waters.charts[draft];
  if (before) return before;
  const pools: Pool[] = [...waters.shelves];
  if (draft === "deep") pools.push(waters.ocean);
  const joins = pools.map(() => new Map<number, Vec>());
  for (const [i, a] of pools.entries())
    for (let j = i + 1; j < pools.length; j++) {
      const place = joinOf(a, pools[j] as Pool);
      if (!place) continue;
      joins[i]?.set(j, place);
      joins[j]?.set(i, place);
    }
  const parts = pools.map(() => -1);
  for (const first of pools.keys()) {
    if (parts[first] !== -1) continue;
    parts[first] = first;
    const found = [first];
    for (const i of found)
      for (const j of (joins[i] as Map<number, Vec>).keys())
        if (parts[j] === -1) {
          parts[j] = first;
          found.push(j);
        }
  }
  const chart = { pools, joins, parts };
  waters.charts[draft] = chart;
  return chart;
}

const poolsAt = ({ pools }: Chart, { x, y }: Vec): number[] =>
  pools.flatMap((pool, i) => (isWithin(pool, x, y) ? [i] : []));

/** Whether a ship of this draft can get from here to there without leaving water it can sail. */
export function canReach(world: Land, from: Vec, to: Vec, draft: Depth): boolean {
  if (draft === "ocean") return true;
  const chart = chartOf(world, draft);
  const there = poolsAt(chart, to).map((i) => chart.parts[i]);
  return there.length > 0 && poolsAt(chart, from).some((i) => there.includes(chart.parts[i]));
}

/** The shallowest draft that can get from here to there. */
export const draftBetween = (world: Land, from: Vec, to: Vec): Depth =>
  DEPTHS.find((draft) => canReach(world, from, to, draft)) ?? "ocean";

/** How far in from the edge a ship makes for when it is out of its depth. */
const ASHORE = 250;

/** The pool with its edge nearest to a ship that is out of all of them. Null only if there are none. */
function nearestOf(pools: readonly Pool[], from: Vec): Pool | null {
  let best: Pool | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const pool of pools) {
    const angle = Math.atan2(from.y - pool.y, from.x - pool.x);
    const off = dist(from, pool) - coastRadius(pool, angle);
    if (off >= nearest) continue;
    nearest = off;
    best = pool;
  }
  return best;
}

/** The nearest water it can sail to a ship that is out of it, in a pool with a way to `to` if any has. */
function wayBack({ pools, parts }: Chart, from: Vec, there: readonly number[]): Vec {
  const good = there.map((i) => parts[i]);
  const some = pools.filter((_, i) => good.includes(parts[i]));
  const pool = nearestOf(some.length > 0 ? some : pools, from);
  if (!pool) return from;
  const angle = Math.atan2(from.y - pool.y, from.x - pool.x);
  const step = polar(angle, Math.max(0, coastRadius(pool, angle) - ASHORE));
  return { x: pool.x + step.x, y: pool.y + step.y };
}

/**
 * The lines, of those in `watersOf`, round all the water that a ship of this draft can get to from here
 * without leaving what it can sail. One that is out of its depth is taken to be in the nearest it can.
 */
export function reachedFrom(world: Land, from: Vec, draft: Depth): ReadonlySet<Outline> {
  const { shelves, ocean } = watersOf(world);
  if (draft === "ocean") return new Set([...shelves, ocean]);
  const chart = chartOf(world, draft);
  const here = poolsAt(chart, from);
  if (here.length === 0) {
    const near = nearestOf(chart.pools, from);
    if (near) here.push(chart.pools.indexOf(near));
  }
  const parts = here.map((i) => chart.parts[i]);
  return new Set(chart.pools.filter((_, i) => parts.includes(chart.parts[i])));
}

/** Shares of the way from a place to the middle of its pool, tried in turn as somewhere to go first. */
const PULLS = [0.15, 0.3, 0.45, 0.6, 0.8, 1];

/**
 * Where to steer for to get to a place without leaving water of this draft: the place itself if there
 * is nothing in between, or if there is no way at all.
 */
export function passageTo(world: Land, from: Vec, to: Vec, draft: Depth): Vec {
  if (draft === "ocean" || isStraight(world, from, to, draft)) return to;
  const chart = chartOf(world, draft);
  const there = poolsAt(chart, to);
  const here = poolsAt(chart, from);
  if (here.length === 0) return wayBack(chart, from, there);
  const shared = here.find((i) => there.includes(i));
  if (shared !== undefined) return bent(world, from, to, chart.pools[shared] as Pool, draft);
  const join = nextJoin(chart, from, to, here, there);
  if (!join) return to;
  return isStraight(world, from, join.at, draft)
    ? join.at
    : bent(world, from, join.at, chart.pools[join.by] as Pool, draft);
}

/** In one pool, but not in a straight line: somewhere on the way that is nearer its middle. */
function bent(world: Land, from: Vec, to: Vec, pool: Pool, draft: Depth): Vec {
  for (const pull of PULLS) {
    const via = { x: to.x + (pool.x - to.x) * pull, y: to.y + (pool.y - to.y) * pull };
    if (isStraight(world, from, via, draft)) return via;
  }
  return pool;
}

/** The first join on the shortest way from pool to pool, and the pool it is reached through. */
function nextJoin(
  { joins }: Chart,
  from: Vec,
  to: Vec,
  here: readonly number[],
  there: readonly number[],
): { at: Vec; by: number } | null {
  const seen = new Set<number>();
  const open = here.map((pool) => ({
    pool,
    at: from,
    gone: 0,
    first: null as Vec | null,
    by: pool,
  }));
  while (open.length > 0) {
    let near = open[0] as (typeof open)[number];
    for (const o of open) if (o.gone < near.gone) near = o;
    open.splice(open.indexOf(near), 1);
    if (there.includes(near.pool)) return near.first && { at: near.first, by: near.by };
    if (seen.has(near.pool)) continue;
    seen.add(near.pool);
    for (const [pool, place] of joins[near.pool] as ReadonlyMap<number, Vec>) {
      const end = there.includes(pool) ? dist(place, to) : 0;
      const gone = near.gone + dist(near.at, place) + end;
      open.push({ pool, at: place, gone, first: near.first ?? place, by: near.by });
    }
  }
  return null;
}
