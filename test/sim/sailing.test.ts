import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { windAt } from "../../src/sim/fields";
import { type Game, secondsOf } from "../../src/sim/game";
import { dist, wrap } from "../../src/sim/geometry";
import { sailPower } from "../../src/sim/sailing";
import { coastRadius } from "../../src/sim/world";
import { gameAt, openSea, run } from "../helpers/game";

const S = TICKS_PER_SECOND;
const sea = (heading = 0) => openSea(gameAt({ x: 2800, y: 0 }, heading));
/** How far the bow is from pointing straight into the wind. */
const offWind = (g: Game) =>
  Math.abs(wrap(g.ship.heading - windAt(g.world.wind, g.ship, secondsOf(g)).to - Math.PI));

describe("sail power by angle to the wind", () => {
  const deg = (d: number) => sailPower((d * Math.PI) / 180);

  it("is nothing within 45 degrees of the wind, and grows all the way round to dead astern", () => {
    for (let d = -45; d <= 45; d++) expect(deg(d)).toBeCloseTo(0, 9);
    for (let d = 46; d <= 180; d++) expect(deg(d)).toBeGreaterThan(deg(d - 1));
    expect(deg(180)).toBe(1);
    expect(deg(-90)).toBeCloseTo(deg(90));
  });

  it("makes tacking worth it: some angle gains on the wind at a useful rate", () => {
    const gains = Array.from({ length: 90 }, (_, d) => deg(d) * Math.cos((d * Math.PI) / 180));
    expect(Math.max(...gains)).toBeGreaterThan(0.22);
    expect(Math.max(...gains)).toBeLessThan(0.4);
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
    expect(at(2)).toBeLessThanOrEqual(HULLS.skiff.speed);
  });

  it("is driven by the wind it is actually in: its direction and its strength", () => {
    /** Speed after settling at this angle off the wind, holding that angle as the wind shifts. */
    const settled = (angle: number, x = 2800) => {
      const g = openSea(gameAt({ x, y: 0 }));
      run(g, 1, [{ type: "sail", set: 2 }]);
      for (let i = 0; i < S * 15; i++) {
        const from = windAt(g.world.wind, g.ship, i / S).to + Math.PI;
        g.ship.heading = from + angle;
        run(g, 1);
      }
      return { speed: g.ship.speed, strength: windAt(g.world.wind, g.ship, 15).strength };
    };
    const across = settled(Math.PI / 2).speed;
    const before = settled(Math.PI).speed;
    expect(settled(0).speed).toBeLessThan(1);
    expect(settled(0.7).speed).toBeLessThan(1);
    expect(across).toBeGreaterThan(40);
    expect(before).toBeGreaterThan(across * 1.1);

    const places = [-12600, -8400, -4200, 0, 4200, 8400, 12600].map((x) => settled(1.95, x));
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
    g.world.wind.heading -= windAt(g.world.wind, g.ship, 0).to;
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

  it("stalls when pointed into the wind, and can be rowed around until the sails fill", () => {
    const g = sea();
    const from = windAt(g.world.wind, g.ship, 0).to + Math.PI;
    Object.assign(g.ship, { heading: from + 1.5 });
    run(g, S * 10, [{ type: "sail", set: 2 }]);
    expect(g.ship.speed).toBeGreaterThan(40);
    g.ship.heading = from;
    run(g, S * 12);
    expect(g.ship.speed).toBeLessThan(4);

    run(g, 1, [{ type: "rudder", to: 1 }]);
    let seconds = 0;
    while (offWind(g) < Math.PI / 3 && seconds < 30) {
      run(g, S / 2);
      seconds += 0.5;
    }
    // A real cost, but never a trap.
    expect(seconds).toBeGreaterThan(2.5);
    expect(seconds).toBeLessThan(8);
    run(g, S * 6, [{ type: "rudder", to: 0 }]);
    expect(g.ship.speed).toBeGreaterThan(20);
  });

  it("can tack through the wind if it has the speed", () => {
    const g = sea();
    const from = windAt(g.world.wind, g.ship, 0).to + Math.PI;
    g.ship.heading = from - 1;
    run(g, S * 10, [{ type: "sail", set: 2 }]);
    run(g, 1, [{ type: "rudder", to: 1 }]);
    let seconds = 0;
    while (wrap(g.ship.heading - from) < 0.95 && seconds < 20) {
      run(g, S / 10);
      seconds += 0.1;
    }
    expect(seconds).toBeLessThan(5);
    expect(g.ship.speed).toBeGreaterThan(8);
  });

  it("can be swung around at anchor without moving", () => {
    const g = sea();
    run(g, 1, [{ type: "anchor", down: true }]);
    const { x, y } = g.ship;
    run(g, S * 5, [{ type: "rudder", to: 1 }]);
    expect(g.ship.heading).toBeGreaterThan(0.6);
    expect(g.ship).toMatchObject({ x, y });
  });

  it("drifts outward with the current when furled, and stays put at anchor", () => {
    const g = openSea(gameAt({ x: 12600, y: 0 }));
    run(g, S * 10);
    expect(g.ship.x).toBeGreaterThan(12614);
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
    const g = openSea(gameAt({ x: DISC.radius - 504, y: 0 }));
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
    expect(hits[0]).toMatchObject({ island: island.id });
    expect(hits.length).toBeLessThan(4);
  });

  it("is no longer aground once there is clear water, even in a bay", () => {
    const g = gameAt({ x: 0, y: 0 });
    // Nobody stops it to talk on the way round.
    g.quiet = Number.POSITIVE_INFINITY;
    for (const island of g.world.islands) {
      // The deepest bay: the coast there is farthest inside the island's full reach.
      const bay = island.coast.indexOf(Math.min(...island.coast));
      const angle = (bay / island.coast.length) * Math.PI * 2;
      const at = (r: number) => ({
        x: island.x + Math.cos(angle) * r,
        y: island.y + Math.sin(angle) * r,
      });
      Object.assign(g.ship, at(coastRadius(island, angle)), { speed: 0, aground: null });
      expect(run(g, 1)).toContainEqual(
        expect.objectContaining({ type: "aground", island: island.id }),
      );
      expect(g.ship.aground).toBe(island.id);
      Object.assign(g.ship, at(coastRadius(island, angle) + 70));
      run(g, 1);
      expect(g.ship.aground).toBeNull();
    }
  });
});
