import type { StarterId } from "../content/drives";
import { HULLS } from "../content/hulls";
import type { PowerId } from "../content/powers";
import { HAZARD_KINDS } from "../content/rim";
import type { SiteKind } from "../content/sites";
import { CONTINENT, LANDMARKS, MARKS, type MarkId, PLACED } from "../content/tales";
import { THEME_IDS } from "../content/themes";
import { DISC, SIGHT } from "../content/tuning";
import { canReach, type Outline, watersOf } from "../sim/depths";
import { embark, type Game, newGame } from "../sim/game";
import { dist, polar, TAU, type Vec } from "../sim/geometry";
import { countsAsSea } from "../sim/regions";
import { seedRng } from "../sim/rng";
import { clearSky, fillSky } from "../sim/sky";
import { barToIsland, barToRock, withRock } from "../sim/story";
import {
  coastRadius,
  type Island,
  islandById,
  type Region,
  regionAt,
  type World,
} from "../sim/world";

/**
 * Looks for the planet everybody will play on (D-071, T-1005): measures one, says what rules it out,
 * and how good it is if nothing does. It only looks at how a planet is laid out. How it plays is for
 * `pace.ts` to say.
 */

/** What a planet is like, as far as choosing one goes. Distances are in units. */
export interface Survey {
  name: string;
  /** Deep water a ship has to cross: from home's cluster to the nearest, at the narrowest anywhere, and to the hub. */
  gaps: { home: number; least: number; hub: number };
  /**
   * Home's cluster: its islands, its ports that nobody holds, its places to work, but for the home
   * island's own, and how far off a coast the wreck is that is nearest to one.
   */
  home: {
    islands: number;
    ports: number;
    sites: Partial<Record<SiteKind, number>>;
    wreck: number | null;
  };
  /** Landmarks that aren't continents, and kinds of hazard. */
  landmarks: number;
  hazards: number;
  /**
   * Each, with whether it is as big as it should be and all on the disc, whether a sloop can get to it
   * from home, and which power has its seat there.
   */
  continents: { name: string; whole: boolean; near: boolean; seat: PowerId | null }[];
  /** Outer regions that a sloop can get to from home, and how far the nearest coal it can get to is. */
  sloop: number;
  coal: number | null;
  /** Themes there are, and pairs of neighbours that share one. */
  themes: number;
  alike: number;
  /** The farthest that anywhere short of the rim is from any shallows. */
  empty: number;
  /** Words that come up again in the names of home's islands, or of the regions. */
  repeats: number;
  /** Whether there is nothing to go round on the way from home to the hub. */
  straight: boolean;
  /** How near to home a power has an island, and the widest angle at the hub with none of their seats in it. */
  powers: { nearest: number; side: number };
  /** For whoever chooses to read. */
  words: { regions: string[]; islands: string[] };
}

// ---- What rules one out, and what is only better

type Sites = Survey["home"]["sites"];
const sum = (sites: Sites, ...kinds: SiteKind[]): number =>
  kinds.reduce((n, kind) => n + (sites[kind] ?? 0), 0);

/** What a planet has to be like. *Start values*, all of them. */
const LIMITS = {
  "home-gap": ({ gaps }) => gaps.home >= 10_000,
  "least-gap": ({ gaps }) => gaps.least >= 8000,
  cluster: ({ home }) => home.islands === 8,
  ports: ({ home }) => home.ports >= 2,
  // Everybody builds with the first three and eats. A steamer burns coal, or timber nobody else is after.
  mix: ({ home: { sites } }) =>
    sum(sites, "fibre") > 0 &&
    sum(sites, "ore") > 0 &&
    sum(sites, "fish", "garden") > 0 &&
    sum(sites, "timber", "coal") > 1,
  timber: ({ home }) => sum(home.sites, "timber") > 0,
  // The first weapon takes salvage, so somebody going round the islands ought to see where there is some.
  wreck: ({ home }) => home.wreck !== null && home.wreck < SIGHT.site,
  oddities: ({ landmarks, hazards }) =>
    landmarks === PLACED.landmarks && hazards === HAZARD_KINDS.length,
  whole: ({ continents }) =>
    continents.length === PLACED.continents && continents.every((c) => c.whole),
  seats: ({ continents }) => continents.every((c) => c.seat === null),
  sloop: ({ sloop }) => sloop === 11,
  coal: ({ coal }) => coal !== null,
} as const satisfies Record<string, (survey: Survey) => boolean>;
export type LimitId = keyof typeof LIMITS;
export const LIMIT_IDS = Object.keys(LIMITS) as LimitId[];

/** The limits it breaks. */
export const againstLimits = (survey: Survey): LimitId[] =>
  LIMIT_IDS.filter((id) => !LIMITS[id](survey));

/** Where a number is between the worst and the best it could be, from 0 to 1. */
const between = (n: number, worst: number, best: number): number =>
  Math.max(0, Math.min(1, (n - worst) / (best - worst)));

/**
 * What makes one better than another, each from 0 to 1, and how much each counts for. The ends are
 * about what the worst and the best tenth of 512 planets have.
 */
const LIKES = {
  themes: { weight: 1, of: (s) => between(s.themes, THEME_IDS.length - 1, THEME_IDS.length) },
  unlike: { weight: 2, of: (s) => between(s.alike, 10, 3) },
  spread: { weight: 2, of: (s) => between(s.empty, 13500, 11000) },
  names: { weight: 2, of: (s) => between(s.repeats, 15, 7) },
  kinds: { weight: 2, of: (s) => between(Object.keys(s.home.sites).length, 4, 7) },
  // A sloop is the first ship that goes anywhere, and there ought to be something big for it to find.
  continent: { weight: 1, of: (s) => (s.continents.some((c) => c.near) ? 1 : 0) },
  hub: { weight: 1, of: (s) => (s.straight ? 0 : 0.5) + between(s.gaps.hub, 42000, 46000) / 2 },
  far: { weight: 1, of: (s) => between(s.powers.nearest, 30000, 47000) },
  sides: { weight: 2, of: (s) => between(s.powers.side, 190, 115) },
} as const satisfies Record<string, { weight: number; of: (survey: Survey) => number }>;
export type LikeId = keyof typeof LIKES;
export const LIKE_IDS = Object.keys(LIKES) as LikeId[];

/** How much of each it has, from 0 to 1. */
export const likesOf = (survey: Survey): Record<LikeId, number> =>
  Object.fromEntries(LIKE_IDS.map((id) => [id, LIKES[id].of(survey)])) as Record<LikeId, number>;

/** All of that together, from 0 to 100. */
export function scoreOf(survey: Survey): number {
  const likes = likesOf(survey);
  const most = LIKE_IDS.reduce((all, id) => all + LIKES[id].weight, 0);
  return (100 / most) * LIKE_IDS.reduce((all, id) => all + likes[id] * LIKES[id].weight, 0);
}

// ---- Measuring

const edgeOf = (line: Outline): Vec[] =>
  line.coast.map((off, i) => {
    const step = polar((i / line.coast.length) * TAU, off);
    return { x: line.x + step.x, y: line.y + step.y };
  });

/** The least water there is between the edges of two shelves. */
export function gapBetween(a: Outline, b: Outline): number {
  const other = edgeOf(b);
  let gap = Number.POSITIVE_INFINITY;
  for (const p of edgeOf(a)) for (const q of other) gap = Math.min(gap, dist(p, q));
  return gap;
}

/** Pairs of these with no other of them nearer to the middle of the line between, by index. */
export function neighbours(places: readonly Vec[]): [number, number][] {
  return places.flatMap((a, i) =>
    places.flatMap((b, j): [number, number][] => {
      const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const isBetween = (c: Vec) => c !== a && c !== b && dist(c, middle) < dist(a, b) / 2;
      return j <= i || places.some(isBetween) ? [] : [[i, j]];
    }),
  );
}

const LOOK_STEP = 1000;

/** The farthest that anywhere on the disc, but for its edge, is from one of these. */
export function emptiest(shelves: readonly Outline[]): number {
  const outlines = shelves.map((s) => ({ s, edge: edgeOf(s) }));
  const isIn = (shelf: Outline, at: Vec) =>
    dist(shelf, at) < coastRadius(shelf, Math.atan2(at.y - shelf.y, at.x - shelf.x));
  const out = DISC.radius - DISC.survey;
  let empty = 0;
  for (let x = -out; x <= out; x += LOOK_STEP)
    for (let y = -out; y <= out; y += LOOK_STEP) {
      const here = { x, y };
      if (Math.hypot(x, y) > out || shelves.some((s) => isIn(s, here))) continue;
      let near = Number.POSITIVE_INFINITY;
      for (const { s, edge } of outlines) {
        if (dist(s, here) - s.reach >= near) continue;
        for (const at of edge) near = Math.min(near, dist(at, here));
      }
      empty = Math.max(empty, near);
    }
  return empty;
}

/** The widest angle at the hub, in degrees, with none of these in it. */
export function lopsided(places: readonly Vec[]): number {
  const angles = places.map(({ x, y }) => (Math.atan2(y, x) * 360) / TAU).sort((a, b) => a - b);
  const [first = 0] = angles;
  return Math.max(...angles.map((angle, i) => (angles[i + 1] ?? first + 360) - angle));
}

/** Words that any number of names can have in them. */
const LITTLE = new Set(["the", "of", "a", "it", "to", "out", "not", "under"]);

/** How many words in these names have been in one before. */
export function repeats(names: readonly string[]): number {
  const words = names.flatMap((name) => name.toLowerCase().split(/[\s,]+/));
  const telling = words.filter((word) => !LITTLE.has(word));
  return telling.length - new Set(telling).size;
}

/** Land nearer than this to a course has to be gone round. */
const BERTH = 150;

/** Whether this land is in the way of a straight course. */
function isInTheWay(island: Island, from: Vec, to: Vec): boolean {
  const far = dist(from, to);
  const [ux, uy] = [(to.x - from.x) / far, (to.y - from.y) / far];
  const along = (island.x - from.x) * ux + (island.y - from.y) * uy;
  if (along <= 0 || along >= far) return false;
  const nearest = { x: from.x + ux * along, y: from.y + uy * along };
  return dist(nearest, island) < island.reach + BERTH;
}

/** Look over a planet that a game has just begun on. */
export function surveyOf(
  name: string,
  { world, home, powers, domains }: Pick<Game, "world" | "home" | "powers" | "domains">,
): Survey {
  // The original limits measure sea-to-sea gaps and sea counts. Stops stand inside those gaps.
  const { islands, sites } = world;
  const regions = world.regions.filter((r) => r.ring !== "stopover");
  const start = islandById(world, home);
  const shelves = watersOf(world).shelves.filter(
    (s) => world.regions[s.region]?.ring !== "stopover",
  );
  const hub = regions.findIndex((r) => r.ring === "hub");
  const isHub = (id: number) => id === hub;
  const shelfOf = (id: number) => shelves.find((s) => s.region === id) as Outline;

  const gaps = { home: Number.POSITIVE_INFINITY, least: Number.POSITIVE_INFINITY, hub: 0 };
  gaps.hub = gapBetween(shelfOf(start.region), shelfOf(hub));
  for (const [i, a] of shelves.entries())
    for (const b of shelves.slice(i + 1)) {
      // Nowhere near each other, which most aren't, and which is quicker to see.
      if (dist(a, b) - a.reach - b.reach > gaps.home) continue;
      const gap = gapBetween(a, b);
      gaps.least = Math.min(gaps.least, gap);
      if ([a.region, b.region].includes(start.region)) gaps.home = Math.min(gaps.home, gap);
    }

  const near = islands.filter((i) => i.region === start.region);
  const isHeld = (id: number) => domains.some((d) => d.island === id);
  const kinds: Sites = {};
  for (const { kind, region, home: own } of sites)
    if (region === start.region && !own) kinds[kind] = (kinds[kind] ?? 0) + 1;

  const offCoast = (at: Vec) =>
    Math.min(...near.map((i) => dist(at, i) - coastRadius(i, Math.atan2(at.y - i.y, at.x - i.x))));
  const wrecks = sites.filter((s) => s.kind === "wreck" && s.region === start.region);

  /** And not one that was put there by hand. */
  const isDealt = (id: MarkId) => id in LANDMARKS;
  const isContinent = (island: number) =>
    world.landmarks.some((l) => l.island === island && MARKS[l.id].continent);
  const isWhole = (island: Island) =>
    island.reach >= CONTINENT.size[0] - 1 &&
    edgeOf(island).every(({ x, y }) => Math.hypot(x, y) <= DISC.radius - DISC.landLimit);
  const seats = powers.flatMap((p) => (p.seat === null ? [] : [islandById(world, p.seat)]));

  const outer = regions.filter((r) => !isHub(r.id) && r.id !== start.region);
  const coal = sites.filter((s) => s.kind === "coal" && canReach(world, start, s, "deep"));
  const official = {
    regions: regions.map((r) => r.name),
    islands: near.map((i) => i.name),
  };
  return {
    name,
    gaps,
    home: {
      islands: near.length,
      ports: world.ports.filter((p) => near.some((i) => i.id === p.island) && !isHeld(p.island))
        .length,
      sites: kinds,
      wreck: wrecks.length === 0 ? null : Math.min(...wrecks.map(offCoast)),
    },
    landmarks: world.landmarks.filter((l) => isDealt(l.id) && !isContinent(l.island)).length,
    hazards: new Set(world.hazards.map((h) => h.kind)).size,
    continents: islands
      .filter((i) => isContinent(i.id))
      .map((i) => ({
        name: i.name,
        whole: isWhole(i),
        near: canReach(world, start, { x: i.x + i.reach, y: i.y }, "deep"),
        seat: powers.find((p) => p.seat === i.id)?.id ?? null,
      })),
    sloop: outer.filter((r) => canReach(world, start, r, "deep")).length,
    coal: coal.length === 0 ? null : Math.min(...coal.map((s) => dist(s, start))),
    themes: new Set(outer.map((r) => r.theme)).size,
    alike: neighbours(regions).filter(([a, b]) => regions[a]?.theme === regions[b]?.theme).length,
    empty: emptiest(shelves),
    repeats: repeats(official.regions) + repeats(official.islands),
    straight: !islands.some(
      (i) => i.id !== home && !isHub(i.region) && isInTheWay(i, start, regions[hub] as Vec),
    ),
    powers: {
      nearest: Math.min(...domains.map((d) => dist(islandById(world, d.island), start))),
      side: lopsided(seats),
    },
    words: official,
  };
}

// ---- Names, and luck

/** What planets were called when every game had one of its own. */
export const SEED_WORDS = {
  first: ["Brim", "Tilt", "Saucer", "Ladle", "Trivet", "Gasket", "Colander", "Plughole"],
  last: ["Major", "Minor", "Secundus", "Regardless", "Pending", "Again", "Proper", "Adjacent"],
} as const;

/** Names for a planet: every one the title screen used to come up with, and then longer ones like them. */
export function namesToTry(most: number): string[] {
  const { first, last } = SEED_WORDS;
  const usual = first.flatMap((a) => last.map((b) => `${a} ${b}`));
  const longer = usual.flatMap((name) =>
    last.filter((c) => !name.endsWith(c)).map((c) => `${name} ${c}`),
  );
  return [...usual, ...longer].slice(0, most);
}

/** What to ask for instead of a name, to get the planet everybody plays on. */
export const FROZEN = "frozen";

/** The islands of the planet everybody plays on that have nothing on them, for another story place. */
export function freeIslands(): { region: string; islands: string[] }[] {
  const { world } = embark("0");
  return world.regions.map(({ id, name }) => ({
    region: name,
    islands: world.islands
      .filter((i) => i.region === id && barToIsland(world, i.name) === null)
      .map((i) => i.name),
  }));
}

/** How closely it looks for free points at sea, and how far from the middle of a region's waters. */
const POINTS = { step: 200, off: 2600 };

/** A place at sea with room for a rock, and whether the first boat could get to it from home. */
export interface FreePoint extends Vec {
  skiff: boolean;
}

/**
 * Some points at sea where another story place could stand on a rock of its own, spread over the
 * regions as evenly as they go: the first in each as near its middle as can be, and the next as far
 * from that as there are any.
 */
export function freePoints(most = 30): { region: string; points: FreePoint[] }[] {
  const { world } = embark("0");
  const home = islandById(world, world.home);
  const found = world.regions
    .filter(countsAsSea)
    .map((region) => ({ region, points: [] as FreePoint[], open: pointsIn(world, region) }));
  let left = most;
  while (left > 0 && found.some((f) => f.open.length > 0))
    for (const { region, points, open } of found) {
      const apart = (at: Vec) =>
        points.length === 0 ? -dist(at, region) : Math.min(...points.map((p) => dist(p, at)));
      open.sort((a, b) => apart(b) - apart(a));
      for (let at = open.shift(); at && left > 0; at = open.shift()) {
        if (barToRock(world, at)) continue;
        const after = withRock(world, at);
        points.push({ ...at, skiff: canReach(after, home, at, HULLS.skiff.draft) });
        left--;
        break;
      }
    }
  return found.map(({ region, points }) => ({ region: region.name, points }));
}

/** Round numbers for points in a region's waters, whatever is there. */
function pointsIn(world: Pick<World, "regions">, region: Region): Vec[] {
  const { step, off } = POINTS;
  const about = (n: number) => Math.round(n / step) * step;
  const points: Vec[] = [];
  for (let x = about(region.x - off); x <= region.x + off; x += step)
    for (let y = about(region.y - off); y <= region.y + off; y += step)
      if (dist({ x, y }, region) <= off && regionAt(world, { x, y }).id === region.id)
        points.push({ x, y });
  return points;
}

/** A new game on the planet of this name, with luck of its own: 0 is what the game would give it. */
export function newLuck(name: string, drive: StarterId, luck: number): Game {
  if (name === FROZEN) return embark(`${luck}`, drive);
  const game = newGame(name, drive);
  if (luck === 0) return game;
  game.rng = seedRng(`play:${name}:${luck}`);
  game.sky = clearSky(`${name}:${luck}`);
  fillSky(game);
  return game;
}
