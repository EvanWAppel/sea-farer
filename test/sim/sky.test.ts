import { describe, expect, it } from "vitest";
import { DAYLIGHT } from "../../src/content/tuning";
import { SUN, SYSTEM } from "../../src/content/weather";
import { type Game, newGame } from "../../src/sim/game";
import { aheadOf, lightAt, reachAt, type Weather, weatherAt } from "../../src/sim/sky";
import { ticksIn } from "../../src/sim/state";
import { calmWind } from "../helpers/game";

const NOON = ticksIn(20 + DAYLIGHT / 2);
const under = (...systems: Partial<Weather>[]): Game => {
  const game = newGame("sky");
  game.tick = NOON;
  game.sky.systems = systems.map((s, i) => ({
    ...{ id: i + 1, kind: "storm", strength: 2, x: 0, y: 0, reach: 1000 },
    ...{ since: NOON - ticksIn(1), until: NOON + ticksIn(1) },
    ...s,
  }));
  return game;
};

describe("what is overhead", () => {
  it("is nothing outside it, and all of it well inside", () => {
    const game = under({});
    expect(weatherAt(game, { x: 1001, y: 0 })).toEqual({ cloud: 0, strength: 0, force: 0 });
    expect(weatherAt(game, { x: 0, y: 500 })).toEqual({ cloud: 1, strength: 2, force: 1 });
  });

  it("comes on by degrees at the edge", () => {
    const at = 1000 * (1 - SYSTEM.edge / 2);
    expect(weatherAt(under({}), { x: at, y: 0 }).force).toBeCloseTo(0.5);
  });

  it("is only cloud under a cloud", () => {
    const over = weatherAt(under({ kind: "cloud", strength: 1 }), { x: 0, y: 0 });
    expect(over).toEqual({ cloud: 1, strength: 0, force: 0 });
  });

  it("is the worse of two storms", () => {
    const over = weatherAt(under({ strength: 1 }, { strength: 3 }, { strength: 2 }), {
      x: 0,
      y: 0,
    });
    expect(over.strength).toBe(3);
  });

  it("gathers, and comes apart", () => {
    const [system] = under({ since: 1000, until: 1000 + ticksIn(2) }).sky.systems as [Weather];
    const half = ticksIn(SYSTEM.gathers / 2);
    expect(reachAt(system, 1000)).toBe(0);
    expect(reachAt(system, 1000 + half)).toBeCloseTo(500);
    expect(reachAt(system, 1000 + ticksIn(1))).toBe(1000);
    expect(reachAt(system, system.until - half)).toBeCloseTo(500);
    expect(reachAt(system, system.until)).toBe(0);
  });
});

describe("sunlight", () => {
  it("is brightest at noon, and nothing at night", () => {
    const game = under();
    const at = (days: number) => lightAt({ ...game, tick: ticksIn(3 + days) }, { x: 0, y: 0 });
    expect(at(DAYLIGHT / 2)).toBeCloseTo(1);
    expect(at(0)).toBe(0);
    expect(at(DAYLIGHT / 6)).toBeGreaterThan(at(DAYLIGHT / 12));
    expect(at(DAYLIGHT)).toBe(0);
    expect(at(0.8)).toBe(0);
  });

  it("is less under cloud, and least under a storm", () => {
    const here = { x: 0, y: 0 };
    expect(lightAt(under({ kind: "cloud", strength: 1 }), here)).toBeCloseTo(1 - SUN.dims.cloud);
    expect(lightAt(under({}), here)).toBeCloseTo(1 - SUN.dims.storm);
  });
});

it("goes where the wind is going, at a share of it", () => {
  const game = calmWind(under({}));
  game.world.wind.phases = [0, 0, 0, 0];
  game.tick = 0;
  const { to, pace } = aheadOf(game, { x: 0, y: 0 });
  expect(to).toBeCloseTo(0);
  expect(pace).toBeGreaterThan(SYSTEM.pace * 0.6);
  expect(pace).toBeLessThanOrEqual(SYSTEM.pace);
});
