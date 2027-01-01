import { HULLS } from "../content/hulls";
import { STORY_PLACES, STORY_ROCK, type StoryId, type StoryPlace } from "../content/story-places";
import { DISC, ISLANDS, SITES } from "../content/tuning";
import { canReach } from "./depths";
import { dist, TAU, type Vec } from "./geometry";
import { calledIn, faultInStory } from "./story-check";
import { channelTo, type Island, type Region, regionAt, type World } from "./world";

type Land = Pick<
  World,
  "regions" | "islands" | "home" | "sites" | "ports" | "hazards" | "landmarks"
>;

/**
 * Put places made by hand on a planet nobody has been to yet (T-1008). They are kept as landmarks are.
 * It won't have one that is somewhere it can't be, and says why.
 */
export function addStories(world: Land, places: readonly StoryPlace[] = STORY_PLACES): void {
  for (const [i, place] of places.entries()) {
    const no = (why: string) => new Error(`story place ${calledIn(place, i)}: ${why}`);
    const fault = faultInStory(place);
    if (fault) throw no(fault);
    if (world.landmarks.some((l) => l.id === place.id)) throw no("there is another with that id");
    const { at } = place;
    const bar = typeof at === "string" ? barToIsland(world, at) : barToRock(world, at);
    if (bar) throw no(bar);
    const island =
      typeof at === "string"
        ? (world.islands.find((i) => i.name === at) as Island)
        : raiseRock(world, at);
    const others = [...world.regions, ...world.islands.filter((i) => i !== island)];
    for (const called of [place.name, place.nick])
      if (others.some((o) => o.name === called || o.nick === called))
        throw no(`somewhere else is called "${called}"`);
    if (place.name === place.nick) throw no("the crew has to have a name of its own for it");
    Object.assign(island, { name: place.name, nick: place.nick });
    world.landmarks.push({ id: place.id as StoryId, island: island.id, told: false });
  }
}

/** Why an island can't have a story on it, or null if it can. */
export function barToIsland(world: Land, name: string): string | null {
  const island = world.islands.find((i) => i.name === name);
  if (!island) return `there is no island called "${name}"`;
  if (island.id === world.home) return `${name} is home`;
  if (world.regions[island.region]?.ring === "hub") return `${name} is the hub`;
  if (world.landmarks.some((l) => l.island === island.id)) return `${name} has a landmark already`;
  if (world.ports.some((p) => p.island === island.id)) return `${name} is a port`;
  return null;
}

/** The same for a rock at a point at sea. It keeps as clear of everything as land does. */
export function barToRock(world: Land, at: Vec): string | null {
  const where = `${at.x}, ${at.y}`;
  if (dist(at, { x: 0, y: 0 }) + STORY_ROCK > DISC.radius - DISC.landLimit)
    return `${where} is too near the edge for land`;
  const region = regionAt(world, at);
  if (region.ring === "hub") return `${where} is in the hub's waters`;
  const land = world.islands.find(
    (i) => dist(i, at) - i.reach - STORY_ROCK < channelTo(i, region.id),
  );
  if (land) return `${where} is too close to ${land.name}`;
  if (world.sites.some((s) => s.island === null && dist(s, at) - STORY_ROCK < SITES.offshore))
    return `${where} is too close to somewhere to work at sea`;
  if (world.hazards.some((h) => dist(h, at) < h.reach + STORY_ROCK))
    return `${where} is in reach of a hazard`;
  const joined = joinedBy(world, at, region);
  if (joined)
    return `${where} would join the shallows of ${region.name} to those of ${joined.name}`;
  return null;
}

/** A copy of the planet with a rock at this point. */
export function withRock<T extends Land>(world: T, at: Vec): T {
  const copy = { ...world };
  raiseRock(copy, at);
  return copy;
}

/**
 * The waters that a rock here would let a small ship sail to from those it is in, which it couldn't
 * before: every rock has shallows round it, and those of two clusters must not meet.
 */
function joinedBy(world: Land, at: Vec, from: Region): Region | undefined {
  const { draft } = HULLS.skiff;
  const after = withRock(world, at);
  return world.regions.find(
    (to) => canReach(after, from, to, draft) && !canReach(world, from, to, draft),
  );
}

/** A small round island with a few bumps in it. */
export function raiseRock(world: Land, { x, y }: Vec, preferred?: number): Island {
  const coast = Array.from({ length: ISLANDS.coastPoints }, (_, i) => {
    const angle = (i / ISLANDS.coastPoints) * TAU;
    const bump = 0.86 + 0.09 * Math.sin(3 * angle + 1) + 0.05 * Math.sin(5 * angle);
    return Math.round(STORY_ROCK * bump * 10) / 10;
  });
  const { id: region } = regionAt(world, { x, y });
  const reach = Math.max(...coast);
  // A save can lack an earlier seat but already have a later one. Never move existing islands.
  const id =
    preferred !== undefined && !world.islands.some((i) => i.id === preferred)
      ? preferred
      : world.islands.reduce((next, i) => Math.max(next, i.id + 1), 0);
  const rock = { id, region, name: "", nick: "", x, y, coast, reach };
  const island = { ...rock, seen: false };
  // A new list, as what is worked out about the sea is kept by the one it is of.
  world.islands = [...world.islands, island];
  return island;
}
