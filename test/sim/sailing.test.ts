import { describe, expect, it } from "vitest";
import { DISC, SAILBOAT, TICKS_PER_SECOND } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { dist } from "../../src/sim/geometry";
import { sailPower } from "../../src/sim/sailing";
import { coastRadius } from "../../src/sim/world";
import { gameAt, openSea, run } from "../helpers/game";

const S = TICKS_PER_SECOND;
const sea = (heading = 0) => openSea(gameAt({ x: 2000, y: 0 }, heading));

describe("sail power by angle to the wind", () => {
  it("is slow into the wind, best across and behind it, and never zero", () => {
    const deg = (d: number) => sailPower((d * Math.PI) / 180);
    expect(deg(0)).toBeGreaterThan(0.1);
    expect(deg(0)).toBeLessThan(0.35);
    expect(deg(110)).toBeGreaterThan(0.95);
    expect(deg(180)).toBeLessThan(deg(110));
    expect(deg(180)).toBeGreaterThan(deg(30));
    expect(deg(-90)).toBeCloseTo(deg(90));
    for (let d = 0; d <= 180; d++) expect(deg(d)).toBeLessThanOrEqual(1);
  });
});

describe("sailing", () => {
  it("picks up speed under sail and more under full sail than half", () => {
    const at = (sail: 0 | 1 | 2) => {
      const g = sea();
      g.ship.heading = windAt(g.world.wind, g.ship, 0).to + 1.2;
      run(g, S * 8, [{ type: "sail", set: sail }]);
      return g.ship.speed;
    };
    expect(at(0)).toBeLessThan(1);
    expect(at(1)).toBeGreaterThan(20);
    expect(at(2)).toBeGreaterThan(at(1) * 1.5);
    expect(at(2)).toBeLessThanOrEqual(SAILBOAT.speed);
  });

  it("is driven by the wind it is actually in: its direction and its strength", () => {
    /** Speed after settling at this angle off the wind, holding that angle as the wind shifts. */
    const settled = (offWind: number, x = 2000) => {
      const g = openSea(gameAt({ x, y: 0 }));
      run(g, 1, [{ type: "sail", set: 2 }]);
      for (let i = 0; i < S * 15; i++) {
        const from = windAt(g.world.wind, g.ship, i / S).to + Math.PI;
        g.ship.heading = from + offWind;
        run(g, 1);
      }
      return { speed: g.ship.speed, strength: windAt(g.world.wind, g.ship, 15).strength };
    };
    const across = settled(1.95).speed;
    const into = settled(0).speed;
    const before = settled(Math.PI).speed;
    expect(across).toBeGreaterThan(into * 3);
    expect(before).toBeGreaterThan(into * 2);
    expect(across).toBeGreaterThan(before * 1.1);

    const places = [-9000, -6000, -3000, 0, 3000, 6000, 9000].map((x) => settled(1.95, x));
    const strongest = places.reduce((a, b) => (b.strength > a.strength ? b : a));
    const weakest = places.reduce((a, b) => (b.strength < a.strength ? b : a));
    expect(strongest.strength - weakest.strength).toBeGreaterThan(0.05);
    const ratio = strongest.strength / weakest.strength;
    // Not exact: the boat lags a little behind the shifting wind. Ignoring strength would give 1.
    expect(Math.abs(strongest.speed / weakest.speed - ratio)).toBeLessThan(0.03);
    expect(ratio).toBeGreaterThan(1.1);
  });

  it("turns with the rudder, both ways, and stops turning when released", () => {
    const g = sea();
    run(g, S * 4, [{ type: "sail", set: 2 }]);
    const before = g.ship.heading;
    run(g, S, [{ type: "rudder", to: 1 }]);
    expect(g.ship.heading).toBeGreaterThan(before + 0.3);
    run(g, S, [{ type: "rudder", to: 0 }]);
    const settled = g.ship.heading;
    run(g, S);
    expect(g.ship.heading).toBeCloseTo(settled, 1);
    run(g, S * 2, [{ type: "rudder", to: -1 }]);
    expect(g.ship.heading).toBeLessThan(settled);
  });

  it("can still turn slowly at a standstill, so nobody gets stuck", () => {
    const g = sea();
    run(g, S * 3, [{ type: "rudder", to: 1 }]);
    expect(g.ship.heading).toBeGreaterThan(0.4);
  });

  it("drifts outward with the current when furled, and stays put at anchor", () => {
    const g = openSea(gameAt({ x: 9000, y: 0 }));
    run(g, S * 10);
    expect(g.ship.x).toBeGreaterThan(9010);
    run(g, S * 3, [{ type: "anchor", down: true }]);
    const { x, y } = g.ship;
    run(g, S * 10);
    expect(dist(g.ship, { x, y })).toBeLessThan(0.001);
  });

  it("weighs anchor when sail is set", () => {
    const g = sea();
    run(g, S, [{ type: "anchor", down: true }]);
    run(g, 1, [{ type: "sail", set: 1 }]);
    expect(g.ship.anchored).toBe(false);
  });

  it("refuses to anchor where the rim current is too strong", () => {
    const g = openSea(gameAt({ x: DISC.radius * 0.97, y: 0 }));
    const events = run(g, 1, [{ type: "anchor", down: true }]);
    expect(events).toContainEqual({ type: "anchor-dragged" });
    expect(g.ship.anchored).toBe(false);
  });

  it("is stopped by land, says so once, and never ends up inside it", () => {
    const g = gameAt({ x: 0, y: 0 });
    const island = g.world.islands.find((i) => i.region !== 0);
    if (!island) throw new Error("no island");
    Object.assign(g.ship, { x: island.x - island.reach - 200, y: island.y, heading: 0 });
    const events = run(g, 1, [{ type: "sail", set: 2 }]);
    for (let i = 0; i < S * 40; i++) {
      events.push(...run(g, 1));
      const angle = Math.atan2(g.ship.y - island.y, g.ship.x - island.x);
      expect(dist(g.ship, island)).toBeGreaterThanOrEqual(coastRadius(island, angle));
    }
    const hits = events.filter((e) => e.type === "aground");
    expect(hits[0]).toEqual({ type: "aground", island: island.id });
    expect(hits.length).toBeLessThan(4);
  });

  it("is no longer aground once there is clear water, even in a bay", () => {
    const g = gameAt({ x: 0, y: 0 });
    for (const island of g.world.islands) {
      // The deepest bay: the coast there is farthest inside the island's full reach.
      const bay = island.coast.indexOf(Math.min(...island.coast));
      const angle = (bay / island.coast.length) * Math.PI * 2;
      const at = (r: number) => ({
        x: island.x + Math.cos(angle) * r,
        y: island.y + Math.sin(angle) * r,
      });
      Object.assign(g.ship, at(coastRadius(island, angle)), { speed: 0, aground: null });
      expect(run(g, 1)).toContainEqual({ type: "aground", island: island.id });
      expect(g.ship.aground).toBe(island.id);
      Object.assign(g.ship, at(coastRadius(island, angle) + 70));
      run(g, 1);
      expect(g.ship.aground).toBeNull();
    }
  });
});
