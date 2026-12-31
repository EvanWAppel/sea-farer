import { describe, expect, it } from "vitest";
import { TRAFFIC } from "../../src/content/boats";
import { FITTINGS, GADGET_IDS, GADGETS } from "../../src/content/fittings";
import type { Gear } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { CURRENT, DISC, HULL, UNEASE } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import { findFault } from "../../src/sim/faults";
import { currentAt, windAt } from "../../src/sim/fields";
import type { Game } from "../../src/sim/game";
import { wrap } from "../../src/sim/geometry";
import { handlingOf } from "../../src/sim/handling";
import { canReturn, courseTo, edgeRisk, sailorOf } from "../../src/sim/pilot";
import { bandOrHub } from "../../src/sim/regions";
import { ticksIn } from "../../src/sim/state";
import { seaOf } from "../helpers/difficulty";
import { addBoat } from "../helpers/fight";
import { layUp } from "../helpers/fleet";
import {
  anchorAt,
  anchorHome,
  calmWind,
  gameAt,
  ofType,
  openSea,
  run,
  siteOf,
} from "../helpers/game";

const S = 30;

/** On the open sea with the wind blowing east, and these things fitted. */
function atSea(gear: Gear[], heading = 0, at = { x: 3000, y: 0 }): Game {
  const game = calmWind(openSea(gameAt(at, heading)));
  game.ship.gear = gear;
  return game;
}

describe("the quiet engine", () => {
  const { thrust } = FITTINGS.engine.effects;
  const top = HULLS.skiff.speed;

  it("pushes straight into the wind, by its share of top speed, once sails are set", () => {
    const [without, engine] = [atSea([], Math.PI), atSea(["engine"], Math.PI)];
    for (const game of [without, engine]) run(game, 15 * S, [{ type: "sail", set: 2 }]);
    expect(without.ship.speed).toBeCloseTo(0, 1);
    expect(engine.ship.speed / (top * thrust)).toBeCloseTo(1, 1);
    run(engine, 30 * S, [{ type: "sail", set: 0 }]);
    expect(engine.ship.speed).toBeLessThan(1);
  });

  it("adds nothing to a better wind", () => {
    const [without, engine] = [atSea([]), atSea(["engine"])];
    for (const game of [without, engine]) run(game, 15 * S, [{ type: "sail", set: 2 }]);
    expect(engine.ship.speed).toBeCloseTo(without.ship.speed);
    expect(without.ship.speed).toBeGreaterThan(top * thrust);
  });

  it("is known to the pilot, who otherwise wouldn't try sailing into the wind", () => {
    /** How far off a course straight upwind the pilot steers, in radians. */
    const off = (thrust: number) => {
      const game = atSea([], Math.PI, { x: 0, y: 0 });
      const sailor = sailorOf(game);
      const course = courseTo({ ...sailor, how: { ...sailor.how, thrust } }, { x: -3000, y: 0 });
      return Math.abs(wrap(course - Math.PI));
    };
    expect(off(0)).toBeGreaterThan(0.7);
    expect(off(0.95)).toBeCloseTo(0);
  });

  it("brings a ship back from a little farther out than the wind would", () => {
    const game = atSea([]);
    const returns = (share: number, gear: Gear[]) => {
      Object.assign(game.ship, { x: DISC.radius * share, y: 0, gear });
      // Turn the wind so that it blows for the rim just here.
      const { wind } = game.world;
      wind.heading -= windAt(wind, game.ship, 0).to;
      return canReturn(game);
    };
    let share = 0.6;
    while (returns(share, [])) share += 0.001;
    expect(returns(share, ["engine"])).toBe(true);
    expect(returns(0.99, ["engine"])).toBe(false);
  });
});

describe("the other anchor", () => {
  const { anchor } = FITTINGS.hook.effects;
  /** The first place along the x axis where the current runs at this many times an anchor's limit. */
  const whereCurrentIs = (times: number) => {
    for (let x = 0; x < DISC.radius; x += 10) {
      const c = currentAt({ slack: 1 }, { x, y: 0 });
      if (Math.hypot(c.x, c.y) > CURRENT.anchorLimit * times) return { x, y: 0 };
    }
    throw new Error("no such current");
  };
  const drop = (times: number, gear: Gear[]) =>
    ofType(
      run(atSea(gear, 0, whereCurrentIs(times)), 1, [{ type: "anchor", down: true }]),
      "anchor-dragged",
    ).length === 0;

  it("holds in a current that others drag in, up to a point", () => {
    expect(drop(0.95, [])).toBe(true);
    expect(drop(1.05, [])).toBe(false);
    expect(drop(anchor * 0.98, ["hook"])).toBe(true);
    expect(drop(anchor * 1.05, ["hook"])).toBe(false);
  });

  it("counts when the player is told how things stand with the rim", () => {
    const at = whereCurrentIs(1.05);
    const risk = (gear: Gear[]) => {
      const game = atSea(gear, 0, at);
      Object.assign(game.ship, { kind: "leviathan", hands: 5 });
      expect(canReturn(game)).toBe(false);
      return edgeRisk(game);
    };
    expect(risk([])).toBe("lost");
    expect(risk(["hook"])).toBe("stuck");
  });

  it("puts off the warning before a drift out to where nothing else holds", () => {
    const risk = (gear: Gear[], times: number) => {
      const game = atSea(gear, 0, whereCurrentIs(times));
      // The wind is for home, so the anchor is all there is to worry about.
      const { wind } = game.world;
      wind.heading += Math.PI - windAt(wind, game.ship, 0).to;
      return edgeRisk(game);
    };
    let times = 0.5;
    while (risk([], times) === "none") times += 0.02;
    expect(times).toBeLessThan(1);
    expect(risk([], times)).toBe("near");
    expect(risk(["hook"], times)).toBe("none");
  });
});

describe("the patient pump", () => {
  const { mends } = FITTINGS.pump.effects;
  const DAY = ticksIn(1);
  const later = (hull: number, days: number, where = atSea(["pump"])) => {
    where.ship.hull = hull;
    run(where, days * DAY);
    return where.ship.hull;
  };

  it("mends so much a day at sea, as far as a patch would, and no further", () => {
    expect(later(HULL.holed, 0.25)).toBeCloseTo(HULL.holed + mends / 4, 5);
    expect(later(HULL.patch.upTo - 1, 0.25)).toBe(HULL.patch.upTo);
  });

  it("leaves a hull alone that is better than that", () => {
    for (const hull of [HULL.patch.upTo, HULL.patch.upTo + 0.5, 83, 100])
      expect(later(hull, 0.05)).toBe(hull);
  });

  it("keeps some of the water out", () => {
    const days = 0.1;
    const lost = (HULL.leak / 60) * 240 * days;
    expect(later(30, days)).toBeCloseTo(30 - lost + mends * days, 5);
  });

  it("does nothing in port, or if there isn't one", () => {
    const game = atSea(["pump"]);
    anchorHome(game);
    expect(later(40, 0.1, game)).toBe(40);
    expect(later(40, 0.1, atSea([]))).toBe(40);
  });
});

describe("the loud lamp", () => {
  const { pirates, unease } = FITTINGS.lamp.effects;

  it("keeps pirates from giving chase until they are nearer", () => {
    const mood = (off: number, gear: Gear[], before: "sailing" | "chasing" = "sailing") => {
      const game = atSea(["muskets", ...gear]);
      const boat = addBoat(game, "pirate", {
        x: game.ship.x + off,
        y: 0,
        kind: "cutter",
        hands: 9,
      });
      boat.mood = before;
      run(game, TRAFFIC.think + 1);
      return boat.mood;
    };
    expect(mood(TRAFFIC.chase - 60, [])).toBe("chasing");
    expect(mood(TRAFFIC.chase - 60, ["lamp"])).toBe("sailing");
    expect(mood(TRAFFIC.chase * pirates - 60, ["lamp"])).toBe("chasing");
    // And they lose interest sooner.
    expect(mood(TRAFFIC.shake - 60, [], "chasing")).toBe("chasing");
    expect(mood(TRAFFIC.shake - 60, ["lamp"], "chasing")).toBe("sailing");
  });

  it("makes sites take notice sooner", () => {
    const noticed = (gear: Gear[]) => {
      const game = gameAt({ x: 0, y: 0 });
      const site = siteOf(game, "wreck");
      anchorAt(game, site);
      Object.assign(site, { stock: 9, unease: 0 });
      game.ship.gear = gear;
      game.work = { site: site.id, progress: 0.999 };
      run(game, 1);
      return site.unease;
    };
    expect(noticed([])).toBeGreaterThan(0);
    expect(noticed(["lamp"])).toBeCloseTo(noticed([]) * unease);
  });
});

it("the spare hands sail a ship that is short of a few", () => {
  const speed = (hands: number, gear: Gear[]) => {
    const game = atSea(gear);
    Object.assign(game.ship, { kind: "brig", hands });
    return handlingOf(game).speed;
  };
  const few = Math.round(HULLS.brig.minHands * FITTINGS.hands.effects.needs);
  expect(speed(few, ["hands"])).toBe(speed(HULLS.brig.minHands, []));
  expect(speed(few, [])).toBeLessThan(speed(HULLS.brig.minHands, []));
});

describe("finding gadgets", () => {
  const RINGS = ["easy", "middling", "hard"] as const;

  /** What one load brings up, over and over with different luck, from a site this uneasy. */
  function dig(game: Game, ring: (typeof RINGS)[number], unease: number, tries: number): Gear[] {
    const { regions, sites } = game.world;
    const site = sites.find(
      (s) => s.kind === "wreck" && bandOrHub(seaOf(regions, s.region)) === ring,
    );
    if (!site) throw new Error(`no wreck in the ${ring} ring`);
    anchorAt(game, site);
    const start = structuredClone({ gear: game.ship.gear, locker: game.locker });
    const found: Gear[] = [];
    for (let i = 0; i < tries; i++) {
      Object.assign(site, { stock: 50, max: 50, unease, shutUntil: null });
      Object.assign(game, { trades: [], locker: [...start.locker] });
      Object.assign(game.ship, { gear: [...start.gear], hold: noGoods() });
      Object.assign(game, { rng: { s: i * 7919 }, work: { site: site.id, progress: 0.999 } });
      for (const { gear } of ofType(run(game, 1), "found-gadget")) {
        found.push(gear);
        const all = [...game.ship.gear, ...game.locker];
        expect(all).toHaveLength(start.gear.length + start.locker.length + 1);
      }
    }
    return found;
  }
  const planet = () => gameAt({ x: 0, y: 0 }, 0, "wrecks");

  it.each(RINGS)("as often as it says, from a wreck you have been warned about: %s", (ring) => {
    const one = 1 / UNEASE.patience[ring];
    const risky = dig(planet(), ring, UNEASE.uneasy + one + 0.01, 800);
    expect(risky.length / 800).toBeGreaterThan(GADGETS.wreck[ring] * 0.5);
    expect(risky.length / 800).toBeLessThan(GADGETS.wreck[ring] * 1.6);
    for (const gear of risky) expect(GADGET_IDS).toContain(gear);
    // Not with the loads that are safe.
    expect(dig(planet(), ring, UNEASE.uneasy + one - 0.01, 400)).toEqual([]);
  });

  const deep = UNEASE.uneasy + 0.2;

  it("only in wrecks", () => {
    const game = planet();
    for (const site of game.world.sites)
      if (bandOrHub(seaOf(game.world.regions, site.region)) === "hard") site.kind = "fish";
    const site = game.world.sites.find(
      (s) => bandOrHub(seaOf(game.world.regions, s.region)) === "hard",
    );
    if (!site) throw new Error("no sites");
    anchorAt(game, site);
    for (let i = 0; i < 300; i++) {
      Object.assign(site, { stock: 50, max: 50, unease: deep, shutUntil: null });
      Object.assign(game.ship, { hold: noGoods() });
      Object.assign(game, { trades: [], rng: { s: i * 7919 } });
      game.work = { site: site.id, progress: 0.999 };
      expect(ofType(run(game, 1), "found-gadget")).toEqual([]);
    }
  });

  it("into a free slot, or the locker if there is none", () => {
    const [free, full] = [planet(), planet()];
    full.ship.gear = ["scales"];
    for (const game of [free, full]) {
      const site = game.world.sites.find((s) => s.kind === "wreck");
      if (!site) throw new Error("no wreck");
      anchorAt(game, site);
      const before = game.ship.gear.length;
      for (let i = 0; i < 400; i++) {
        if (game.ship.gear.length + game.locker.length > before) break;
        Object.assign(site, { stock: 50, max: 50, unease: deep, shutUntil: null });
        Object.assign(game.ship, { hold: noGoods() });
        Object.assign(game, { trades: [], rng: { s: i * 7919 } });
        game.work = { site: site.id, progress: 0.999 };
        run(game, 1);
      }
      expect(findFault(game)).toBeNull();
    }
    expect([free.ship.gear.length, free.locker.length]).toEqual([1, 0]);
    expect([full.ship.gear.length, full.locker.length]).toEqual([1, 1]);
  });

  it("never one the player has already, wherever it is", () => {
    const game = planet();
    const [last, aboard, ...rest] = GADGET_IDS;
    game.ship.gear = [aboard as Gear];
    layUp(game, "leviathan", { gear: rest.slice(0, 3) });
    game.locker = rest.slice(3);
    const found = dig(game, "hard", deep, 200);
    expect(new Set(found)).toEqual(new Set([last]));
    game.locker.push(last as Gear);
    expect(dig(game, "hard", deep, 200)).toEqual([]);
  });
});
