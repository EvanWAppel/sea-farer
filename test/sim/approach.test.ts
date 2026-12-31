import { expect, it } from "vitest";
import { HULL_IDS, HULLS } from "../../src/content/hulls";
import { SITES, TICKS_PER_SECOND } from "../../src/content/tuning";
import { approachSite, siteBerth } from "../../src/sim/approach";
import { clearWaterNear } from "../../src/sim/field";
import { embark } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { sailorOf } from "../../src/sim/pilot";
import { type Ship, sail } from "../../src/sim/sailing";
import type { Site } from "../../src/sim/sites";
import { type Course, type Game, secondsOf } from "../../src/sim/state";
import { islandById } from "../../src/sim/world";
import { commission } from "../helpers/routes";

function arrive(game: Game, ship: Ship, site: Site, speed: 1 | 2) {
  const target = siteBerth(game, ship, HULLS[ship.kind].radius, site);
  expect(dist(site, target)).toBeLessThanOrEqual(SITES.reach);
  const course: Course = { ...target, speed };
  const limit = game.tick + TICKS_PER_SECOND * 160;
  while (!course.arrived && game.tick < limit) {
    approachSite(game, ship, site, course);
    if (course.arrived) break;
    if (ship.sail !== speed || ship.anchored) throw Error("Did not obey the helm");
    sail(ship, game.world, secondsOf(game), sailorOf(game, ship).how);
    game.tick++;
  }
  expect(course.arrived, site.kind).toBe(true);
  expect(dist(ship, site)).toBeLessThanOrEqual(SITES.reach);
  expect(ship).toMatchObject({ anchored: true, sail: 0, speed: 0, turn: 0, rudder: 0 });
  const at = { x: ship.x, y: ship.y };
  approachSite(game, ship, site, course);
  expect(ship).toMatchObject({ ...at, anchored: true });
}

it.each([1, 2] as const)(
  "reaches every home resource from the initial berth under sail at setting %i",
  (speed) => {
    const game = embark("Ashore");
    const start = { ...game.ship };
    const sites = game.world.sites.filter((s) => s.home);
    expect(sites.some((s) => s.kind === "coal")).toBe(true);
    expect(sites.some((s) => s.island === null)).toBe(true);
    for (const site of sites) {
      Object.assign(game.ship, start);
      game.tick = 0;
      arrive(game, game.ship, site, speed);
    }
  },
);

it("brings a captain round the coast from the outer berth to the farthest home site", () => {
  const game = embark("Ashore");
  const home = islandById(game.world, game.home);
  const { ship } = commission(game, game.home);
  Object.assign(ship, clearWaterNear(game.world, home, HULLS[ship.kind].radius));
  const [far] = game.world.sites
    .filter((s) => s.home && s.island === home.id)
    .sort((a, b) => dist(ship, b) - dist(ship, a));
  if (!far) throw Error("No site");
  arrive(game, ship, far, 1);
});

it.each(["steam", "solar", "sail"] as const)(
  "moves between home sites under %s without returning to port",
  (drive) => {
    const game = embark("Harbour", drive);
    const sites = game.world.sites.filter((s) => s.home);
    for (const site of sites) arrive(game, game.ship, site, 1);
  },
);

it("keeps every hull's berth within working range in the Reasonable Sea", () => {
  const game = embark("Berth");
  const { region } = islandById(game.world, game.home);
  for (const site of game.world.sites.filter((s) => s.region === region)) {
    for (const kind of HULL_IDS) {
      const target = siteBerth(game, game.ship, HULLS[kind].radius, site);
      expect(dist(target, site), kind).toBeLessThanOrEqual(SITES.reach);
    }
  }
});
