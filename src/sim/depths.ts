import { HULLS, type HullId } from "../content/hulls";
import { DEPTHS, type Depth, PILOT, SHELF } from "../content/tuning";
import { dist, polar, TAU, type Vec } from "./geometry";
import { onRim } from "./regions";
import { next, seedRng } from "./rng";
import { isRich, type Site } from "./sites";
import {
  type Access,
  bearingOf,
  crossingIndex,
  depthLimit,
  extent,
  highest,
  sector,
  turnBetween,
  withinRim,
} from "./waterway";
import { coastRadius, type Island, type Region, type World } from "./world";

/**
 * Every cluster of islands stands on a shelf of shallows. Between those it is deep,
 * except in the ocean band around the deep seas. The land determines the depths.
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

type Land = Pick<World, "regions" | "islands" | "sites" | "hazards">;

/** Water that can be sailed all through without leaving it. */
type Pool = Outline & { outside?: boolean };

/** The pools a hull can sail, and how to get from each to the ones it runs into. */
interface Chart {
  limit: number;
  pools: readonly Pool[];
  /** By pool, and then by neighbour: a place that is well inside both. */
  joins: readonly ReadonlyMap<number, Vec>[];
  /** Which pools hang together: the same number means that there is a way. */
  parts: readonly number[];
}

interface Stop {
  shelf: Shelf;
  exposed: number;
  legs: Crossing[];
}

export interface Waters {
  shelves: readonly Shelf[];
  /** Where the ocean begins, round the hub. */
  ocean: Outline;
  outer: Pool;
  /** Twelve whole gaps for navigation and wear. Each chart leg has its own forecast. */
  crossings: readonly Crossing[];
  legs: readonly Crossing[];
  stops: ReadonlyMap<Crossing, Stop>;
  charts: Map<string, Chart>;
}

export interface Crossing {
  from: Shelf;
  to: Shelf;
  start: Vec;
  end: Vec;
  length: number;
  roughness: number;
}
export function shorePoint(s: Shelf, angle: number) {
  const off = polar(angle, coastRadius(s, angle));
  return { x: s.x + off.x, y: s.y + off.y };
}

function stretches(world: Land, shelves: Shelf[]) {
  const rim = world.regions.filter((r) => r.ring === "rim");
  const crossings = rim.map((a, i) => {
    const b = rim[(i + 1) % rim.length] as Region;
    const from = shelves[a.id] as Shelf,
      to = shelves[b.id] as Shelf;
    const heading = Math.atan2(b.y - a.y, b.x - a.x);
    const start = shorePoint(from, heading),
      end = shorePoint(to, heading + Math.PI);
    return {
      from,
      to,
      start,
      end,
      length: dist(start, end),
      roughness: Math.max(a.difficulty, b.difficulty),
    };
  });
  const stops = new Map<Crossing, Stop>();
  for (const r of world.regions) {
    if (r.ring !== "stopover" || !onRim(r)) continue;
    const gap = crossings.at(crossingIndex(r));
    if (!gap) continue;
    const stop = shelves[r.id] as Shelf;
    const heading = Math.atan2(gap.to.y - gap.from.y, gap.to.x - gap.from.x);
    const end = shorePoint(stop, heading + Math.PI);
    const start = shorePoint(stop, heading);
    const first = { ...gap, to: stop, end, length: dist(gap.start, end) };
    const second = { ...gap, from: stop, start, length: dist(start, gap.end) };
    stops.set(gap, { shelf: stop, exposed: first.length + second.length, legs: [first, second] });
  }
  const legs = crossings.flatMap((gap) => stops.get(gap)?.legs ?? [gap]);
  return { crossings, stops, legs };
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
    world.islands.filter((i) => i.region === id).length <
    (region.ring === "hub" || region.ring === "deep" ? 1 : 2);
  const least = isBare ? SHELF.bare : Math.max(...far) * SHELF.least;
  const filled = far.map((n) => Math.max(n, least));
  // Never closer in than it has to be, whatever smoothing it does.
  const smooth = over(over(filled, SHELF.smooth, mean), SHELF.smooth, mean);
  const bend = bends(`shelf:${id}:${x.toFixed(0)}:${y.toFixed(0)}`, SHELF.wobble);
  const coast = smooth.map((n, i) => Math.max(n, filled[i] as number) + (bend[i] as number));
  return { region: id, x, y, coast, reach: Math.max(...coast) };
}

/** Both sides of the ocean lie halfway between the rings. */
function oceanLine(radius: number): Outline {
  const coast = new Array<number>(POINTS).fill(radius);
  return { x: 0, y: 0, coast, reach: radius };
}

/** What was worked out for each planet, by its list of islands, which never changes in play. */
const known = new WeakMap<readonly Island[], Waters>();

/** The lines on the sea of this planet: every shelf, and where the ocean begins. For drawing, too. */
export function watersOf(world: Land): Waters {
  const before = known.get(world.islands);
  if (before) return before;
  const shelves = world.regions.map((region) => shelfOf(world, region));
  const waters = {
    shelves,
    ocean: oceanLine(SHELF.ocean.inner),
    outer: { ...oceanLine(SHELF.ocean.outer), outside: true },
    ...stretches(world, shelves),
    charts: new Map<string, Chart>(),
  };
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
  const { shelves, ocean, outer } = watersOf(world);
  for (const shelf of shelves) if (isWithin(shelf, x, y)) return "shallow";
  return isWithin(ocean, x, y) || !isWithin(outer, x, y) ? "deep" : "ocean";
}

const rankOf = (depth: Depth): number => DEPTHS.indexOf(depth);

/** How many bands too deep a depth is for a ship that can sail another. */
export const bandsPast = (depth: Depth, draft: Depth): number =>
  Math.max(0, rankOf(depth) - rankOf(draft));

/** Only rim deep water between shelves is a crossing. */
export function crossingAt(world: Land, at: Vec, depth = depthAt(world, at)): Crossing | undefined {
  if (depth !== "deep" || at.x * at.x + at.y * at.y < SHELF.ocean.outer ** 2) return;
  return watersOf(world).crossings.at(crossingIndex(at));
}
export function shortAt(world: Land, at: Vec, access: Access): number {
  if (access === "ocean") return 0;
  const depth = depthAt(world, at);
  const crossing = typeof access !== "string" && crossingAt(world, at, depth);
  return crossing
    ? Math.max(0, crossing.roughness - extent(access))
    : bandsPast(depth, depthLimit(access));
}

/** Whether water this deep, or shallower, is what it is here. */
export const isSailable = (world: Land, where: Vec, draft: Access): boolean =>
  shortAt(world, where, draft) === 0;

export const draftOf = ({ kind }: { kind: HullId }): Depth => HULLS[kind].draft;

/** How closely a course is looked at. The narrowest strait there is, is many times as wide. */
const LOOK_STEP = 60;

/** How far this course stays in water no deeper than `draft`, looking no farther than `far`. */
export function sailableAhead(
  world: Land,
  from: Vec,
  heading: number,
  far: number,
  draft: Access,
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
export function isStraight(world: Land, from: Vec, to: Vec, draft: Access, room = 0): boolean {
  const far = dist(from, to);
  if (far === 0) return isSailable(world, to, draft);
  // Most rim passages lie wholly outside the ocean. Test the nearest point
  // on the segment once instead of sounding the entire length every helm change.
  if (
    extent(draft) > 0 &&
    withinRim(from, extent(draft)) &&
    withinRim(to, extent(draft)) &&
    Math.abs(turnBetween(from, to, draft)) <= Math.PI
  ) {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const t = Math.max(0, Math.min(1, -(from.x * dx + from.y * dy) / (far * far)));
    const nearest = Math.hypot(from.x + t * dx, from.y + t * dy);
    const outer = watersOf(world).outer.reach;
    if (nearest >= outer) {
      // Let a ship approach a destination in the margin, or sail straight out of it.
      return !room || nearest >= outer + room || t === 0 || t === 1;
    }
  }
  return sailableAhead(world, from, Math.atan2(to.y - from.y, to.x - from.x), far, draft) === far;
}

// ---- Finding a way

/** Places looked at where two pools might run into each other are this far in from an edge. */
const IN = [0.97, 0.85, 0.6];

/** A place as far inside both of two pools as there is one, or null if they don't meet. */
function joinOf(a: Pool, b: Pool): Vec | null {
  // The outer body is the exterior of a circle. Use the far side of any shelf that overlaps it.
  if (b.outside) {
    if (dist(a, b) - a.reach >= b.reach) return a;
    if (dist(a, b) + a.reach <= b.reach) return null;
    for (const share of IN.toReversed())
      for (const [i, off] of a.coast.entries()) {
        const step = polar(i * STEP, off * share);
        const join = { x: a.x + step.x, y: a.y + step.y };
        if (!isWithin(b, join.x, join.y)) return join;
      }
    return null;
  }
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
function chartOf(world: Land, draft: Access): Chart {
  const waters = watersOf(world);
  const limit = extent(draft);
  const key = depthLimit(draft) + limit;
  const before = waters.charts.get(key);
  if (before) return before;
  const pools: Pool[] = [...waters.shelves];
  if (depthLimit(draft) === "deep") pools.push(waters.ocean);
  if (limit > 0) pools.push(waters.outer);
  const joins = pools.map(() => new Map<number, Vec>());
  for (const [i, a] of pools.entries())
    for (let j = i + 1; j < pools.length; j++) {
      const b = pools[j] as Pool;
      // The fit stretches form one continuous arc through Arcadia. Only
      // shelves whose centres bound that arc can join it.
      const sea = world.regions[i];
      if (b.outside && limit < highest && sea && onRim(sea) && sea.difficulty > limit) continue;
      const place = joinOf(a, b);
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
  const chart = { pools, joins, parts, limit };
  waters.charts.set(key, chart);
  return chart;
}

function poolsAt({ pools, limit }: Chart, at: Vec) {
  const here: number[] = [];
  for (let i = 0; i < pools.length; i++) {
    const pool = pools[i] as Pool;
    if (
      pool.outside
        ? !isWithin(pool, at.x, at.y) && withinRim(at, limit)
        : isWithin(pool, at.x, at.y)
    )
      here.push(i);
  }
  return here;
}

/** Whether a ship of this draft can get from here to there without leaving water it can sail. */
export function canReach(world: Land, from: Vec, to: Vec, draft: Access): boolean {
  if (draft === "ocean") return true;
  const chart = chartOf(world, draft);
  const there = poolsAt(chart, to).map((i) => chart.parts[i]);
  return there.length > 0 && poolsAt(chart, from).some((i) => there.includes(chart.parts[i]));
}

/** The shallowest draft that can get from here to there. */
export const draftBetween = (world: Land, from: Vec, to: Vec, fitness?: number): Depth =>
  DEPTHS.find((draft) =>
    canReach(
      world,
      from,
      to,
      fitness === undefined || draft === "ocean" ? draft : { draft, fitness },
    ),
  ) ?? "ocean";

/** How far in from the edge a ship makes for when it is out of its depth. */
const ASHORE = 250;

/** At either end of the open arc the nearest point can be on the radial
 * boundary, well clear of both the shelf and the ocean. */
function rimPoint(from: Vec, limit: number, radius: number, inset: number): Vec {
  const bearing = bearingOf(from);
  const angle = Math.sign(bearing) * Math.min(Math.abs(bearing), limit * sector) - Math.PI / 2;
  const along = from.x * Math.cos(angle) + from.y * Math.sin(angle);
  const out = Math.max(radius + inset, along);
  return polar(withinRim(from, limit) ? angle : angle - (Math.sign(bearing) * inset) / out, out);
}

/** The pool with its edge nearest to a ship that is out of all of them. Null only if there are none. */
function nearestOf(pools: readonly Pool[], from: Vec, limit: number): Pool | null {
  let best: Pool | null = null;
  let nearest = Number.POSITIVE_INFINITY;
  for (const pool of pools) {
    const angle = Math.atan2(from.y - pool.y, from.x - pool.x);
    const off = pool.outside
      ? dist(from, rimPoint(from, limit, pool.reach, 0))
      : dist(from, pool) - coastRadius(pool, angle);
    if (off >= nearest) continue;
    nearest = off;
    best = pool;
  }
  return best;
}

/** The nearest water it can sail to a ship that is out of it, in a pool with a way to `to` if any has. */
function wayBack({ pools, parts, limit }: Chart, from: Vec, there: readonly number[]): Vec {
  const good = there.map((i) => parts[i]);
  const some = good.length ? pools.filter((_, i) => good.includes(parts[i])) : pools;
  const pool = nearestOf(some.length > 0 ? some : pools, from, limit);
  if (!pool) return from;
  if (pool.outside) return rimPoint(from, limit, pool.reach, ASHORE);
  const angle = Math.atan2(from.y - pool.y, from.x - pool.x);
  const step = polar(angle, Math.max(0, coastRadius(pool, angle) - ASHORE));
  return { x: pool.x + step.x, y: pool.y + step.y };
}

/** Plot a way out from the closest fit water, without granting passage across a closed stretch. */
export function fitStart(world: Land, from: Vec, draft: Access): Vec {
  if (isSailable(world, from, draft)) return from;
  return wayBack(chartOf(world, draft), from, []);
}

/**
 * The lines, of those in `watersOf`, round all the water that a ship of this draft can get to from here
 * without leaving what it can sail. One that is out of its depth is taken to be in the nearest it can.
 */
export function reachedFrom(world: Land, from: Vec, draft: Access): ReadonlySet<Outline> {
  const { shelves, ocean, outer } = watersOf(world);
  if (draft === "ocean") return new Set([...shelves, ocean, outer]);
  const chart = chartOf(world, draft);
  const here = poolsAt(chart, from);
  if (here.length === 0) {
    const near = nearestOf(chart.pools, from, chart.limit);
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
export function passageTo(world: Land, from: Vec, to: Vec, draft: Access): Vec {
  if (draft === "ocean" || isStraight(world, from, to, draft, PILOT.oceanRoom)) return to;
  const chart = chartOf(world, draft);
  const there = poolsAt(chart, to);
  const here = poolsAt(chart, from);
  if (here.length === 0) return wayBack(chart, from, there);
  if (!here.some((i) => there.some((j) => chart.parts[i] === chart.parts[j]))) return to;
  const shared = here.find((i) => there.includes(i));
  if (shared !== undefined) return bent(world, from, to, chart.pools[shared] as Pool, draft);
  const join = nextJoin(chart, here, there);
  if (!join) return to;
  return isStraight(world, from, join.at, draft, PILOT.oceanRoom)
    ? join.at
    : bent(world, from, join.at, chart.pools[join.by] as Pool, draft);
}

/** In one pool, but not in a straight line: somewhere on the way that is nearer its middle. */
function bent(world: Land, from: Vec, to: Vec, pool: Pool, draft: Access): Vec {
  if (pool.outside) {
    // Steer along the open arc, far enough out that the chord clears the ocean.
    const angle = Math.atan2(from.y, from.x);
    const delta = turnBetween(from, to, draft);
    const radius = pool.reach + SHELF.ocean.short;
    const step = Math.acos((pool.reach + PILOT.oceanRoom) / radius);
    return polar(angle + Math.sign(delta) * Math.min(step, Math.abs(delta)), radius);
  }
  for (const pull of PULLS) {
    const via = { x: to.x + (pool.x - to.x) * pull, y: to.y + (pool.y - to.y) * pull };
    if (isStraight(world, from, via, draft)) return via;
  }
  return pool;
}

/**
 * Breadth first from all starting pools. Return the first join on a path with
 * the fewest changes of pool, and the pool used to reach that join.
 */
function nextJoin(
  { joins }: Chart,
  here: readonly number[],
  there: readonly number[],
): { at: Vec; by: number } | null {
  const open = here.map((pool) => ({ pool, first: null as Vec | null, by: pool }));
  const seen = new Set(here);
  for (const { pool, first, by } of open) {
    if (there.includes(pool)) return first && { at: first, by };
    for (const [next, place] of joins[pool] as ReadonlyMap<number, Vec>) {
      if (seen.has(next)) continue;
      seen.add(next);
      open.push({ pool: next, first: first ?? place, by });
    }
  }
  return null;
}
