import { describe, expect, it, vi } from "vitest";
import { HULLS } from "../../src/content/hulls";
import {
  CREW,
  DAY_SECONDS,
  FULL_HOLD,
  HULL,
  SIGHT,
  START,
  TICKS_PER_SECOND,
} from "../../src/content/tuning";
import { collisionDamage, type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { islandById } from "../../src/sim/world";
import { anchorAt, calmWind, gameAt, noPowers, ofType, openSea, run } from "../helpers/game";

// Other boats have tests of their own. Here they would only be slow company.
vi.mock("../../src/content/boats", async (original) => {
  const real = await original<typeof import("../../src/content/boats")>();
  const boats = { hub: 0, easy: 0, middling: 0, hard: 0 };
  return { ...real, TRAFFIC: { ...real.TRAFFIC, boats } };
});

const S = TICKS_PER_SECOND;
const DAY = DAY_SECONDS * S;

/** Run head on into the west side of an island at this speed. */
function ram(speed: number, change: (g: Game) => void = () => {}) {
  const game = calmWind(gameAt({ x: 0, y: 0 }));
  // Approach against the gentle westward current in the western inner sea.
  const island = game.world.islands.find(
    (i) => game.world.regions[i.region]?.ring === "inner" && i.x < -10000,
  );
  if (!island) throw new Error("no island");
  game.world.islands = [island, islandById(game.world, game.home)];
  noPowers(game);
  game.world.ports = [];
  const west = island.coast[island.coast.length / 2] as number;
  Object.assign(game.ship, {
    x: island.x - west - HULLS.skiff.radius - 4,
    y: island.y,
    heading: 0,
    speed,
  });
  change(game);
  const events = ofType(run(game, S), "aground");
  return { game, damage: HULL.max - game.ship.hull, events };
}

describe("hitting land", () => {
  it("grows with speed up to half ahead and limits a full-ahead approach to the same damage", () => {
    expect(ram(12).damage).toBe(0);
    const slow = ram(40).damage;
    // Strike on the first tick so wind cannot slow one approach for longer than the other.
    const approach = (speed: number, sail: 1 | 2) =>
      ram(speed, (g) => {
        g.ship.x += 2;
        g.ship.sail = sail;
      }).damage;
    const half = approach(70, 1);
    const full = approach(HULLS.skiff.speed, 2);
    expect(slow).toBeGreaterThan(0);
    expect(slow).toBeLessThan(15);
    expect(half).toBeGreaterThan(slow);
    expect(half).toBeCloseTo(20, 0);
    expect(full).toBeCloseTo(half);
  });

  it("still scales damage for a harder impact and caps any single blow", () => {
    const game = gameAt({ x: 0, y: 0 });
    const half = collisionDamage(game, 70);
    const full = collisionDamage(game, HULLS.skiff.speed);
    expect(full).toBeGreaterThan(half * 1.5);
    expect(full).toBeGreaterThan(45);
    expect(full).toBeLessThan(65);
    expect(full).toBe(HULL.worst);
    game.trades = [{ id: "log", until: 1e9, to: null }];
    expect(collisionDamage(game, 400)).toBe(HULL.mostAtOnce);
    expect(HULL.mostAtOnce).toBeLessThan(game.ship.hull);
  });

  it("is counted once, and says how bad it was", () => {
    const { events, damage } = ram(100);
    expect(events).toHaveLength(1);
    expect(events[0]?.damage).toBeCloseTo(damage);
  });

  it("scraping along a coast does less than running straight in", () => {
    const glancing = ram(100, (g) => {
      g.ship.heading = 1.2;
    });
    expect(glancing.damage).toBeLessThan(ram(100).damage / 2);
  });

  it("hurts half as much again when it was already written down", () => {
    const log = ram(80, (g) => {
      g.trades = [{ id: "log", until: 1e9, to: null }];
    });
    expect(log.damage / ram(80).damage).toBeCloseTo(1.5);
  });

  it("never sinks a sound ship in one go, however fast and unlucky", () => {
    const { game, events } = ram(400, (g) => {
      g.trades = [{ id: "log", until: 1e9, to: null }];
    });
    expect(events[0]?.damage).toBeCloseTo(ram(70).damage * 1.5);
    expect(events[0]?.damage).toBeLessThan(HULL.mostAtOnce);
    expect(game.losses).toBe(0);
    expect(game.ship.hull).toBeGreaterThan(0);
  });

  it("takes the way off the ship", () => {
    const { game } = ram(120);
    expect(game.ship.speed).toBeLessThan(HULLS.skiff.speed * 0.3);
  });

  it("sinks a ship already in a bad way", () => {
    const { game, events } = ram(126, (g) => {
      g.ship.hull = 15;
      g.ship.hold.ore = 5;
      g.ship.gear = ["sails"];
      g.stores.ore = 7;
      g.trades = [{ id: "gull", until: 1e9, to: null }];
    });
    expect(events).toHaveLength(1);
    expect(game.losses).toBe(1);
    expect(game.ship).toMatchObject({ hull: HULL.max, hands: START.hands, gear: [] });
    expect(game.ship.hold).toMatchObject({ ore: 0, provisions: START.washedUp });
    expect(game.stores.ore).toBe(7);
    expect(game.trades).toEqual([]);
    expect(game.ship.anchored).toBe(true);
  });
});

describe("a holed hull", () => {
  const afloat = (hull: number) => {
    const game = openSea(gameAt({ x: 0, y: 3000 }));
    game.ship.hull = hull;
    return game;
  };

  it("leaks until the ship sinks, but only once badly holed", () => {
    const sound = afloat(HULL.holed + 1);
    run(sound, S * 60);
    expect(sound.ship.hull).toBe(HULL.holed + 1);
    const holed = afloat(20);
    run(holed, S * 60);
    expect(holed.ship.hull).toBeCloseTo(20 - HULL.leak, 0);
    expect(run(holed, S * 90)).toContainEqual({ type: "sunk" });
    expect(holed.losses).toBe(1);
  });

  it("takes the crew's work down with it", () => {
    const game = newGame("down");
    const site = game.world.sites.find(
      (s) =>
        s.kind === "timber" &&
        s.island !== game.home &&
        !game.world.ports.some((p) => p.island === s.island),
    );
    if (!site) throw new Error("no timber outside a port");
    anchorAt(game, site);
    run(game, 1, [{ type: "work", on: true }]);
    expect(game.work).not.toBeNull();
    game.ship.hull = 0.001;
    expect(run(game, 1)).toContainEqual({ type: "sunk" });
    expect(game.work).toBeNull();
  });

  it("doesn't leak in port", () => {
    const game = newGame("dock");
    game.ship.hull = 20;
    run(game, S * 60);
    expect(game.ship.hull).toBe(20);
  });

  it("can be patched at sea with timber, once stopped, but not made good as new", () => {
    const game = afloat(20);
    const patch = () => run(game, 1, [{ type: "patch" }]);
    expect(patch()).toContainEqual({ type: "refused", why: "short" });
    game.ship.hold.timber = 9;
    game.ship.speed = 60;
    // Furling in the same breath doesn't stop the boat.
    const tricks = run(game, 1, [
      { type: "sail", set: 0 },
      { type: "patch" },
      { type: "sail", set: 2 },
    ]);
    expect(tricks).toContainEqual({ type: "refused", why: "not-stopped" });
    Object.assign(game.ship, { sail: 0, speed: 0, hull: 20 });
    patch();
    expect(game.ship.hull).toBeCloseTo(20 + HULL.patch.mends, 0);
    expect(game.ship.hold.timber).toBe(9 - HULL.patch.timber);
    patch();
    expect(game.ship.hull).toBe(HULL.patch.upTo);
    expect(patch()).toContainEqual({ type: "refused", why: "sound-enough" });
    expect(game.ship.hold.timber).toBe(9 - HULL.patch.timber * 2);
  });

  it("is slower", () => {
    const speed = (hull: number) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
      game.ship.hull = hull;
      run(game, S * 12, [{ type: "sail", set: 2 }]);
      return game.ship.speed;
    };
    expect(speed(34) / speed(100)).toBeCloseTo(HULL.drag, 1);
  });
});

describe("cargo and provisions", () => {
  const speed = (change: (g: Game) => void) => {
    const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
    change(game);
    run(game, S * 12, [{ type: "sail", set: 2 }]);
    return game.ship.speed;
  };

  it("a full hold is about a quarter slower than an empty one", () => {
    const empty = speed((g) => {
      g.ship.hold.provisions = 0.0001;
    });
    const full = speed((g) => Object.assign(g.ship.hold, { provisions: 1, ore: 13 }));
    expect(full / empty).toBeCloseTo(0.75, 1);
  });

  it("a full hold is slower to turn, and so is a hungry crew", () => {
    const turn = (change: (g: Game) => void) => {
      const game = calmWind(openSea(gameAt({ x: 0, y: 0 }, 0.4)));
      Object.assign(game.ship, { speed: HULLS.skiff.speed, sail: 2 });
      change(game);
      run(game, S, [{ type: "rudder", to: 1 }]);
      return game.ship.turn;
    };
    const plain = turn((g) => Object.assign(g.ship.hold, { provisions: 1 }));
    const full = turn((g) => Object.assign(g.ship.hold, { provisions: 1, ore: 13 }));
    expect(full / plain).toBeCloseTo(1 - FULL_HOLD, 1);
    const starved = turn((g) => {
      g.ship.hold.provisions = 0;
      Object.assign(g.ship, { hungry: true, meal: 1 });
    });
    expect(starved / plain).toBeCloseTo(CREW.hungry, 1);
  });

  it("the crew eats at sea, by the number of them, and not in port", () => {
    const eaten = (hands: number, port = false) => {
      const game = port ? newGame("eat") : openSea(gameAt({ x: 0, y: 3000 }));
      game.world.slack = 0; // Stay in open water for all three days.
      game.ship.hold.provisions = 30;
      game.ship.hands = hands;
      run(game, DAY * 3);
      return 30 - game.ship.hold.provisions;
    };
    expect(Math.abs(eaten(3) - 3 * 3 * CREW.eats)).toBeLessThanOrEqual(1);
    expect(eaten(5)).toBeGreaterThan(eaten(3));
    expect(eaten(3, true)).toBe(0);
  });

  it("running out makes everyone slow, never dead, and food puts it right", () => {
    const game = openSea(gameAt({ x: 0, y: 3000 }));
    game.ship.hold.provisions = 1;
    const events = run(game, DAY * 3);
    expect(ofType(events, "hungry")).toHaveLength(1);
    expect(game.ship).toMatchObject({ hungry: true, hands: START.hands });
    game.ship.hold.provisions = 5;
    run(game, S);
    expect(game.ship.hungry).toBe(false);

    const fed = speed(() => {});
    const starved = speed((g) => {
      g.ship.hold.provisions = 0;
      Object.assign(g.ship, { hungry: true, meal: 1 });
    });
    expect(starved / fed).toBeLessThan(0.8);
  });
});

describe("discovery", () => {
  it("starts with home and its neighbours, and nothing far off", () => {
    const game = newGame("fog");
    const { islands, sites } = game.world;
    expect(islandById(game.world, game.home).seen).toBe(true);
    expect(islands.filter((i) => i.seen).length).toBeLessThan(15);
    // Home's own five, and a few on the nearest of its neighbours.
    expect(sites.filter((s) => s.known).length).toBeLessThan(10);
    for (const i of islands)
      expect(i.seen).toBe(dist(i, game.ship) - i.reach < SIGHT.island || i.id === game.home);
  });

  it("sights an island in passing, and its site only from close by, for good", () => {
    const game = newGame("sighting");
    const site = game.world.sites.find((s) => {
      const island = s.island === null ? null : islandById(game.world, s.island);
      return island && !island.seen;
    });
    if (!site || site.island === null) throw new Error("no unseen island with a site");
    const island = islandById(game.world, site.island);
    const away = SIGHT.island + island.reach - 50;
    const out = Math.atan2(site.y - island.y, site.x - island.x);
    Object.assign(game.ship, {
      x: island.x + Math.cos(out) * away,
      y: island.y + Math.sin(out) * away,
      anchored: true,
    });
    run(game, S);
    expect([island.seen, site.known]).toEqual([true, false]);
    anchorAt(game, site);
    run(game, S);
    expect(site.known).toBe(true);
    Object.assign(game.ship, { x: 0, y: 0 });
    run(game, S);
    expect([island.seen, site.known]).toEqual([true, true]);
  });
});
