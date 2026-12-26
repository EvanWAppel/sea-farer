import { describe, expect, it } from "vitest";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { type Command, dayOf, newGame, step } from "../../src/sim/game";
import { dist, wrap } from "../../src/sim/geometry";
import { parseSave, SAVE_VERSION, writeSave } from "../../src/sim/save";
import { coastRadius } from "../../src/sim/world";
import { gameAt, openSea, run } from "../helpers/game";

/** A fixed, busy set of orders. */
const orders = (tick: number): Command[] => {
  if (tick === 0) return [{ type: "sail", set: 2 }];
  if (tick % 200 === 50) return [{ type: "rudder", to: 1 }];
  if (tick % 200 === 90) return [{ type: "rudder", to: 0 }];
  if (tick % 700 === 600) return [{ type: "rudder", to: -1 }];
  return [];
};

describe("a new game", () => {
  it("starts at anchor beside home, afloat", () => {
    for (let i = 0; i < 30; i++) {
      const g = newGame(`start-${i}`);
      const home = g.world.islands.find((x) => x.id === g.home);
      if (!home) throw new Error("no home");
      expect(g.ship.anchored).toBe(true);
      const bearing = Math.atan2(g.ship.y - home.y, g.ship.x - home.x);
      expect(dist(g.ship, home)).toBeGreaterThan(coastRadius(home, bearing));
      expect(dist(g.ship, home)).toBeLessThan(home.reach + 200);
      expect(g.region).toBe(home.region);
      expect(run(g, 60)).toEqual([]);
    }
  });

  it("points out to sea, so making sail is all it takes to leave", () => {
    for (let i = 0; i < 40; i++) {
      const events = run(newGame(`leave-${i}`), TICKS_PER_SECOND * 20, [{ type: "sail", set: 1 }]);
      expect(events.filter((e) => e.type === "aground")).toEqual([]);
    }
  });

  it("can be saved and reopened whatever the planet is called", () => {
    for (const seed of ["", "🌊🌊", "x".repeat(5000)]) {
      const g = newGame(seed);
      expect(parseSave(writeSave(g))).toEqual(g);
    }
  });

  it("counts days from one", () => {
    const g = newGame("days");
    expect(dayOf(g)).toBe(1);
    g.tick = TICKS_PER_SECOND * 240;
    expect(dayOf(g)).toBe(2);
  });
});

describe("the rim", () => {
  it("can be reached from home, and takes the ship", () => {
    const g = newGame("over-the-edge");
    step(g, [{ type: "sail", set: 2 }]);
    let lost = false;
    let steps = 0;
    while (!lost && steps++ < TICKS_PER_SECOND * 900) {
      const outward = Math.atan2(g.ship.y, g.ship.x);
      const off = wrap(outward - g.ship.heading);
      const to = off > 0.1 ? 1 : off < -0.1 ? -1 : 0;
      lost = step(g, [{ type: "rudder", to }]).some((e) => e.type === "lost-over-rim");
    }
    expect(lost).toBe(true);
    expect(g.losses).toBe(1);
    const home = g.world.islands.find((i) => i.id === g.home);
    if (!home) throw new Error("no home");
    expect(dist(g.ship, home)).toBeLessThan(home.reach + 200);
    expect(g.ship).toMatchObject({ anchored: true, sail: 0, speed: 0 });
  });

  it("has a line past which a sailboat cannot get back", () => {
    const getsBack = (fraction: number) => {
      const g = openSea(gameAt({ x: DISC.radius * fraction, y: 0 }, Math.PI));
      const events = run(g, TICKS_PER_SECOND * 90, [{ type: "sail", set: 2 }]);
      return !events.some((e) => e.type === "lost-over-rim");
    };
    expect(getsBack(0.8)).toBe(true);
    expect(getsBack(0.99)).toBe(false);
  });
});

describe("regions", () => {
  it("announces crossing a border once", () => {
    const g = openSea(gameAt({ x: 0, y: 0 }));
    run(g, 1);
    const inner = g.world.regions[1];
    if (!inner) throw new Error("no region");
    Object.assign(g.ship, { x: inner.x, y: inner.y });
    expect(run(g, 30)).toEqual([{ type: "entered-region", region: 1 }]);
  });
});

describe("replay and saves", () => {
  it("the same seed and orders give exactly the same game", () => {
    const a = newGame("replay");
    const b = newGame("replay");
    for (let i = 0; i < 3000; i++) expect(step(a, orders(i))).toEqual(step(b, orders(i)));
    expect(a).toEqual(b);
  });

  it("a game saved, closed and resumed carries on exactly as it would have", () => {
    const a = newGame("resume");
    for (let i = 0; i < 1000; i++) step(a, orders(i));
    const b = parseSave(writeSave(a));
    expect(b).toEqual(a);
    for (let i = 1000; i < 2500; i++) {
      step(a, orders(i));
      step(b, orders(i));
    }
    expect(b).toEqual(a);
  });

  it("rejects files that aren't saves, with a reason", () => {
    const good = JSON.parse(writeSave(newGame("bad")));
    const broken = (change: (s: typeof good) => void) => {
      const copy = structuredClone(good);
      change(copy);
      return () => parseSave(JSON.stringify(copy));
    };
    expect(() => parseSave("not json")).toThrow(/isn't a Sea Farer save/);
    expect(() => parseSave("null")).toThrow(/isn't a Sea Farer save/);
    expect(() => parseSave('{"a":1}')).toThrow(/isn't a Sea Farer save/);
    expect(broken((s) => (s.version = SAVE_VERSION + 1))).toThrow(/newer version/);
    expect(broken((s) => (s.game.ship.x = null))).toThrow(/damaged/);
    expect(broken((s) => (s.game.ship.sail = 7))).toThrow(/damaged/);
    expect(broken((s) => (s.game.world.islands[0].coast = []))).toThrow(/damaged/);
    expect(broken((s) => (s.game.home = 9999))).toThrow(/damaged/);
    expect(broken((s) => delete s.game.world.wind)).toThrow(/damaged/);
  });

  it("rejects numbers that are possible but absurd, which would hang or break the game", () => {
    const good = JSON.parse(writeSave(newGame("absurd")));
    const cases: ((s: typeof good) => void)[] = [
      (s) => Object.assign(s.game.ship, { x: 2.5e18, anchored: false }),
      (s) => (s.game.ship.speed = 1e300),
      (s) => (s.game.ship.turn = -1e300),
      (s) => (s.game.ship.heading = 1e300),
      (s) => (s.game.tick = 2 ** 53),
      (s) => (s.game.world.regions[3].x = 1.7e308),
      (s) => (s.game.world.islands.find((i: { id: number }) => i.id === s.game.home).x = 20_000),
      (s) => (s.game.world.wind.phases[0] = 1e300),
    ];
    for (const change of cases) {
      const copy = structuredClone(good);
      change(copy);
      expect(() => parseSave(JSON.stringify(copy)), String(change)).toThrow(/damaged/);
    }
  });
});
