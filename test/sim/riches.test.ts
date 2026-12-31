import { describe, expect, it } from "vitest";
import { SITES, UNEASE } from "../../src/content/tuning";
import { newGame } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { bandOrHub } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { enrich, isRich, type Site } from "../../src/sim/sites";
import { generateWorld } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { outThere } from "../helpers/edge";
import { ofType, run } from "../helpers/game";

const worlds = ["a", "b", "c", "d"].map((seed) => generateWorld(`riches-${seed}`));
const mean = (all: number[]) => all.reduce((a, b) => a + b, 0) / all.length;

describe("rich sites", () => {
  it("are beside hazards, one for each at most, and most hazards have one", () => {
    let [found, places] = [0, 0];
    for (const { sites, hazards } of worlds) {
      const rich = sites.filter(isRich);
      for (const s of rich)
        expect(hazards.some((h) => h.region === s.region && dist(h, s) <= h.reach)).toBe(true);
      expect(rich.length).toBeLessThanOrEqual(hazards.length);
      // In a cluster there isn't always room for a hazard beside what there is at sea.
      expect(rich.length).toBeGreaterThan(hazards.length * 0.4);
      found += rich.length;
      places += hazards.length;
    }
    expect(found / places).toBeGreaterThan(0.6);
  });

  it("hold four to six times what a site near home does, of something worth having", () => {
    for (const { sites, regions } of worlds) {
      const ringOf = (s: Site) => bandOrHub(seaOf(regions, s.region));
      const inner = mean(sites.filter((s) => ringOf(s) === "easy").map((s) => s.max));
      const rich = sites.filter((s) => isRich(s) && ringOf(s) === "hard");
      const times = mean(rich.map((s) => s.max)) / inner;
      expect(times).toBeGreaterThan(4);
      expect(times).toBeLessThan(6);
      for (const s of rich) expect(["glow", "wreck"]).toContain(s.kind);
      expect(sites.some((s) => ringOf(s) === "easy" && isRich(s))).toBe(false);
    }
  });

  it("are never home's own shoal, whatever is beside it", () => {
    const world = generateWorld("riches-a");
    const shoal = world.sites.find((s) => s.home && s.island === null);
    if (!shoal) throw new Error("home has no shoal");
    const [hazard] = world.hazards;
    if (!hazard) throw new Error("no hazards");
    const before = { ...shoal };
    world.hazards = [{ ...hazard, region: shoal.region, x: shoal.x + 10, y: shoal.y }];
    enrich(seedRng("riches"), world);
    expect(shoal).toEqual(before);
  });

  it("take longer to mind", () => {
    const loads = (max: number) => {
      const game = outThere();
      const { x, y } = game.ship;
      const site: Site = {
        ...{ id: 0, kind: "glow", region: game.region, island: null, x, y, known: true },
        ...{ stock: max, max, unease: 0, shutUntil: null, home: false },
      };
      game.world.sites = [site];
      Object.assign(game.ship, { anchored: true, hands: 5 });
      run(game, 1, [{ type: "work", on: true }]);
      game.work = { site: 0, progress: 0.9999 };
      expect(ofType(run(game, 1), "site-mood")).toEqual([]);
      return 1 / site.unease;
    };
    expect(loads(30)).toBeCloseTo(UNEASE.patience.hard);
    expect(loads(SITES.rich.stock.hard[0])).toBeCloseTo(SITES.rich.patience);
  });

  it("aren't put on a planet that somebody has already been round", () => {
    const game = newGame("riches-a");
    expect(game.world.sites.some(isRich)).toBe(true);
    for (const site of game.world.sites.filter(isRich)) site.max = site.stock = 30;
    const old = parseSave(writeSave(game));
    expect(old.world.hazards.length).toBeGreaterThan(5);
    expect(old.world.relics.length).toBeGreaterThan(5);
    expect(old.world.sites.filter(isRich)).toEqual([]);
  });
});
