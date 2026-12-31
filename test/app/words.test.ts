import { describe, expect, it } from "vitest";
import { bearing, endingOf, foodDays } from "../../src/app/words";
import { DAY_SECONDS, TICKS_PER_SECOND } from "../../src/content/tuning";
import { newGame, step } from "../../src/sim/game";
import { islandById } from "../../src/sim/world";
import { gameAt, openSea } from "../helpers/game";

describe("what the panels say", () => {
  it.each([
    ["an ordinary crew", 3, []],
    ["a big crew", 5, []],
    ["a passenger aboard", 3, [{ id: "passenger", until: null, to: null }]],
  ] as const)("promises food for as long as it lasts, with %s", (_, hands, trades) => {
    const game = openSea(gameAt({ x: 0, y: 3000 }));
    Object.assign(game.ship, { hands });
    game.ship.hold.provisions = 6;
    game.trades = [...trades];
    const promised = foodDays(game);
    game.nextEvent = 1e9;
    // An encounter pauses the clock until someone answers it.
    game.quiet = game.nextEvent;
    while (!game.ship.hungry) {
      const before = game.tick;
      step(game, []);
      if (game.tick === before) throw Error("clock stopped before the next meal");
    }
    const lasted = game.tick / TICKS_PER_SECOND / DAY_SECONDS;
    // The crew goes hungry when the next meal is due and isn't there: up to one meal later.
    expect(lasted).toBeGreaterThanOrEqual(promised - 0.02);
    expect(lasted).toBeLessThanOrEqual(promised * (7 / 6) + 0.02);
  });

  it("names the island a passenger really wants", () => {
    const game = newGame("where");
    const [there, elsewhere] = game.world.islands.slice(5, 7);
    if (!there || !elsewhere) throw new Error("not enough islands");
    const says = endingOf(game, { id: "passenger", until: null, to: there.id });
    expect(says).toContain(islandById(game.world, there.id).name);
    expect(says).not.toContain(elsewhere.name);
  });

  it("gives bearings as a compass does: up the chart is 0, east is 90", () => {
    expect(bearing(-Math.PI / 2)).toBe(0);
    expect(bearing(0)).toBe(90);
    expect(bearing(Math.PI / 2)).toBe(180);
    expect(bearing(Math.PI)).toBe(270);
    expect(bearing(-Math.PI)).toBe(270);
  });
});
