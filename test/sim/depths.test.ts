import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { DISC, RADIUS, SHELF } from "../../src/content/tuning";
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
import { thePlanet } from "../../src/sim/frozen";
import { newGame } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import {
  coastRadius,
  generateWorld,
  islandById,
  type Region,
  type World,
} from "../../src/sim/world";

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
  it("returns a stranded sloop to the nearer ocean boundary on either side", () => {
    const world = thePlanet().world;
    const { ocean, outer } = watersOf(world);
    for (const [radius, near, far] of [
      [ocean.reach + 100, ocean, outer],
      [outer.reach - 100, outer, ocean],
    ] as const) {
      const at = { x: radius, y: 0 };
      expect(depthAt(world, at)).toBe("ocean");
      const reached = reachedFrom(world, at, "deep");
      expect(reached.has(near)).toBe(true);
      expect(reached.has(far)).toBe(false);
    }
  });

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

  it.each(SEEDS)("has an ocean between two bodies of deep water: %s", (seed) => {
    const world = generateWorld(seed);
    const { ocean, outer } = watersOf(world);
    for (const [line, min, max] of [
      [ocean, RADIUS.inner, RADIUS.deep],
      [outer, RADIUS.deep, RADIUS.rim],
    ] as const) {
      for (const at of edgeOf(line)) {
        expect(Math.hypot(at.x, at.y)).toBeGreaterThan(min);
        expect(Math.hypot(at.x, at.y)).toBeLessThan(max);
      }
    }
    for (let turn = 0; turn < 40; turn++)
      expect(depthAt(world, polar((turn / 40) * TAU, DISC.radius - 500))).toBe("deep");
    const home = homeOf(world);
    for (const r of world.regions)
      expect(draftBetween(world, home, r)).toBe(
        r.id === home.region ? "shallow" : r.ring === "rim" ? "deep" : "ocean",
      );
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

describe("where the ocean begins", () => {
  it("is well short of every cluster at the rim, and mostly by as much as it is meant to be", () => {
    const { ocean } = SHELF;
    const gaps = [...SEEDS.map((s) => generateWorld(s)), thePlanet().world].flatMap((world) => {
      const line = watersOf(world).outer;
      return watersOf(world)
        .shelves.filter((s) => world.regions[s.region]?.ring === "rim")
        .map((s) => {
          const out = (at: Vec) => dist(at, HUB) - coastRadius(line, Math.atan2(at.y, at.x));
          return Math.min(...edgeOf(s).map(out));
        });
    });
    expect(Math.min(...gaps)).toBeGreaterThan(500);
    const [middle = 0] = gaps.toSorted((a, b) => a - b).slice(gaps.length >> 1);
    expect(middle).toBeGreaterThan(ocean.short);
    expect(ocean.short).toBeGreaterThanOrEqual(1200);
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
        ["shallow", "rim"],
        ["deep", "rim"],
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
    const rim = inRing(world, "rim").find((r) => r.id !== home.region) as Region;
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

describe("the way", () => {
  /** A sea with nothing in it but round clusters of the same size at these places. */
  function sea(...places: Vec[]): Pick<World, "regions" | "islands" | "sites" | "hazards"> {
    const like = generateWorld("depths-0");
    const [region, island] = [like.regions[1], like.islands[1]];
    if (!region || !island) throw new Error("nothing to copy");
    const round = { coast: new Array<number>(40).fill(700), reach: 700 };
    return {
      regions: places.map((at, id) => ({ ...region, ...at, id, ring: "inner" })),
      islands: places.flatMap((at, i) =>
        [0, 1].map((k) => ({ ...island, ...round, ...at, id: 2 * i + k, region: i })),
      ),
      sites: [],
      hazards: [],
    };
  }

  it("back, from out of its depth, is to shallows that lead where it is bound, not the nearest", () => {
    const [near, bound] = [
      { x: 2000, y: 0 },
      { x: 6500, y: 0 },
    ];
    const world = sea(near, bound);
    const lost = { x: 4000, y: 0 };
    expect(depthAt(world, lost)).toBe("deep");
    expect(canReach(world, passageTo(world, lost, near, "shallow"), near, "shallow")).toBe(true);
    expect(canReach(world, passageTo(world, lost, bound, "shallow"), bound, "shallow")).toBe(true);
    // Bound for nowhere it could get to, any will do.
    const nowhere = { x: 0, y: 7000 };
    expect(canReach(world, passageTo(world, lost, nowhere, "shallow"), near, "shallow")).toBe(true);
  });

  it("round a bend keeps to the edge, and doesn't go by way of the middle", () => {
    const world = generateWorld("depths-10");
    const bend = watersOf(world)
      .shelves.flatMap((shelf) => {
        const points = shelf.coast.map((r, i) => {
          const step = polar((i * TAU) / shelf.coast.length, r * 0.95);
          return { x: shelf.x + step.x, y: shelf.y + step.y };
        });
        return points.slice(6).map((p, i) => [points[i] as Vec, p] as const);
      })
      .find(([a, b]) => !isStraight(world, a, b, "shallow"));
    if (!bend) throw Error("no bend");
    const [from, to] = bend;
    expect(isStraight(world, from, to, "shallow")).toBe(false);
    let [at, gone] = [from, 0];
    for (let leg = 0; leg < 40 && dist(at, to) > 1; leg++) {
      const via = passageTo(world, at, to, "shallow");
      expect(isStraight(world, at, via, "shallow")).toBe(true);
      const share = Math.min(1, 700 / dist(at, via));
      gone += dist(at, via) * share;
      at = { x: at.x + (via.x - at.x) * share, y: at.y + (via.y - at.y) * share };
    }
    expect(dist(at, to)).toBeLessThan(1);
    expect(gone).toBeLessThan(dist(from, to) * 1.3);
  });

  it("keeps the shallow shelves of distinct seas separate", () => {
    for (const world of [...SEEDS.map((s) => generateWorld(s)), thePlanet().world])
      for (const a of world.regions)
        for (const b of world.regions) expect(canReach(world, a, b, "shallow")).toBe(a === b);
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

  it("is home's cluster for a skiff, the rim for a sloop, and all of it for a frigate", () => {
    expect(regions(home, "shallow")).toEqual([home.region]);
    expect(reachedFrom(world, home, "shallow").has(ocean)).toBe(false);
    const inside = shelves.map((s) => s.region).filter((r) => ringOf(r) === "rim");
    expect(regions(home, "deep")).toEqual(inside);
    expect(reachedFrom(world, home, "deep").has(ocean)).toBe(false);
    expect(reachedFrom(world, home, "deep").has(watersOf(world).outer)).toBe(true);
    expect(regions(home, "ocean")).toHaveLength(shelves.length);
    expect(reachedFrom(world, home, "ocean").has(ocean)).toBe(true);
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
