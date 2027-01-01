import { describe, expect, it } from "vitest";
import { PERKS } from "../../src/content/perks";
import { ENGINE, HAZARD_KINDS, LIGHT, RIM_SEA, WAVE } from "../../src/content/rim";
import { MARKS } from "../../src/content/tales";
import { DISC, TICKS_PER_SECOND } from "../../src/content/tuning";
import { type Game, step } from "../../src/sim/game";
import { dist, polar, TAU } from "../../src/sim/geometry";
import { sailToward } from "../../src/sim/pilot";
import { bandOf } from "../../src/sim/regions";
import { beamAt, tideAt, weather } from "../../src/sim/rim";
import { generateWorld, regionAt } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { addHazard, outThere } from "../helpers/edge";
import { addBoat } from "../helpers/fight";
import { ofType, run } from "../helpers/game";

const S = TICKS_PER_SECOND;
const worlds = ["a", "b", "c", "d", "e", "f"].map((seed) => generateWorld(`hazards-${seed}`));

/** Sail due east at a steady speed, whatever the wind says. */
function cross(game: Game, speed: number, seconds: number) {
  const events = [];
  for (let i = 0; i < seconds * S; i++) {
    game.ship.speed = speed;
    game.ship.x += speed / S;
    game.tick++;
    events.push(...weather(game));
  }
  return ofType(events, "hazard");
}

describe("where the hazards are", () => {
  it("has as many in each region as its ring allows, and none near home", () => {
    for (const { regions, islands, landmarks, hazards } of worlds) {
      const filled = landmarks
        .filter((l) => MARKS[l.id].continent)
        .map((l) => islands[l.island]?.region);
      for (const { id, ring } of regions) {
        const count = hazards.filter((h) => h.region === id).length;
        const [least, most] = ring === "hub" ? [0, 0] : RIM_SEA.hazards[bandOf(seaOf(regions, id))];
        expect(count).toBeLessThanOrEqual(most);
        // Now and then there is no room for one, but never for none, unless a continent has it all.
        if (!filled.includes(id)) expect(count).toBeGreaterThanOrEqual(Math.min(least, 1));
      }
    }
    const kinds = new Set(worlds.flatMap((w) => w.hazards.map((h) => h.kind)));
    expect(kinds.size).toBe(HAZARD_KINDS.length);
  });

  it("leaves clear water to every coast, harbour and other hazard, and to the edge", () => {
    const { clear, between } = RIM_SEA;
    for (const world of worlds) {
      const harbours = new Set([world.home, ...world.ports.map((p) => p.island)]);
      for (const h of world.hazards) {
        for (const i of world.islands) {
          const room = harbours.has(i.id) ? clear.port : clear.coast;
          expect(dist(i, h) - i.reach - h.reach).toBeGreaterThanOrEqual(room);
        }
        for (const o of world.hazards)
          if (o !== h) expect(dist(o, h) - o.reach - h.reach).toBeGreaterThanOrEqual(clear.other);
        expect(Math.hypot(h.x, h.y) + h.reach).toBeLessThanOrEqual(DISC.radius - between[1]);
        expect(regionAt(world, h).id).toBe(h.region);
      }
    }
  });

  it("lies across the way to the best there is to find at sea in its region", () => {
    let [beside, regions] = [0, 0];
    for (const world of worlds)
      for (const { id } of world.regions) {
        const here = world.hazards.filter((h) => h.region === id);
        const [best] = world.sites
          .filter((s) => s.region === id && s.island === null)
          .sort((a, b) => b.max - a.max);
        if (!best || here.length === 0) continue;
        regions++;
        if (here.some((h) => dist(h, best) < h.reach)) beside++;
      }
    expect(regions).toBeGreaterThan(20);
    // Not always: there may be no room beside it.
    expect(beside / regions).toBeGreaterThan(0.7);
  });

  it("comes from the seed alone", () => {
    expect(generateWorld("hazards-a").hazards).toEqual(worlds[0]?.hazards);
  });

  it("is seen once, from well before it can do anything", () => {
    const game = outThere();
    const hazard = addHazard(game, "light", 1700, 0, { known: false });
    expect(ofType(run(game, S), "hazard-seen")).toEqual([]);
    game.ship.x += 150;
    expect(ofType(run(game, S), "hazard-seen")).toEqual([{ type: "hazard-seen", hazard: 0 }]);
    expect(dist(hazard, game.ship) - hazard.reach).toBeGreaterThan(900);
    expect(ofType(run(game, S), "hazard-seen")).toEqual([]);
  });
});

describe("a standing wave", () => {
  // Its crest runs north and south, across the way.
  const wave = (kind: "skiff" | "cutter" = "skiff") => {
    const game = outThere();
    Object.assign(game.ship, { kind, hands: 4 });
    addHazard(game, "wave", 200, 0, { phase: 0.5, reach: 300 });
    return game;
  };

  it("hurts whoever crosses it fast, and says so once, when it is over", () => {
    const game = wave();
    const events = cross(game, 126, 4);
    expect(events).toHaveLength(1);
    expect(events[0]?.hull).toBeCloseTo(WAVE.worst, 0);
    expect(game.ship.hull).toBeCloseTo(100 - WAVE.worst, 0);
  });

  it("does nothing to whoever crosses it slowly", () => {
    const game = wave();
    expect(cross(game, WAVE.slow - 1, 6)).toEqual([]);
    expect(game.ship.hull).toBe(100);
  });

  it("hurts less the slower it is crossed, and less in a tougher ship", () => {
    const harm = (kind: "skiff" | "cutter", speed: number) =>
      cross(wave(kind), speed, 5)[0]?.hull ?? 0;
    expect(harm("skiff", 100)).toBeLessThan(harm("skiff", 126) * 0.6);
    expect(harm("cutter", 126)).toBeLessThan(harm("skiff", 126) * 0.7);
  });

  it("can't sink a sound ship in one crossing, even along the crest", () => {
    const game = wave();
    game.ship.y -= 290;
    game.ship.x += 200;
    for (let i = 0; i < 5 * S; i++) {
      game.ship.speed = 220;
      game.ship.y += 116 / S;
      weather(game);
    }
    expect(game.ship.hull).toBeCloseTo(100 - WAVE.most);
  });
});

describe("old light", () => {
  const seconds = (game: Game, n: number) => {
    const events = [];
    for (let i = 0; i < n * S; i++) {
      game.tick++;
      events.push(...weather(game));
    }
    return ofType(events, "hazard");
  };
  const lit = (sail: 0 | 2) => {
    const game = outThere();
    addHazard(game, "light", -300, 0);
    game.ship.sail = sail;
    return game;
  };

  it("burns the sails for as long as the beam is on them, once each time around", () => {
    const game = lit(2);
    game.tick = 0;
    const events = seconds(game, LIGHT.round * 2);
    expect(events).toHaveLength(2);
    const each = (LIGHT.burns * LIGHT.round * LIGHT.half) / Math.PI;
    expect(events[1]?.rig).toBeCloseTo(each, 0);
    expect(events[1]?.hull).toBe(0);
    expect(game.ship.hull).toBe(100);
  });

  it("does nothing while it is pointing somewhere else", () => {
    const game = lit(2);
    game.tick = 10 * S;
    seconds(game, LIGHT.round - 20);
    expect(game.ship.rig).toBe(100);
  });

  it("is less interested in furled sails", () => {
    const [set, furled] = [lit(2), lit(0)];
    for (const game of [set, furled]) seconds(game, LIGHT.round);
    expect(100 - furled.ship.rig).toBeCloseTo((100 - set.ship.rig) * LIGHT.furled, 1);
  });

  it("goes round at one pace, by the clock", () => {
    const light = { phase: 0.25 };
    expect(beamAt(light, 0)).toBeCloseTo(Math.PI / 2);
    expect(beamAt(light, LIGHT.round * 7.125)).toBeCloseTo(Math.PI * 0.75);
  });

  it("takes only so much in one pass from a ship that keeps up with it", () => {
    const game = lit(2);
    const [light] = game.world.hazards;
    for (let i = 0; i < 20 * S; i++) {
      game.tick++;
      const at = beamAt({ phase: 0 }, game.tick / S);
      game.ship.x = (light?.x ?? 0) + Math.cos(at) * 300;
      game.ship.y = (light?.y ?? 0) + Math.sin(at) * 300;
      weather(game);
    }
    expect(game.ship.rig).toBeCloseTo(100 - LIGHT.most);
  });
});

describe("a tide engine", () => {
  it("pushes out for half its round, and pulls in for the other", () => {
    const drift = (second: number) => {
      const game = outThere();
      addHazard(game, "engine", -300, 0);
      game.tick = second * S;
      const { x } = game.ship;
      const events = ofType(weather(game), "hazard");
      expect(events).toHaveLength(1);
      expect(weather(game)).toEqual([]);
      return Math.sign(game.ship.x - x);
    };
    expect(drift(ENGINE.round / 4)).toBe(1);
    expect(drift((ENGINE.round * 3) / 4)).toBe(-1);
    expect(tideAt({ phase: 0.75 }, 0)).toBe(-1);
  });

  it("can't move a ship at anchor", () => {
    const game = outThere();
    addHazard(game, "engine", -300, 0);
    game.ship.anchored = true;
    game.tick = 16 * S;
    const { x, y } = game.ship;
    expect(weather(game)).toEqual([]);
    expect(game.ship).toMatchObject({ x, y });
  });

  it("never keeps a cutter with way on, even halfway out while it pulls hardest", () => {
    for (let way = 0; way < 8; way++) {
      const game = outThere("middling");
      const engine = addHazard(game, "engine", 0, 0, { reach: 900 });
      const [near, to] = [polar((way / 8) * TAU, 450), polar((way / 8) * TAU, 2500)];
      const { ship } = game;
      Object.assign(ship, { kind: "cutter", hands: 4, x: ship.x + near.x, y: ship.y + near.y });
      game.tick = ENGINE.round * 0.6 * S;
      // Time to get going, and then ten seconds of the worst of it.
      const sail = (seconds: number) => {
        for (let i = 0; i < seconds * 3; i++)
          run(game, 10, sailToward(game, { x: engine.x + to.x, y: engine.y + to.y }));
        return dist(engine, ship);
      };
      const before = sail(5);
      expect(sail(10)).toBeGreaterThan(before + 40);
    }
  });
});

describe("a ship that goes against the stream", () => {
  const { hazards } = PERKS.stream.effects;
  const both = <T>(what: (game: Game) => T): [T, T] =>
    [[], ["stream"] as const].map((perks) =>
      what(Object.assign(outThere(), { perks: [...perks] })),
    ) as [T, T];

  it("loses less of its hull to a wave", () => {
    const [plain, against] = both((game) => {
      addHazard(game, "wave", 200, 0, { phase: 0.5, reach: 300 });
      return cross(game, 126, 4)[0]?.hull ?? 0;
    });
    expect(plain).toBeGreaterThan(5);
    expect(against).toBeCloseTo(plain * hazards, 6);
  });

  it("loses less of its sails to a light", () => {
    const [plain, against] = both((game) => {
      addHazard(game, "light", -300, 0);
      Object.assign(game, { tick: 0 }).ship.sail = 2;
      for (let i = 0; i < LIGHT.round * S; i++, game.tick++) weather(game);
      return 100 - game.ship.rig;
    });
    expect(plain).toBeGreaterThan(2);
    expect(against).toBeCloseTo(plain * hazards, 6);
  });

  it("is moved less by a tide engine", () => {
    const [plain, against] = both((game) => {
      addHazard(game, "engine", -300, 0);
      game.tick = (ENGINE.round / 4) * S;
      const { x } = game.ship;
      weather(game);
      return game.ship.x - x;
    });
    expect(plain).toBeGreaterThan(0);
    expect(against).toBeCloseTo(plain * hazards, 6);
  });
});

describe("every hazard", () => {
  it("only happens to the player's ship", () => {
    const game = outThere();
    addHazard(game, "light", -300, 0);
    const boat = addBoat(game, "trader", { x: game.ship.x, y: game.ship.y, sail: 2 });
    game.ship.x += 2000;
    run(game, LIGHT.round * S);
    expect(boat.ship.rig).toBe(100);
    expect(game.ship.rig).toBe(100);
  });

  it("lets go of a ship that is lost", () => {
    const game = outThere();
    const wave = addHazard(game, "wave", 0, 0, { held: 12 });
    game.ship.hull = 0;
    step(game, []);
    expect(wave.held).toBeNull();
  });
});
