import { describe, expect, it } from "vitest";
import type { Gear } from "../../src/content/goods";
import {
  FOLLOWER,
  HUSH,
  LIGHT,
  MACHINERY,
  RELICS,
  RIM_SEA,
  VISITOR,
  WAVE,
} from "../../src/content/rim";
import { DISC, HULL, TICKS_PER_SECOND } from "../../src/content/tuning";
import { passBeasts, swim } from "../../src/sim/beasts";
import { roomFor } from "../../src/sim/cargo";
import { findFault } from "../../src/sim/faults";
import { clearWaterNear, fieldAround } from "../../src/sim/field";
import { type Game, newGame, step } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { loseShip } from "../../src/sim/loss";
import { canReturn, edgeRisk } from "../../src/sim/pilot";
import { bandOrHub } from "../../src/sim/regions";
import { windIn } from "../../src/sim/relics";
import { tideAt, weather } from "../../src/sim/rim";
import { parseSave, writeSave } from "../../src/sim/save";
import { secondsOf, ticksIn } from "../../src/sim/state";
import { type Island, islandById, regionAt } from "../../src/sim/world";
import { seaOf } from "../helpers/difficulty";
import { addBeast, addHazard, addRelic, outThere } from "../helpers/edge";
import { anchorHome, ofType, run } from "../helpers/game";

/** The small print of the edge: what a reviewer broke and no test noticed, and what they found broken. */

const S = TICKS_PER_SECOND;

/** What hazards say and do to a ship held where it is for so many seconds. */
function hold(game: Game, seconds: number) {
  const { x, y } = game.ship;
  const events = [];
  for (let i = 0; i < seconds * S; i++) {
    Object.assign(game.ship, { x, y });
    game.tick++;
    events.push(...weather(game));
  }
  return events;
}

describe("the rim with the water stilled", () => {
  /** Sailing straight out, this share of the way to the edge. */
  const outward = (share: number) => {
    const game = outThere();
    const { x, y, ...rest } = game.ship;
    const way = Math.atan2(y, x);
    const far = DISC.radius - 16800 * (1 - share);
    const at = { x: Math.cos(way) * far, y: Math.sin(way) * far };
    Object.assign(game.ship, { ...rest, ...at, heading: way, sail: 2, speed: 100 });
    for (const { id } of game.world.regions) addRelic(game, "stiller", { region: id });
    for (const relic of game.world.relics) relic.until = game.tick + ticksIn(2);
    return game;
  };

  it("has nowhere to come back from past the edge", () => {
    const { ship, ...game } = outward(1);
    const at = (share: number) => ({ x: ship.x * share, y: ship.y * share });
    expect(canReturn({ ...game, ship }, at(0.97))).toBe(true);
    expect(canReturn({ ...game, ship }, at(1.001))).toBe(false);
  });

  it("still warns, with time to do something about it", () => {
    const game = outward(0.88);
    let warned: number | null = null;
    while (game.losses === 0 && warned === null && game.tick < 1e7) {
      step(game, []);
      if (edgeRisk(game) !== "none") warned = game.tick;
    }
    expect(warned).not.toBeNull();
    let seconds = 0;
    while (game.losses === 0 && seconds < 60) {
      run(game, S);
      seconds++;
    }
    expect(seconds).toBeGreaterThan(8);
  });
});

describe("a hazard", () => {
  it("is explained when the ship first comes near, whoever put it on the chart", () => {
    const game = outThere();
    addRelic(game, "ear", { until: game.tick + ticksIn(2) });
    const hazard = addHazard(game, "wave", 2500, 0, { known: false });
    expect(ofType(run(game, S), "hazard-seen")).toEqual([]);
    expect(hazard).toMatchObject({ known: true, met: false });
    game.ship.x += 1000;
    expect(ofType(run(game, S), "hazard-seen")).toEqual([{ type: "hazard-seen", hazard: 0 }]);
    expect(ofType(run(game, S), "hazard-seen")).toEqual([]);
  });

  it("lets go of a ship that is lost in a fight as well", () => {
    const game = outThere();
    const light = addHazard(game, "light", 0, 0, { held: 7 });
    loseShip(game, "lost-over-rim");
    expect(light.held).toBeNull();
  });

  /** How far through the wave it is, and the harm it has done by then. */
  const crossed = (gear: Gear[], hull: number = HULL.max) => {
    const game = outThere();
    Object.assign(game.ship, { gear, hull });
    addHazard(game, "wave", 100, 0, { phase: 0.5, reach: 300 });
    const events = [];
    for (let i = 0; i < 2 * S; i++) {
      game.ship.speed = 126;
      game.ship.x += 126 / S;
      events.push(...weather(game));
    }
    return { harm: hull - game.ship.hull, events };
  };

  it("says so when a wave holes the ship", () => {
    expect(ofType(crossed([], HULL.holed + 5).events, "holed")).toHaveLength(1);
    expect(ofType(crossed([]).events, "holed")).toEqual([]);
  });

  it("does half as much to a ship with a deeper keel, waves and tides alike", () => {
    expect(crossed([]).harm).toBeCloseTo(WAVE.worst, 0);
    expect(crossed(["keel"]).harm / crossed([]).harm).toBeCloseTo(0.5, 1);
    const moved = (gear: Gear[]) => {
      const game = outThere();
      game.ship.gear = gear;
      const engine = addHazard(game, "engine", -300, 0);
      while (tideAt(engine, secondsOf(game)) < 0.99) game.tick++;
      const { x } = game.ship;
      weather(game);
      return game.ship.x - x;
    };
    expect(moved([])).toBeGreaterThan(0);
    expect(moved(["keel"]) / moved([])).toBeCloseTo(0.5);
  });

  it("burns the sails of a ship at anchor, but less of storm canvas", () => {
    const burnt = (anchored: boolean, gear: Gear[] = []) => {
      const game = outThere();
      Object.assign(game.ship, { gear, anchored, sail: anchored ? 0 : 2 });
      addHazard(game, "light", -300, 0);
      hold(game, LIGHT.round);
      return 100 - game.ship.rig;
    };
    expect(burnt(true)).toBeGreaterThan(1);
    expect(burnt(false, ["storm"])).toBeLessThan(burnt(false) * 0.9);
  });
});

describe("the old machinery", () => {
  it("only hears of what will still be there tomorrow", () => {
    const game = outThere();
    addRelic(game, "ear", { until: game.tick + ticksIn(2) });
    const [site] = newGame("edge").world.sites as [Game["world"]["sites"][number]];
    const fresh = { region: game.region, x: game.ship.x + 3000, y: game.ship.y, known: false };
    game.world.sites = [
      { ...site, ...fresh, id: 0 },
      { ...site, ...fresh, id: 1 },
    ];
    addBeast(game, "visitor", 3000, { site: 1, known: false });
    run(game, S);
    expect(game.world.sites.map((s) => s.known)).toEqual([true, false]);
  });

  it("goes on blowing the same way when fed again, and never blows less than there was", () => {
    const game = outThere();
    const bellows = addRelic(game, "bellows", { until: game.tick + ticksIn(1), toward: 2.5 });
    game.ship.anchored = true;
    game.ship.hold.glow = RELICS.bellows.amount;
    step(game, [{ type: "feed", relic: bellows.id }]);
    expect(game.ship.hold.glow).toBe(0);
    expect(Math.abs(bellows.toward - 2.5)).toBeLessThan(MACHINERY.comesRound / S + 1e-9);
    // Strongest at some time or other, and then it stays as strong.
    const without = { ...game.world, relics: [] };
    let gales = 0;
    for (let t = 0; t < 4000; t += 10) {
      const wind = windIn(without, game.ship, t).strength;
      const led = windIn(game.world, game.ship, t).strength;
      expect(led).toBe(Math.max(wind, MACHINERY.blows));
      if (wind > MACHINERY.blows) gales++;
    }
    expect(gales).toBeGreaterThan(0);
  });
});

describe("the hush", () => {
  it("takes the wind out of a fight in it, too", () => {
    const game = outThere("middling");
    const at = { x: game.ship.x + 100, y: game.ship.y };
    const before = fieldAround(game, game.ship, at).wind.strength;
    addBeast(game, "hush", 0);
    expect(fieldAround(game, game.ship, at).wind.strength).toBeCloseTo(before * HUSH.wind);
  });

  it("goes away from the ship once it has been there long enough", () => {
    const game = outThere("middling");
    // Farther out than the ship, so that going away takes it nowhere it would turn back from.
    const { x, y } = polar(Math.atan2(game.ship.y, game.ship.x), 900);
    const at = { x: game.ship.x + x, y: game.ship.y + y };
    const hush = addBeast(game, "hush", 0, { ...at, until: game.tick });
    const was = dist(hush, game.ship);
    for (let i = 0; i < 20 * S; i++) swim(game);
    expect(dist(hush, game.ship)).toBeCloseTo(was + HUSH.pace * 20, 0);
  });
});

describe("the follower", () => {
  const fond = (game: Game, off: number = FOLLOWER.keeps) =>
    addBeast(game, "follower", off, { had: FOLLOWER.fill, next: game.tick });

  it("brings nothing there is no room for", () => {
    const game = outThere();
    fond(game);
    game.ship.hold.provisions += roomFor(game, "provisions");
    const full = { ...game.ship.hold };
    expect(ofType(passBeasts(game, 0), "beast-brought")).toEqual([]);
    expect(game.ship.hold).toEqual(full);
    game.ship.hold.provisions -= 10;
    const [beast] = game.beasts;
    if (beast) beast.next = game.tick;
    expect(ofType(passBeasts(game, 0), "beast-brought")).toHaveLength(1);
  });

  it("doesn't notice food thrown a long way off", () => {
    const thrown = (off: number) => {
      const game = outThere();
      game.ship.hold.provisions = 30;
      const beast = addBeast(game, "follower", off);
      step(game, [{ type: "jettison", good: "provisions", amount: 2 }]);
      return beast.had;
    };
    expect(thrown(FOLLOWER.loses - 50)).toBe(2);
    expect(thrown(FOLLOWER.loses + 50)).toBe(0);
  });

  it("eats nothing from a ship in port, where the crew eats ashore", () => {
    const game = outThere();
    anchorHome(game);
    // Home is in waters it would leave: only the port is in question here.
    game.region = game.world.regions.findIndex((r) => r.ring === "rim");
    game.ship.hold.provisions = 30;
    addBeast(game, "follower", 100, { next: game.tick });
    expect(ofType(passBeasts(game, 0), "beast-ate")).toEqual([]);
    expect(game.ship.hold.provisions).toBe(30);
  });

  it("can be saved while it leaves over the edge", () => {
    const game = outThere();
    const { x, y } = game.ship;
    const near = (DISC.radius - 504) / Math.hypot(x, y);
    Object.assign(game.ship, { x: x * near, y: y * near, anchored: true });
    const beast = addBeast(game, "follower", 0, { until: game.tick });
    Object.assign(beast, { x: x * near * 1.02, y: y * near * 1.02 });
    for (let i = 0; i < 8 * S; i++) swim(game);
    expect(Math.hypot(beast.x, beast.y)).toBeGreaterThan(DISC.radius);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });
});

describe("what turns up", () => {
  /** What comes to a ship out here at this share of a day. */
  const comes = (ring: "easy" | "middling" | "hard", hour: number) => {
    const kinds = new Set<string>();
    for (let s = 1; s < 400; s++) {
      const game = outThere(ring);
      game.tick = ticksIn(4 + hour);
      game.rng = { s: s * 7919 };
      game.ship.hold.provisions = 30;
      passBeasts(game, 1 / RIM_SEA.comings);
      for (const beast of game.beasts) {
        kinds.add(beast.kind);
        expect(bandOrHub(seaOf(game.world.regions, game.region))).toBe(ring);
      }
    }
    return kinds;
  };

  it("is an island only in the morning, and nothing in waters near home", () => {
    expect(comes("hard", VISITOR.comes / 2)).toContain("visitor");
    const late = comes("hard", VISITOR.comes + 0.05);
    expect(late).not.toContain("visitor");
    expect(late.size).toBeGreaterThan(0);
    expect(comes("easy", VISITOR.comes / 2).size).toBe(0);
  });
});

describe("other boats beside a continent", () => {
  // Boats remember what land is about. That has to make no difference to where they go.
  it.each([
    ["det-3", 3],
    ["det-21", 21],
  ])("go the same way after saving and loading: %s", (seed, way) => {
    let game = newGame(seed);
    const [land] = game.world.landmarks
      .map((l) => islandById(game.world, l.island))
      .filter((i) => i.reach > 1000)
      .slice(way % 2) as [Island];
    const off = land.reach + 500;
    const at = { x: land.x + Math.cos(way) * off, y: land.y + Math.sin(way) * off };
    Object.assign(game.ship, clearWaterNear(game.world, at, 30), { anchored: true, sail: 0 });
    game.region = regionAt(game.world, game.ship).id;
    let twin: Game | null = null;
    for (let i = 0; i < 15; i++) {
      for (const each of twin ? [game, twin] : [game]) {
        each.quiet = each.tick + 3000;
        run(each, 10 * S);
      }
      if (twin) expect(writeSave(twin)).toBe(writeSave(game));
      twin = parseSave(writeSave(game));
      if (game.battle || game.meeting || game.tale) break;
    }
    game = twin as Game;
    expect(findFault(game)).toBeNull();
  });
});
