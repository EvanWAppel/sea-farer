import { describe, expect, it } from "vitest";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import type { Game } from "../../src/sim/game";
import { dist, polar, type Vec } from "../../src/sim/geometry";
import { canReturn, sailToward } from "../../src/sim/pilot";
import { calmWind, gameAt, ofType, openSea, run } from "../helpers/game";

const S = TICKS_PER_SECOND;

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

  it("goes around islands instead of into them", () => {
    let hits = 0;
    let arrived = 0;
    for (let i = 0; i < 12; i++) {
      const game = gameAt({ x: 0, y: 0 }, 0, `pilot-${i}`);
      const from = game.world.regions[1 + (i % 5)] as Vec;
      const to = game.world.regions[1 + ((i + 2) % 5)] as Vec;
      const clear = (at: Vec) => {
        const spot = { ...at };
        while (game.world.islands.some((o) => dist(o, spot) < o.reach + 150)) spot.x += 100;
        return spot;
      };
      Object.assign(game.ship, clear(from));
      const trip = voyage(game, clear(to), 600);
      if (trip.seconds !== null) arrived++;
      hits += trip.hits;
    }
    expect(arrived).toBe(12);
    expect(hits).toBeLessThanOrEqual(2);
  });
});

describe("the point of no return", () => {
  const at = (share: number, wind: number) => {
    const game = openSea(gameAt({ x: DISC.radius * share, y: 0 }));
    // Undo the swing at this spot, so the wind here blows exactly this way.
    const here = calmWind(game).world.wind;
    here.heading = wind - windAt(here, game.ship, 0).to;
    return game;
  };

  it("depends on the wind as well as the place", () => {
    const [homeward, outward] = [Math.PI, 0];
    expect(canReturn(at(0.3, outward))).toBe(true);
    expect(canReturn(at(0.86, homeward))).toBe(true);
    expect(canReturn(at(0.86, outward))).toBe(false);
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
