import { describe, expect, it } from "vitest";
import { type BeastKind, FOLLOWER, HUSH, RIM_SEA } from "../../src/content/rim";
import { DISC } from "../../src/content/tuning";
import { passBeasts } from "../../src/sim/beasts";
import type { Game } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { ticksIn } from "../../src/sim/state";
import { regionAt } from "../../src/sim/world";
import { addBeast, outThere } from "../helpers/edge";
import { ofType, run } from "../helpers/game";

const DAYS = 0.02;
/** Time for the beasts and nothing else. */
const pass = (game: Game, times: number) => {
  for (let i = 0; i < times; i++) {
    game.tick += ticksIn(DAYS);
    passBeasts(game, DAYS);
  }
};

describe("beasts", () => {
  it("come out of sight, in the middle and rim rings, and never more than so many", () => {
    const seen: BeastKind[] = [];
    for (let s = 0; s < 12; s++) {
      const game = outThere(s % 2 ? "middling" : "hard");
      game.rng = { s: s * 991 };
      game.ship.hold.provisions = 30;
      let id = game.nextBeast;
      for (let i = 0; i < 150; i++) {
        pass(game, 1);
        expect(game.beasts.length).toBeLessThanOrEqual(RIM_SEA.beasts);
        expect(new Set(game.beasts.map((b) => b.kind)).size).toBe(game.beasts.length);
        if (game.nextBeast === id) continue;
        id = game.nextBeast;
        const fresh = game.beasts.at(-1);
        if (!fresh) throw new Error("it went as it came");
        seen.push(fresh.kind);
        expect(dist(fresh, game.ship)).toBeGreaterThanOrEqual(RIM_SEA.appears[0]);
        expect(regionAt(game.world, fresh).ring).not.toBe("inner");
        if (fresh.kind === "hush")
          expect(Math.hypot(fresh.x, fresh.y)).toBeLessThan(DISC.radius - HUSH.between[1]);
      }
    }
    expect(new Set(seen).size).toBe(3);
  });

  it("don't come near home, and cost no luck there", () => {
    const game = outThere("easy");
    const rng = structuredClone(game.rng);
    pass(game, 400);
    expect(game.beasts).toEqual([]);
    expect(game.rng).toEqual(rng);
  });

  it("only follow a ship with something to eat", () => {
    for (const [provisions, comes] of [
      [FOLLOWER.likes - 1, false],
      [FOLLOWER.likes, true],
    ] as const) {
      const game = outThere();
      game.ship.hold.provisions = provisions;
      let came = false;
      for (let i = 0; i < 900 && !came; i++) {
        pass(game, 1);
        came = game.beasts.some((b) => b.kind === "follower");
        game.beasts = [];
        game.world.sites = [];
      }
      expect(came).toBe(comes);
    }
  });

  it("are noticed once, when they are near enough", () => {
    const game = outThere("middling");
    game.ship.anchored = true;
    const hush = addBeast(game, "hush", RIM_SEA.seen.hush + 100, { known: false });
    expect(ofType(run(game, 15), "beast-seen")).toEqual([]);
    hush.x -= 200;
    expect(ofType(run(game, 30), "beast-seen")).toHaveLength(1);
  });

  it("don't leave while anybody is looking", () => {
    const game = outThere("middling");
    game.ship.anchored = true;
    const hush = addBeast(game, "hush", 900, { until: game.tick });
    expect(ofType(run(game, 30), "beast-gone")).toEqual([]);
    expect(game.beasts).toHaveLength(1);
    hush.x += RIM_SEA.appears[0];
    expect(ofType(run(game, 30), "beast-gone")).toHaveLength(1);
    expect(game.beasts).toEqual([]);
  });
});
