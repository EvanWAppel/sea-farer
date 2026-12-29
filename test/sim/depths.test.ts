import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { DISC, SHELF } from "../../src/content/tuning";
import {
  bandsPast,
  canReach,
  depthAt,
  draftBetween,
  isStraight,
  type Outline,
  passageTo,
  reachedFrom,
  sailableAhead,
  sameWaters,
  watersOf,
} from "../../src/sim/depths";
import { newGame } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { generateWorld, islandById, type Region, type World } from "../../src/sim/world";

const HUB = { x: 0, y: 0 };
const SEEDS = Array.from({ length: 12 }, (_, i) => `depths-${i}`);

const edgeOf = (line: Outline): Vec[] =>
  line.coast.map((off, i) => {
    const step = polar((i / line.coast.length) * TAU, off);
    return { x: line.x + step.x, y: line.y + step.y };
  });
const homeOf = (world: World) => islandById(world, world.home);
const inRing = (world: World, ring: Region["ring"]) => world.regions.filter((r) => r.ring === ring);

describe("how deep the sea is", () => {
  it.each(SEEDS)("is shallow round all land and every place to work: %s", (seed) => {
    const world = generateWorld(seed);
    const dry: string[] = [];
    for (const island of world.islands)
      for (const [i, off] of island.coast.entries()) {
        // Halfway through the strip of shallows that every coast has.
        const step = polar((i / island.coast.length) * TAU, off + SHELF.coast / 2);
        const at = { x: island.x + step.x, y: island.y + step.y };
        if (depthAt(world, at) !== "shallow") dry.push(`${island.name} at ${i}`);
      }
    for (const site of world.sites)
      if (depthAt(world, site) !== "shallow") dry.push(`site ${site.id}`);
    expect(dry).toEqual([]);
  });

  it.each(SEEDS)("has open water between any two clusters, and more round home's: %s", (seed) => {
    const world = generateWorld(seed);
    const { shelves } = watersOf(world);
    const home = homeOf(world).region;
    for (const [i, a] of shelves.entries())
      for (const b of shelves.slice(i + 1)) {
        let gap = Number.POSITIVE_INFINITY;
        const other = edgeOf(b);
        for (const p of edgeOf(a)) for (const q of other) gap = Math.min(gap, dist(p, q));
        expect(gap).toBeGreaterThan(a.region === home || b.region === home ? 1100 : 800);
      }
  });

  it.each(SEEDS)("is deep between the middle clusters, and ocean round the rim's: %s", (seed) => {
    const world = generateWorld(seed);
    const { ocean } = watersOf(world);
    for (const at of edgeOf(ocean)) {
      expect(Math.hypot(at.x, at.y)).toBeGreaterThan(0.5 * DISC.radius);
      expect(Math.hypot(at.x, at.y)).toBeLessThan(0.7 * DISC.radius);
    }
    for (let turn = 0; turn < 40; turn++) {
      expect(depthAt(world, polar((turn / 40) * TAU, DISC.radius * 0.97))).toBe("ocean");
    }
    const home = homeOf(world);
    for (const { x, y } of [...inRing(world, "hub"), ...inRing(world, "inner")])
      expect(draftBetween(world, home, { x, y })).not.toBe("ocean");
    for (const middle of inRing(world, "middle"))
      expect(draftBetween(world, home, middle)).toBe("deep");
    for (const rim of inRing(world, "rim")) expect(draftBetween(world, home, rim)).toBe("ocean");
  });

  it("is the same every time, and for a planet that has been saved and read again", () => {
    const world = generateWorld("again");
    const read = JSON.parse(JSON.stringify(world)) as World;
    expect(watersOf(read)).toEqual(watersOf(world));
    expect(watersOf(world)).toBe(watersOf(world));
  });

  it("doesn't change when something rich comes for a while and goes", () => {
    const world = generateWorld("visitor");
    const kept = world.sites.find((s) => s.island === null && !s.home);
    if (!kept) throw new Error("nothing at sea");
    const far = polar(0.3, DISC.radius * 0.8);
    world.hazards = [];
    const visit = { ...kept, id: 9999, max: 99, ...far };
    const sites = [...world.sites.filter((s) => s !== kept), visit];
    const other = structuredClone({ ...world, sites });
    const without = structuredClone({ ...world, sites: sites.slice(0, -1) });
    expect(watersOf(other).shelves).toEqual(watersOf(without).shelves);
  });

  it("is that of the whole planet for a copy with some of its islands left out", () => {
    const world = generateWorld("copy");
    const copy = { ...world, islands: world.islands.slice(0, 3) };
    sameWaters(world, copy);
    expect(watersOf(copy)).toBe(watersOf(world));
  });
});

describe("home's cluster", () => {
  it.each(SEEDS)(
    "has two free ports, land to claim and a wreck, all in the shallows: %s",
    (seed) => {
      const { world, domains, home } = newGame(seed);
      const { region } = islandById(world, home);
      const free = world.islands.filter(
        (i) => i.region === region && i.id !== home && !domains.some((d) => d.island === i.id),
      );
      const isPort = (id: number) => world.ports.some((p) => p.island === id);
      expect(free.filter((i) => isPort(i.id)).length).toBeGreaterThanOrEqual(2);
      expect(free.filter((i) => !isPort(i.id)).length).toBeGreaterThanOrEqual(3);
      expect(world.sites.some((s) => s.region === region && s.kind === "wreck")).toBe(true);
      for (const island of free)
        expect(canReach(world, homeOf(world), island, "shallow"), island.name).toBe(true);
    },
  );
});

describe("which water a hull can sail", () => {
  it("is what its size says, and no more", () => {
    const drafts = Object.entries(HULLS).map(([id, hull]) => [id, hull.draft]);
    expect(Object.fromEntries(drafts)).toEqual({
      skiff: "shallow",
      cutter: "shallow",
      sloop: "deep",
      brig: "deep",
      frigate: "ocean",
      leviathan: "ocean",
    });
  });

  it("counts how much too deep it is", () => {
    expect(bandsPast("shallow", "deep")).toBe(0);
    expect(bandsPast("deep", "deep")).toBe(0);
    expect(bandsPast("deep", "shallow")).toBe(1);
    expect(bandsPast("ocean", "shallow")).toBe(2);
  });
});

describe("a course", () => {
  it("stays in the shallows as far as their edge, and no farther", () => {
    const world = generateWorld("course");
    const shelf = watersOf(world).shelves[homeOf(world).region] as Outline;
    const edge = shelf.coast[0] as number;
    const far = sailableAhead(world, shelf, 0, 9000, "shallow");
    expect(far).toBeLessThanOrEqual(edge);
    expect(far).toBeGreaterThan(edge - 80);
    expect(sailableAhead(world, shelf, 0, 900, "shallow")).toBe(900);
    expect(sailableAhead(world, shelf, 0, 9000, "ocean")).toBe(9000);
  });

  it("goes round what is too deep, wherever there is a way", () => {
    for (const seed of SEEDS.slice(0, 4)) {
      const world = generateWorld(seed);
      for (const [draft, ring] of [
        ["shallow", "inner"],
        ["deep", "middle"],
      ] as const) {
        const places = world.islands
          .filter((i) => canReach(world, homeOf(world), i, draft))
          .filter((i) => world.regions[i.region]?.ring === ring);
        for (const to of places.slice(0, 12)) {
          let at: Vec = homeOf(world);
          for (let leg = 0; leg < 60 && dist(at, to) > 1; leg++) {
            const via = passageTo(world, at, to, draft);
            expect(isStraight(world, at, via, draft), `${seed} to ${to.name}`).toBe(true);
            // Some of the way at a time, as a ship does it.
            const share = Math.min(1, 1500 / dist(at, via));
            at = { x: at.x + (via.x - at.x) * share, y: at.y + (via.y - at.y) * share };
          }
          expect(dist(at, to), `${seed} to ${to.name}`).toBeLessThan(1);
        }
      }
    }
  });

  it("is straight for the place when there is no way, and leads back when out of its depth", () => {
    const world = generateWorld("no way");
    const home = homeOf(world);
    const rim = inRing(world, "rim")[0] as Region;
    expect(canReach(world, home, rim, "shallow")).toBe(false);
    expect(passageTo(world, home, rim, "shallow")).toBe(rim);
    const shelf = watersOf(world).shelves[home.region] as Outline;
    const out = polar(0, (shelf.coast[0] as number) + 300);
    const lost = { x: shelf.x + out.x, y: shelf.y + out.y };
    expect(depthAt(world, lost)).toBe("deep");
    const back = passageTo(world, lost, home, "shallow");
    expect(depthAt(world, back)).toBe("shallow");
    expect(dist(lost, back)).toBeLessThan(700);
    expect(canReach(world, HUB, HUB, "shallow")).toBe(true);
  });
});

describe("the water a hull can get to", () => {
  const world = generateWorld("reach");
  const home = homeOf(world);
  const { shelves, ocean } = watersOf(world);
  const ringOf = (region: number) => world.regions[region]?.ring;
  const regions = (from: Vec, draft: "shallow" | "deep" | "ocean") => {
    const reached = reachedFrom(world, from, draft);
    return shelves.filter((s) => reached.has(s)).map((s) => s.region);
  };

  it("is home's cluster for a skiff, all but the rim's for a sloop, and all of it for a frigate", () => {
    expect(regions(home, "shallow")).toEqual([home.region]);
    expect(reachedFrom(world, home, "shallow").has(ocean)).toBe(false);
    const inside = shelves.map((s) => s.region).filter((r) => ringOf(r) !== "rim");
    expect(regions(home, "deep")).toEqual(inside);
    expect(reachedFrom(world, home, "deep").has(ocean)).toBe(true);
    expect(regions(home, "ocean")).toHaveLength(shelves.length);
  });

  it("is that of the nearest it can sail for one that is out of its depth", () => {
    const shelf = shelves[home.region] as Outline;
    const out = polar(0, (shelf.coast[0] as number) + 300);
    const lost = { x: shelf.x + out.x, y: shelf.y + out.y };
    expect(depthAt(world, lost)).toBe("deep");
    expect(regions(lost, "shallow")).toEqual([home.region]);
  });

  it("agrees with where there is a way to, wherever the ship is", () => {
    for (const draft of ["shallow", "deep"] as const)
      for (const from of shelves)
        expect(regions(from, draft)).toEqual(
          shelves.filter((s) => canReach(world, from, s, draft)).map((s) => s.region),
        );
  });
});
