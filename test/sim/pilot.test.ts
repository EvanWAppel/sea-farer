import { describe, expect, it } from "vitest";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { MARKS } from "../../src/content/tales";
import { DISC, NO_SAIL, PILOT, TICKS_PER_SECOND } from "../../src/content/tuning";
import { depthAt, draftOf, watersOf } from "../../src/sim/depths";
import { currentAt, windAt } from "../../src/sim/fields";
import type { Game } from "../../src/sim/game";
import { dist, polar, type Vec } from "../../src/sim/geometry";
import { handlingFor } from "../../src/sim/handling";
import { canReturn, courseTo, sailToward, steerFor } from "../../src/sim/pilot";
import { sail } from "../../src/sim/sailing";
import { coastRadius, type Island } from "../../src/sim/world";
import { calmWind, gameAt, ofType, openSea, run } from "../helpers/game";

const S = TICKS_PER_SECOND;

const roundGame = (i: number) => gameAt({ x: 0, y: 0 }, 0, `round-${i}`);

/** Seconds the pilot takes to come within 100 of a place, or null if it never does. */
function voyage(game: Game, to: Vec, limit = 400): { seconds: number | null; hits: number } {
  let hits = 0;
  for (let t = 0; t < limit * S; t += 5) {
    if (dist(game.ship, to) < 100) return { seconds: t / S, hits };
    hits += ofType(run(game, 5, sailToward(game, to)), "aground").length;
  }
  return { seconds: null, hits };
}

describe("the pilot", () => {
  it("gets anywhere in open water, tacking when it has to, in sensible time", () => {
    // The wind blows east, so west is dead upwind.
    const times = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0)));
      return voyage(game, polar((i / 8) * Math.PI * 2, 3000)).seconds ?? Number.POSITIVE_INFINITY;
    });
    const downwind = times[0] as number;
    const upwind = times[4] as number;
    expect(Math.max(...times)).toBeLessThan(240);
    expect(downwind).toBeLessThan(60);
    expect(upwind).toBeGreaterThan(downwind * 2);
  });

  it.each([...Array(12).keys()])("goes around islands instead of into them: voyage %d", (i) => {
    const game = gameAt({ x: 0, y: 0 }, 0, `pilot-${i}`);
    game.quiet = 1e8;
    expect.soft(game.world.hazards.length).toBeGreaterThan(0);
    expect(game.world.relics.length).toBeGreaterThan(0);
    game.ship.hold.provisions = 100;
    const inner = game.world.regions.filter((r) => r.ring === "inner");
    const from = inner[i % inner.length];
    const to = inner[(i + 1) % inner.length];
    if (!from || !to) throw Error("no inner seas");
    const clear = (at: Vec) => {
      const spot = { ...at };
      while (game.world.islands.some((o) => dist(o, spot) < o.reach + 150)) spot.x += 100;
      return spot;
    };
    // Between two clusters there is deep water.
    Object.assign(game.ship, clear(from), { kind: "sloop", hands: HULLS.sloop.maxHands });
    const { seconds, hits } = voyage(game, clear(to), 1200);
    expect(seconds).not.toBeNull();
    // Through two clusters one voyage in twenty touches something, once.
    expect(hits).toBeLessThanOrEqual(1);
  });
});

/** The hub and the continents: what can't be got round by looking a little way ahead. */
const largeLands = ({ world }: Game): Island[] =>
  world.islands.filter(
    (i) =>
      world.regions[i.region]?.ring === "hub" ||
      world.landmarks.some((l) => l.island === i.id && MARKS[l.id].continent),
  );

/**
 * Beating makes good a quarter of top speed, and the weakest wind is little over half the strongest.
 * There is a whole cluster of islands to get round on the way, besides.
 */
const SLOWEST = 8;

interface Crossing {
  arrived: boolean;
  hits: number;
  seconds: number;
  /** What it would take at top speed, half way round and well off. */
  best: number;
  /** How often it turned back the other way round. */
  turns: number;
}

/** Sail from just off one side of an island to just off the other, dead opposite, with nobody else about. */
function cross(game: Game, land: Island, angle: number, i: number): Crossing | null {
  const { world } = game;
  const off = (a: number): Vec => {
    const out = polar(a, coastRadius(land, a) + 150);
    return { x: land.x + out.x, y: land.y + out.y };
  };
  const [from, to] = [off(angle), off(angle + Math.PI)];
  // Not where nobody could sail: too near the rim, or on top of a neighbour.
  if ([from, to].some((p) => Math.hypot(p.x, p.y) > DISC.radius - 3360)) return null;
  const isTaken = (p: Vec) => world.islands.some((k) => k !== land && dist(k, p) < k.reach + 60);
  if (isTaken(from) || isTaken(to)) return null;

  const kind = HULL_IDS[i % HULL_IDS.length] as (typeof HULL_IDS)[number];
  const ship = { ...structuredClone(game.ship), kind, ...from, heading: angle, speed: 0 };
  Object.assign(ship, { anchored: false, hands: HULLS[kind].maxHands, hull: 100, rig: 100 });
  const how = handlingFor(ship, false);
  const best = (Math.PI * (land.reach + 160)) / HULLS[kind].speed;
  let [hits, turns, way] = [0, 0, 0];
  let t = 0;
  const isLost = () => Math.hypot(ship.x, ship.y) > DISC.radius;
  for (; t < best * SLOWEST * S && dist(ship, to) > 100 && !isLost(); t++) {
    const time = i * 977 + t / S;
    if (t % 5 === 0)
      Object.assign(ship, steerFor({ ship, world, time, how, leads: false, draft: "ocean" }, to));
    if (sail(ship, world, time, how)) hits++;
    const along = Math.sin(ship.heading - Math.atan2(ship.y - land.y, ship.x - land.x));
    if (Math.abs(along) < 0.5 || ship.speed < 20) continue;
    if (way !== 0 && Math.sign(along) !== way) turns++;
    way = Math.sign(along);
  }
  return { arrived: dist(ship, to) <= 100, hits, seconds: t / S, best, turns };
}

describe("the pilot, with a continent in the way", () => {
  const crossings: Crossing[] = [];

  const rounds = [...Array(16).keys()].flatMap((i) => [0, 1, 2].map((k) => [i, k] as const));
  it.each(rounds)("gets round it, whatever the wind and the hull: planet %d, land %d", (i, k) => {
    const game = roundGame(i);
    const land = largeLands(game)[k];
    const crossing = land && cross(game, land, i + k * 2, i + k);
    if (!crossing) return; // Not every planet has the room. They are counted below.
    crossings.push(crossing);
    expect(crossing.arrived).toBe(true);
  });

  const bays = [...Array(10).keys()].flatMap((i) =>
    [1, 2].flatMap((k) => [0, 0.5].map((end) => [i, k, end] as const)),
  );
  it.each(bays)(
    "gets out of the deepest bay, and into it: planet %d, land %d, from %d",
    (i, k, end) => {
      const game = roundGame(i);
      const land = largeLands(game)[k] as Island;
      const bay = land.coast.indexOf(Math.min(...land.coast)) / land.coast.length;
      const crossing = cross(game, land, (bay + end) * Math.PI * 2, i + k * 3);
      if (!crossing) return;
      crossings.push(crossing);
      expect(crossing.arrived).toBe(true);
    },
  );

  it("does so in good time, hardly ever touching land or turning back", () => {
    const middling = (of: (c: Crossing) => number) =>
      crossings.map(of).sort((a, b) => a - b)[crossings.length >> 1] as number;
    expect(crossings.length).toBeGreaterThanOrEqual(40);
    expect(middling((c) => c.seconds / c.best)).toBeLessThan(3);
    expect(middling((c) => c.turns)).toBe(0);
    expect(crossings.filter((c) => c.turns > 2).length).toBeLessThanOrEqual(crossings.length / 5);
    expect(crossings.filter((c) => c.hits > 0).length).toBeLessThanOrEqual(crossings.length / 20);
  });
});

/** On the upwind side of it, bound for the other, so either way round is as good. */
const between = (heading: number) => {
  const game = calmWind(roundGame(1));
  const land = largeLands(game)[0] as Island;
  const { world } = game;
  world.islands = [land];
  const off = land.reach + 300;
  const at = { x: land.x - off, y: land.y };
  // Undo the swing at this spot, so the wind here blows straight at the land.
  world.wind.heading = -windAt(world.wind, at, 0).to;
  const ship = { ...game.ship, ...at, heading };
  return { ship, world, how: handlingFor(ship, false), to: { x: land.x + off, y: land.y } };
};

describe("the pilot, setting off round a continent", () => {
  it("clears the side once the way opens", () => {
    const { to, ...rest } = between(0);
    const sailor = { ...rest, time: 0, leads: false, draft: "ocean" as const };
    courseTo(sailor, to);
    expect(sailor.ship.rounding).toBeDefined();
    courseTo(sailor, { x: sailor.ship.x - 500, y: sailor.ship.y });
    expect(sailor.ship.rounding).toBeUndefined();
  });

  it("reconsiders a side for a new destination but holds it in a close chase", () => {
    const { to, ...rest } = between(0);
    const sailor = { ...rest, time: 0, leads: false, draft: "ocean" as const };
    const island = sailor.world.islands[0] as Island;
    const chase = (angle: number) => {
      const offset = polar(angle, dist(to, island));
      courseTo(sailor, { x: island.x + offset.x, y: island.y + offset.y });
      return sailor.ship.rounding?.side;
    };
    const side = chase(0.85);
    expect(side).toBe(-1);
    for (const angle of [0.08, -0.08, 0.04, -0.04]) expect(chase(angle)).toBe(side);
    expect(chase(-0.85)).toBe(1);
  });

  it("keeps to the side it is already going, rather than change its mind with the wind", () => {
    for (const nudge of [-0.05, 0, 0.05])
      for (const side of [1, -1]) {
        const { to, ...sailor } = between(side * 1.2);
        sailor.world.wind.heading += nudge;
        expect(
          Math.sign(Math.sin(courseTo({ ...sailor, time: 0, leads: false, draft: "ocean" }, to))),
        ).toBe(side);
      }
  });
});

describe("the pilot, close in to a large coast", () => {
  it.each([7, 10, 13, 16])(
    "gets going when stopped with its bow in the wind: berth %d",
    (berth) => {
      const slack = (NO_SAIL * Math.PI) / 180 - 0.02;
      const game = calmWind(roundGame(1));
      const { world } = game;
      const land = largeLands(game)[0] as Island;
      world.islands = [land];
      const round = (berth / 24) * Math.PI * 2;
      const off = polar(round, coastRadius(land, round) + 120);
      for (const tack of [1, -1])
        for (let k = 0; k < 8; k++) {
          const ship = { ...game.ship, x: land.x + off.x, y: land.y + off.y };
          ship.heading = windAt(world.wind, ship, 0).to + Math.PI + tack * slack;
          const how = handlingFor(ship, false);
          const way = polar((k / 8) * Math.PI * 2, 3000);
          const to = { x: ship.x + way.x, y: ship.y + way.y };
          for (let t = 0; t < 15 * S; t++) {
            const sailor = { ship, world, time: t / S, how, leads: false, draft: "ocean" as const };
            if (t % 5 === 0) Object.assign(ship, steerFor(sailor, to));
            sail(ship, world, sailor.time, how);
          }
          expect(ship.speed, `tack ${tack}, course ${k}`).toBeGreaterThan(5);
        }
    },
  );
});

describe("the pilot, bound for somewhere ashore", () => {
  it.each([0, 1, 2, 3])(
    "doesn't wait off the coast for a way round to it: from side %d",
    (side) => {
      const { world, how, ...rest } = between(0);
      const land = world.islands[0] as Island;
      const off = polar((side / 4) * Math.PI * 2, land.reach + 160);
      const ship = { ...rest.ship, x: land.x + off.x, y: land.y + off.y };
      let farthest = 0;
      for (let t = 0; t < 120 * S; t++) {
        const sailor = { ship, world, time: t / S, how, leads: false, draft: "ocean" as const };
        if (t % 5 === 0) Object.assign(ship, steerFor(sailor, land));
        sail(ship, world, sailor.time, how);
        farthest = Math.max(farthest, dist(ship, { x: land.x + off.x, y: land.y + off.y }));
      }
      expect(farthest).toBeGreaterThan(300);
    },
  );
});

describe("the pilot, with a continent about but not in the way", () => {
  it("steers as if it weren't there", () => {
    const game = roundGame(1);
    const land = largeLands(game).at(-1) as Island;
    const { world } = game;
    const without = { ...world, islands: world.islands.filter((i) => i !== land) };
    const how = handlingFor(game.ship, false);
    for (let k = 0; k < 24; k++) {
      const out = (k / 24) * Math.PI * 2;
      const off = polar(out, land.reach + 1000);
      const ship = { ...game.ship, x: land.x + off.x, y: land.y + off.y, heading: k };
      // Along the coast, or away from it.
      const on = polar(out + (k % 2 ? 1.4 : 0), 3000);
      const to = { x: ship.x + on.x, y: ship.y + on.y };
      const course = (w: typeof world) =>
        courseTo({ ship, world: w, time: k * 500, how, leads: false, draft: "ocean" }, to);
      expect(course(world)).toBe(course(without));
    }
  });
});

describe("the point of no return", () => {
  const at = (share: number, wind: number) => {
    const game = openSea(gameAt({ x: DISC.radius - 16800 * (1 - share), y: 0 }));
    // Undo the swing at this spot, so the wind here blows exactly this way.
    const here = calmWind(game).world.wind;
    here.heading = wind - windAt(here, game.ship, 0).to;
    return game;
  };

  it("drops a short approach that would end in a pull stronger than the engine", () => {
    const { ship, world } = openSea(gameAt({ x: DISC.radius - 2300, y: 0 }, 0));
    const speed = 20;
    const how = { ...handlingFor(ship, false), speed: 0, thrust: speed / HULLS[ship.kind].speed };
    const to = { x: DISC.radius - 2050, y: 0 };
    const current = currentAt(world, ship);
    const pullAfter = (heading: number) => {
      const x = ship.x + PILOT.turnAway * (current.x + speed * Math.cos(heading));
      const y = ship.y + PILOT.turnAway * (current.y + speed * Math.sin(heading));
      const pull = currentAt(world, { x, y });
      return (x * pull.x + y * pull.y) / Math.hypot(x, y);
    };
    expect(current.x).toBeLessThan(speed);
    expect(pullAfter(0)).toBeGreaterThan(speed);
    const heading = courseTo({ world, ship, how, time: 0, leads: false, draft: "ocean" }, to);
    expect(pullAfter(heading)).toBeLessThan(speed);
  });

  it.each(HULL_IDS)("turns a %s away in time even if the destination is over the edge", (kind) => {
    const { ship, world } = openSea(gameAt({ x: DISC.radius - 3600, y: 0 }, 0));
    Object.assign(ship, { kind, hands: HULLS[kind].maxHands, speed: HULLS[kind].speed });
    const how = handlingFor(ship, false);
    for (let tick = 0; tick < S * 60; tick++) {
      const time = tick / S;
      if (tick % 5 === 0)
        Object.assign(
          ship,
          steerFor(
            { ship, world, how, time, leads: false, draft: draftOf(ship) },
            { x: DISC.radius, y: 0 },
          ),
        );
      sail(ship, world, time, how);
      expect(Math.hypot(ship.x, ship.y)).toBeLessThan(DISC.radius - 1600);
    }
  });

  it("sails a stranded sloop back out on the rim side", () => {
    const { ship, world } = roundGame(3);
    const limit = watersOf(world).outer.reach;
    Object.assign(ship, {
      x: limit - 100,
      y: 0,
      heading: Math.PI,
      kind: "sloop",
      hands: HULLS.sloop.minHands,
    });
    const how = handlingFor(ship, false);
    expect(depthAt(world, ship)).toBe("ocean");
    for (let tick = 0; tick < S * 60 && depthAt(world, ship) === "ocean"; tick++) {
      const time = tick / S;
      if (tick % 5 === 0)
        Object.assign(
          ship,
          steerFor(
            { ship, world, how, time, leads: false, draft: draftOf(ship) },
            { x: 0, y: -45000 },
          ),
        );
      sail(ship, world, time, how);
    }
    expect(Math.hypot(ship.x, ship.y)).toBeGreaterThan(limit);
    expect(depthAt(world, ship)).toBe("deep");
  });

  it("depends on the wind as well as the place", () => {
    const [homeward, outward] = [Math.PI, 0];
    expect(canReturn(at(0.3, outward))).toBe(true);
    expect(canReturn(at(0.9, homeward))).toBe(true);
    expect(canReturn(at(0.9, outward))).toBe(false);
    expect(canReturn(at(0.99, homeward))).toBe(false);
  });

  it("tells the truth: from where it says no, the best sailing still loses ground", () => {
    const doomed = at(0.88, 0);
    const safe = at(0.7, 0);
    const start = [doomed, safe].map((g) => Math.hypot(g.ship.x, g.ship.y));
    for (const g of [doomed, safe])
      for (let t = 0; t < S * 60 && g.losses === 0; t += 5)
        run(g, 5, sailToward(g, { x: 0, y: 0 }));
    expect(
      doomed.losses === 1 || Math.hypot(doomed.ship.x, doomed.ship.y) > (start[0] as number),
    ).toBe(true);
    expect(Math.hypot(safe.ship.x, safe.ship.y)).toBeLessThan(start[1] as number);
  });
});
