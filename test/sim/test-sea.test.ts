import { describe, expect, it } from "vitest";
import { TRAFFIC } from "../../src/content/boats";
import { HULLS } from "../../src/content/hulls";
import { LESSON_IDS } from "../../src/content/lessons";
import { TEST_GAME } from "../../src/content/test-games";
import { cargoWeight, roomIn } from "../../src/sim/cargo";
import { tooDeepAt } from "../../src/sim/deeps";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { nearEdge } from "../../src/sim/fields";
import { thePlanet } from "../../src/sim/frozen";
import { embark, embarkInSea, isNight, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { landmarkHere } from "../../src/sim/landmarks";
import { canAnchor } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { lightAt, reachAt } from "../../src/sim/sky";
import { isArmed } from "../../src/sim/strength";
import { fitness, highest } from "../../src/sim/waterway";
import { atCoast, coastRadius, regionAt } from "../../src/sim/world";

const { world } = thePlanet();
const rim = world.regions.filter((r) => r.ring === "rim" && r.difficulty > 0);

describe("starting out in another sea", () => {
  it.each(rim)("starts afloat in local light, fit for the rim, in sea $id", ({ id }) => {
    const game = embarkInSea("daylight", id);
    const { ship, world, sky } = game;
    expect(game.testing).toBe(true);
    expect(game.region).toBe(id);
    expect(regionAt(world, ship).id).toBe(id);
    const dark = world.regions[id]?.name === "The Small Hours";
    expect(isNight(game)).toBe(dark);
    if (dark) expect(lightAt(game, ship)).toBe(0);
    else expect(lightAt(game, ship)).toBeGreaterThan(0);
    expect(nearEdge(ship)).toBe(false);
    expect(tooDeepAt(game)).toBe(0);
    expect(world.islands.some((i) => atCoast(i, ship))).toBe(false);
    expect(world.hazards.some((h) => dist(h, ship) <= h.reach)).toBe(false);
    expect(sky.systems.length).toBeGreaterThan(0);
    expect(sky.systems.some((s) => s.kind === "storm" && dist(s, ship) <= s.reach)).toBe(false);
    expect(ship.anchored).toBe(false);
    expect(ship.aground).toBeNull();
    expect(fitness(ship)).toBe(highest);
    expect(ship.hands).toBeGreaterThanOrEqual(HULLS[ship.kind].minHands);
    expect(ship.logbook?.crew).toHaveLength(ship.hands);
    expect(isArmed(ship)).toBe(true);
    expect(ship.hold.provisions).toBeGreaterThan(0);
    expect(ship.hold.oil).toBeGreaterThan(0);
    expect(cargoWeight(ship)).toBeLessThan(roomIn(ship));
    expect(game.coin).toBeGreaterThanOrEqual(TEST_GAME.coin);
    expect(game.player).toBeTruthy();
    expect(game.taught).toEqual(expect.arrayContaining(LESSON_IDS));
    expect(game.visitedMarkets).toHaveLength(0);
    expect(world.islands.filter((i) => i.region === id).every((i) => i.seen)).toBe(true);
    expect(world.landmarks.some((l) => l.told)).toBe(false);
    expect(parseSave(writeSave(game), true).region).toBe(id);
  });

  it("replays from the same luck", () => {
    const [first] = rim;
    if (!first) throw new Error("no rim seas");
    const { id } = first;
    expect(embarkInSea("again", id)).toEqual(embarkInSea("again", id));
  });

  it("has weather already in progress and boats arriving as usual", () => {
    const sea = rim.find((r) => r.difficulty === highest);
    if (!sea) throw new Error("no opposite sea");
    const game = embarkInSea("weather", sea.id);
    const storms = game.sky.systems.filter((s) => s.kind === "storm");
    expect(storms.some((s) => reachAt(s, game.tick) > 0)).toBe(true);
    for (let n = 0; n < TRAFFIC.think; n++) step(game, []);
    expect(game.boats.length).toBeGreaterThan(0);
  });
});

describe("going straight to an island", () => {
  it("leaves the first landing to the player at every island", () => {
    for (const region of world.regions) {
      const game = embarkInSea("visit", region.id);
      const { ship, world, tick } = game;
      for (const island of world.islands.filter((i) => i.region === region.id)) {
        const { id } = island;
        Object.assign(ship, {
          sail: 2,
          speed: 55,
          turn: 1,
          rudder: 1,
          aground: id,
          rounding: { island: id, side: 1 },
        });
        game.course = { x: 0, y: 0, speed: 2 };
        game.work = { site: 0, progress: 0 };
        expect(obey(game, { type: "test-island", island: id })).toEqual([]);
        expect(game.tick).toBe(tick);
        expect(game.course).toBeUndefined();
        expect(game.work).toBeNull();
        expect(ship.rounding).toBeUndefined();
        expect(ship).toMatchObject({
          anchored: false,
          sail: 0,
          speed: 0,
          rudder: 0,
          turn: 0,
          aground: null,
        });
        expect(regionAt(world, ship).id).toBe(region.id);
        expect(atCoast(island, ship)).toBe(true);
        expect(dist(island, ship)).toBeGreaterThan(
          coastRadius(island, Math.atan2(ship.y - island.y, ship.x - island.x)) +
            HULLS[ship.kind].radius,
        );
        expect(canAnchor(world, ship)).toBe(true);
        expect(landmarkHere(game)).toBeNull();
        expect(game.visitedMarkets).not.toContain(id);
        obey(game, { type: "anchor", down: true });
        expect(ship.anchored).toBe(true);
        expect(landmarkHere(game)).toBe(world.landmarks.find((l) => l.island === id)?.id ?? null);
      }
    }
  });

  it("refuses a real game, a different sea, and an unknown island", () => {
    const real = embark("real");
    expect(obey(real, { type: "test-island", island: real.home })).toEqual([
      { type: "refused", why: "not-a-test" },
    ]);
    const game = embark("trial", "sail", true);
    const away = game.world.islands.find((i) => i.region !== game.region);
    if (!away) throw new Error("no island in another sea");
    for (const island of [away.id, -1]) {
      expect(obey(game, { type: "test-island", island })).toEqual([
        { type: "refused", why: "not-now" },
      ]);
    }
    expect(game.ship.anchored).toBe(true);
  });

  it("still goes at the highest level", () => {
    const game = embark("trial", "sail", true);
    game.xp = xpFor(TOP_LEVEL);
    expect(obey(game, { type: "test-island", island: game.home })).toEqual([]);
    expect(game.ship.anchored).toBe(false);
  });
});
