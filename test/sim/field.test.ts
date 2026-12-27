import { describe, expect, it } from "vitest";
import { FIELD } from "../../src/content/battle";
import { DISC } from "../../src/content/tuning";
import { clearWaterNear, fieldAround, openWater, startingPlaces } from "../../src/sim/field";
import { polar, type Vec } from "../../src/sim/geometry";
import {
  ahead,
  FACINGS,
  type Hex,
  hexDistance,
  hexesWithin,
  hexPoint,
  onMap,
  sameHex,
} from "../../src/sim/hex";
import { coastRadius, type Island } from "../../src/sim/world";
import { calmWind, gameAt, openSea } from "../helpers/game";

const has = (hexes: Hex[], at: Hex) => hexes.some((h) => sameHex(h, at));

const planets = ["alpha", "beta", "gamma"].map((seed) => gameAt({ x: 0, y: 0 }, 0, seed));

/** Two ships within hailing distance just off a coast, from every side of every seventh island. */
function* coastalMeetings(): Generator<[(typeof planets)[number], Vec, Vec, Island]> {
  for (const game of planets)
    for (const island of game.world.islands.filter((i) => i.id % 7 === 0))
      for (const angle of [0.3, 2.4, 4.5]) {
        const off = polar(angle, coastRadius(island, angle) + 30);
        const a = { x: island.x + off.x, y: island.y + off.y };
        const far = polar(angle + 1.2, 200);
        yield [game, a, { x: a.x + far.x, y: a.y + far.y }, island];
      }
}

describe("the map of a fight", () => {
  it("has land where the islands are, and nowhere else", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    const [island] = game.world.islands;
    if (!island) throw new Error("no island");
    Object.assign(island, { x: 300, y: 0, coast: island.coast.map(() => 160), reach: 160 });
    const { land } = fieldAround(game, { x: -100, y: 0 }, { x: 100, y: 0 });
    for (const q of [3, 4, 5]) expect(has(land, { q, r: 0 })).toBe(true);
    for (const hex of land) {
      const at = hexPoint(hex, FIELD.hex);
      expect(Math.hypot(at.x - 300, at.y)).toBeLessThan(160 + FIELD.hex / 2);
    }
  });

  it("is all water out at sea", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    expect(fieldAround(game, { x: 0, y: 0 }, { x: 100, y: 0 }).land).toEqual([]);
  });

  it("is never mostly land, and starts both ships in the same water with room around them", () => {
    const hexes = hexesWithin(FIELD.radius).length;
    for (const [game, a, b] of coastalMeetings()) {
      const { land, places } = fieldAround(game, a, b);
      expect(land.length).toBeLessThanOrEqual(hexes * FIELD.mostLand);
      const water = openWater(land);
      expect(hexDistance(...places)).toBeGreaterThanOrEqual(FIELD.apart - 1);
      expect(hexDistance(...places)).toBeLessThanOrEqual(FIELD.apart + 1);
      for (const at of places) {
        expect(onMap(at)).toBe(true);
        expect(has(water, at)).toBe(true);
        const open = FACINGS.filter((f) => has(water, ahead(at, f)));
        expect(open.length).toBeGreaterThanOrEqual(FIELD.room);
      }
      // There is always a way off the map.
      expect(water.some((h) => hexDistance(h, { q: 0, r: 0 }) === FIELD.radius)).toBe(true);
    }
  });

  it("puts the ships on the bearing they really had", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    for (let i = 0; i < 12; i++) {
      const bearing = (i * Math.PI) / 6;
      const [a, b] = fieldAround(
        game,
        { x: 50, y: 50 },
        {
          x: 50 + Math.cos(bearing) * 200,
          y: 50 + Math.sin(bearing) * 200,
        },
      ).places;
      const [from, to] = [hexPoint(a), hexPoint(b)];
      const off = Math.atan2(to.y - from.y, to.x - from.x) - bearing;
      expect(Math.cos(off)).toBeGreaterThan(Math.cos(0.3));
      expect(hexDistance(a, b)).toBe(FIELD.apart);
    }
  });

  it("never puts one ship on each side of a wall", () => {
    const wall = hexesWithin(FIELD.radius).filter((h) => h.q === 0);
    const [a, b] = startingPlaces(wall, 0);
    expect(Math.sign(a.q)).toBe(Math.sign(b.q));
  });

  it("doesn't start a ship in a dead end, even if that is the nearest place", () => {
    const [ideal] = startingPlaces([], 0);
    const cove = FACINGS.slice(0, 5).map((f) => ahead(ideal, f));
    const [a, b] = startingPlaces(cove, 0);
    for (const at of [a, b]) expect(at).not.toEqual(ideal);
  });

  it("has the wind of the real sea, blowing along the nearest facing", () => {
    const game = calmWind(openSea(gameAt({ x: 0, y: 0 })));
    game.world.wind.heading = Math.PI / 3 + 0.2;
    const { wind } = fieldAround(game, { x: -50, y: 0 }, { x: 50, y: 0 });
    expect(wind.to).toBe(1);
    expect(wind.strength).toBeCloseTo(0.8);
  });

  it("drifts only where the current is strong, and every round at the rim", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    const drift = (r: number) => fieldAround(game, { x: r - 50, y: 0 }, { x: r + 50, y: 0 }).drift;
    expect(drift(2000)).toBeNull();
    const out = drift(DISC.radius * 0.87);
    expect(out?.to).toBe(0);
    expect(out?.every).toBeGreaterThan(1);
    expect(drift(DISC.radius * 0.98)?.every).toBe(1);
  });
});

describe("clear water", () => {
  it("is off every coast and far enough away", () => {
    for (const [game, a] of coastalMeetings()) {
      const spot = clearWaterNear(game.world, a, 16, 900, 1);
      expect(Math.hypot(spot.x - a.x, spot.y - a.y)).toBeGreaterThan(899);
      for (const i of game.world.islands) {
        const angle = Math.atan2(spot.y - i.y, spot.x - i.x);
        const off = Math.hypot(spot.y - i.y, spot.x - i.x) - coastRadius(i, angle);
        expect(off).toBeGreaterThanOrEqual(16);
      }
    }
  });

  it("is right here if here is clear", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    expect(clearWaterNear(game.world, { x: 5, y: 6 }, 16)).toEqual({ x: 5, y: 6 });
  });

  it("is never farther out over the rim", () => {
    const game = openSea(gameAt({ x: 0, y: 0 }));
    const at = { x: DISC.radius * 0.97, y: 0 };
    const spot = clearWaterNear(game.world, at, 16, 900, 0);
    expect(Math.hypot(spot.x, spot.y)).toBeLessThanOrEqual(at.x);
  });
});
