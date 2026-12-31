import { describe, expect, it } from "vitest";
import { DAYLIGHT, DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { BREWS, SKY, SUN, SYSTEM, type WeatherKind } from "../../src/content/weather";
import { findFault } from "../../src/sim/faults";
import { type Game, newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { bandOrHub } from "../../src/sim/regions";
import { next } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import {
  aheadOf,
  lightAt,
  nowAt,
  passSky,
  reachAt,
  type Weather,
  weatherAt,
} from "../../src/sim/sky";
import { ticksIn } from "../../src/sim/state";
import { islandById, regionAt } from "../../src/sim/world";
import { calmWind, clearTheSky } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const NOON = ticksIn(20 + DAYLIGHT / 2);
/** A planet at noon with only this overhead, in the middle of it unless told otherwise. */
const under = (...systems: Partial<Weather>[]): Game => {
  const game = clearTheSky(newGame("sky"));
  game.tick = NOON;
  for (const some of systems) addWeather(game, { x: 0, y: 0, ...some });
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

describe("how weather comes and goes", () => {
  const kinds = ({ sky }: Game, kind: WeatherKind) => sky.systems.filter((s) => s.kind === kind);
  /** Let only the weather go on. */
  const blow = (game: Game, days: number, each: () => void = () => {}) => {
    for (const end = game.tick + ticksIn(days); game.tick < end; ) {
      game.tick++;
      passSky(game);
      each();
    }
  };

  it("is all there when a game begins, some way through its life", () => {
    const game = newGame("sky");
    expect(kinds(game, "cloud")).toHaveLength(BREWS.most.cloud);
    expect(kinds(game, "storm")).toHaveLength(BREWS.most.storm);
    for (const s of game.sky.systems) {
      expect(reachAt(s, 0)).toBeGreaterThan(0);
      expect(s.until).toBeLessThanOrEqual(ticksIn(BREWS.lasts[s.kind][1]) + 1);
    }
  });

  it("is the same for the same luck, whatever the player does", () => {
    const [a, b, other] = [newGame("sky"), newGame("sky"), newGame("skies")];
    b.ship.x += 4000;
    next(b.rng);
    for (const game of [a, b, other]) blow(game, 3);
    expect(b.sky).toEqual(a.sky);
    expect(other.sky.systems).not.toEqual(a.sky.systems);
  });

  it("goes on as it was from a save", () => {
    const game = newGame("sky");
    blow(game, 0.51);
    const again = parseSave(writeSave(game));
    blow(game, 1);
    blow(again, 1);
    expect(again.sky).toEqual(game.sky);
  });

  it("moves with the wind, and is drawn where it has got to between two moves", () => {
    const game = calmWind(under({ x: 0, y: 3000 }));
    const [storm] = game.sky.systems as [Weather];
    const { to, pace } = aheadOf(game, storm);
    const from = { x: storm.x, y: storm.y };
    const seen: number[] = [];
    blow(game, 1 / 96, () => seen.push(dist(nowAt(game, storm), from)));
    const seconds = ticksIn(1 / 96) / TICKS_PER_SECOND;
    expect(dist(storm, from)).toBeCloseTo(pace * seconds, -1);
    expect(Math.atan2(storm.y - from.y, storm.x - from.x)).toBeCloseTo(to, 1);
    const steps = seen.slice(1).map((far, i) => far - (seen[i] as number));
    for (const step of steps) expect(step).toBeCloseTo(pace / TICKS_PER_SECOND, 1);
  });

  it("ends when it has run its time, or gone over the edge", () => {
    const over = under({ x: DISC.radius + 1100, y: 0 }, { x: 0, y: 0 });
    over.tick += 14;
    blow(over, 1 / ticksIn(1));
    expect(over.sky.systems.map((s) => s.x > 5000)).toEqual([false]);
    blow(over, 2.01);
    expect(over.sky.systems).toEqual([]);
  });

  it("isn't over the edge until all of it is", () => {
    const game = under({ x: DISC.radius + 500, y: 0 }, { x: 0, y: 0 });
    const [storm] = game.sky.systems;
    blow(game, 0.01);
    expect(game.sky.systems).toContain(storm);
  });

  it("is made up again a little at a time, and no more of it than there should be", () => {
    const game = clearTheSky(newGame("sky"));
    game.sky.brews = 0;
    blow(game, 0.1);
    expect(game.sky.systems.length).toBeGreaterThan(0);
    expect(game.sky.systems.length).toBeLessThan((BREWS.most.cloud + BREWS.most.storm) / 3);
    let most = 0;
    blow(game, 6, () => (most = Math.max(most, game.sky.systems.length)));
    expect(kinds(game, "cloud").length).toBeGreaterThanOrEqual(BREWS.most.cloud - 3);
    expect(kinds(game, "storm").length).toBeGreaterThanOrEqual(BREWS.most.storm - 3);
    expect(most).toBeLessThanOrEqual(BREWS.most.cloud + BREWS.most.storm);
    expect(findFault(game)).toBeNull();
  });

  it("keeps all storms off home even after the first two days", () => {
    let later = 0;
    // On this larger disc, seed 22 crosses the home island after the grace period.
    for (const n of [...Array(12).keys(), 22]) {
      const game = newGame(`gentle ${n}`);
      const home = islandById(game.world, game.home);
      const over = () => weatherAt(game, home).strength;
      blow(game, BREWS.gentle.days, () => {
        if (game.tick % 60 === 0) expect(over(), game.seed).toBe(0);
      });
      blow(game, 6, () => {
        if (game.tick % 60 === 0 && over() > 0) later++;
      });
    }
    expect(later).toBe(0);
  });

  it("is worse where it is made farther out", () => {
    const strong = { easy: [0, 0], middling: [0, 0], hard: [0, 0], hub: [0, 0] };
    for (let n = 0; n < 60; n++) {
      const game = newGame(`rings ${n}`);
      for (const s of kinds(game, "storm")) {
        const tally = strong[bandOrHub(regionAt(game.world, s))];
        tally[0] = (tally[0] ?? 0) + 1;
        if (s.strength === SKY.strengths) tally[1] = (tally[1] ?? 0) + 1;
      }
    }
    const share = ([all = 0, worst = 0]: number[]) => worst / all;
    expect(share(strong.easy)).toBe(0);
    expect(share(strong.middling)).toBeGreaterThan(0.02);
    expect(share(strong.hard)).toBeGreaterThan(share(strong.middling) * 1.5);
  });
});

it("starts with enough weather for the whole disc, including open water", () => {
  const { sky } = newGame("overcast");
  // Even before overlap, gathering and going over the edge, cover at least
  // the minimum share that a stationary ship should get in the long run.
  const area = (s: Weather) => ((s.reach * (1 - 0.2 * SYSTEM.edge)) / DISC.radius) ** 2;
  const cover = (systems: Weather[]) => systems.reduce((sum, s) => sum + area(s), 0);
  expect(cover(sky.systems.filter((s) => s.kind === "storm"))).toBeGreaterThan(0.06);
  expect(cover(sky.systems)).toBeGreaterThan(0.08);
});
