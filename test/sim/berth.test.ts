import { describe, expect, it } from "vitest";
import { SITES } from "../../src/content/tuning";
import { newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { siteInReach } from "../../src/sim/sites";
import { anchorHome } from "../helpers/game";

const SEEDS = ["Trivet Major", "Gasket Proper", "Ladle Minor", "Colander Again", "Awning Minor"];
const MORE = Array.from({ length: 40 }, (_, i) => `berth-${i}`);

describe("where a new boat waits", () => {
  it("is clear of every place to work, so home is what the player sees first", () => {
    for (const seed of [...SEEDS, ...MORE]) {
      const game = newGame(seed);
      expect(siteInReach(game), seed).toBeNull();
      for (const site of game.world.sites)
        expect(dist(site, game.ship), seed).toBeGreaterThan(SITES.reach);
    }
  });

  it("is still off the home island", () => {
    for (const seed of SEEDS) {
      const game = newGame(seed);
      const home = game.world.islands.find((i) => i.id === game.home);
      if (!home) throw new Error("no home");
      expect(dist(home, game.ship)).toBeLessThan(home.reach + SITES.reach);
    }
  });
});

describe("the test helper that anchors at home", () => {
  it("anchors clear of home's sites", () => {
    for (const seed of [...SEEDS, ...MORE.slice(0, 10)]) {
      const game = newGame(seed);
      anchorHome(game);
      expect(siteInReach(game), seed).toBeNull();
    }
  });
});
