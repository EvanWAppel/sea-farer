import { describe, expect, it } from "vitest";
import {
  CONTINENT,
  type Landmark as Drawn,
  LANDMARK_IDS,
  LANDMARKS,
  type LandmarkId,
  type MarkId,
  PLACED,
} from "../../src/content/tales";
import { DISC, ISLANDS, REGIONS, SITES } from "../../src/content/tuning";
import { dist, TAU, wrap } from "../../src/sim/geometry";
import { nameLandmarks } from "../../src/sim/landmarks";
import { seedRng } from "../../src/sim/rng";
import { coastRadius, generateWorld, islandById, regionAt, type World } from "../../src/sim/world";

/** Every one here comes from the generator, and none was put there by hand. */
const drawn = (id: MarkId): Drawn => LANDMARKS[id as LandmarkId];
const isContinent = (id: MarkId) => drawn(id).continent === true;

/** Everything that is wrong with where the landmarks of a planet are. One expect for all of it: there are a lot. */
function faults(world: World): string[] {
  const { landmarks, islands, regions, ports, home, sites } = world;
  const found: string[] = [];
  const check = (ok: boolean, what: string) => ok || found.push(what);
  const big = landmarks.filter((l) => isContinent(l.id));
  check(big.length === PLACED.continents, `${big.length} continents`);
  check(landmarks.length - big.length === PLACED.landmarks, `${landmarks.length} in all`);
  check(new Set(landmarks.map((l) => l.id)).size === landmarks.length, "two alike");
  check(new Set(landmarks.map((l) => l.island)).size === landmarks.length, "two on one island");
  check(new Set(islands.map((i) => i.name)).size === islands.length, "two of one name");
  for (const { id, island, told } of landmarks) {
    const land = islandById(world, island);
    check(regions[land.region]?.ring === drawn(id).ring, `${id} in the wrong ring`);
    check(land.name === drawn(id).name, `${id} is called ${land.name}`);
    check(island !== home && !ports.some((p) => p.island === island), `${id} on a harbour`);
    check(!told, `${id} told already`);
    check(land.coast.length === ISLANDS.coastPoints, `${id} has another number of points`);
  }
  for (const { id, island } of big) {
    const land = islandById(world, island);
    const { reach, region } = land;
    const inward = Math.atan2(-land.y, -land.x);
    land.coast.forEach((c, i) => {
      const aside = Math.abs(wrap((i / land.coast.length) * TAU - inward));
      if (c < reach * 0.65) check(aside < 2, `${id} has a bay open to the rim`);
    });
    const others = islands.filter((i) => !big.some((l) => l.island === i.id));
    const next = Math.max(...others.map((i) => i.reach));
    check(reach >= CONTINENT.size[0] && reach > next * 1.2, `${id} is only ${reach}, by ${next}`);
    const shares = landmarks.filter((l) => islandById(world, l.island).region === region);
    check(shares.length === 1, `${id} shares its region`);
  }
  for (const a of islands) {
    check(regionAt(world, a).id === a.region, `${a.name} strayed`);
    check(
      dist(a, { x: 0, y: 0 }) + a.reach <= DISC.radius * DISC.landLimit + 1,
      `${a.name} is off`,
    );
    check(Math.max(...a.coast) <= a.reach + 1e-9, `${a.name} is past its reach`);
    for (const b of islands)
      if (a.id < b.id && dist(a, b) - a.reach - b.reach < REGIONS.minChannel - 1e-6)
        found.push(`no channel between ${a.name} and ${b.name}`);
  }
  for (const site of sites) {
    if (site.island === null) {
      check(regionAt(world, site).id === site.region, `site ${site.id} strayed`);
      for (const i of islands) {
        // Home's own shoal lies just off home, and is meant to.
        if (site.home && i.id === home) continue;
        if (dist(i, site) - i.reach < SITES.offshore - 1e-6) found.push(`${i.name} on a shoal`);
      }
      continue;
    }
    const land = islandById(world, site.island);
    const shore = coastRadius(land, Math.atan2(site.y - land.y, site.x - land.x));
    check(Math.abs(dist(land, site) - shore) < 1, `site ${site.id} is off the coast`);
  }
  return found;
}

describe("landmarks on a new planet", () => {
  const FIVES = Array.from({ length: 60 }, (_, i) => i * 5);
  it.each(FIVES)("are all there, and in nobody's way: seeds from %d", (from) => {
    for (let i = from; i < from + 5; i++)
      expect(faults(generateWorld(`marks-${i}`)), `marks-${i}`).toEqual([]);
  });

  it("are other ones on other planets, and all of them turn up somewhere", () => {
    const sets = Array.from({ length: 16 }, (_, i) =>
      generateWorld(`which-${i}`).landmarks.map((l) => l.id),
    );
    expect(new Set(sets.map((ids) => [...ids].sort().join())).size).toBeGreaterThan(12);
    expect(new Set(sets.flat()).size).toBe(LANDMARK_IDS.length);
  });

  it("have the coast they were drawn with, and the continents begin theirs toward the hub", () => {
    const world = generateWorld("shapes");
    for (const { id, island } of world.landmarks) {
      const { coast } = drawn(id);
      if (!coast) continue;
      const land = islandById(world, island);
      const inward = isContinent(id) ? Math.atan2(-land.y, -land.x) : 0;
      const longest = (coast.indexOf(Math.max(...coast)) / coast.length) * TAU;
      const at = (land.coast.indexOf(Math.max(...land.coast)) / ISLANDS.coastPoints) * TAU;
      expect(Math.abs(wrap(at - inward - longest)), id).toBeLessThan(0.3);
    }
  });
});

describe("landmarks on a planet from an old save", () => {
  /** A planet that is somebody's, with these islands held and these seen. */
  function lived(held: (id: number) => boolean, seen: (id: number) => boolean) {
    const world = generateWorld("lived in");
    for (const i of world.islands) i.seen = seen(i.id);
    const before = structuredClone(world);
    const mine = new Set(world.islands.filter((i) => held(i.id)).map((i) => i.id));
    const landmarks = nameLandmarks(seedRng("old"), world, mine);
    return { world, before, landmarks, mine };
  }

  it("change nothing but names, and make no continents", () => {
    const { world, before, landmarks } = lived(
      () => false,
      () => false,
    );
    expect(landmarks).toHaveLength(PLACED.landmarks);
    expect(landmarks.some((l) => isContinent(l.id))).toBe(false);
    for (const { id, island } of landmarks) {
      const land = islandById(world, island);
      expect(land.name).toBe(drawn(id).name);
      expect(world.regions[land.region]?.ring).toBe(drawn(id).ring);
      expect(world.ports.some((p) => p.island === island) || island === world.home).toBe(false);
      land.name = islandById(before, island).name;
    }
    expect(world).toEqual(before);
  });

  it("keep off what somebody holds, and what the player knows by another name", () => {
    const { world, landmarks, mine } = lived(
      (id) => id % 2 === 0,
      (id) => id % 3 === 0,
    );
    expect(landmarks).toHaveLength(PLACED.landmarks);
    for (const { island } of landmarks) {
      expect(mine.has(island)).toBe(false);
      expect(islandById(world, island).seen).toBe(false);
    }
  });

  it("go on islands that have been seen if there are no others, and are fewer if there is no land", () => {
    const known = lived(
      () => false,
      () => true,
    );
    expect(known.landmarks).toHaveLength(PLACED.landmarks);
    const full = lived(
      () => true,
      () => false,
    );
    expect(full.landmarks).toEqual([]);
  });
});
