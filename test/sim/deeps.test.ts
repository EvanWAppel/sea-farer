import { describe, expect, it } from "vitest";
import { HULLS, type HullId } from "../../src/content/hulls";
import { DISC, HULL, RADIUS, TICKS_PER_SECOND, TOO_DEEP } from "../../src/content/tuning";
import { keepCompany } from "../../src/sim/boats";
import { barToOrder } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import {
  canGetTo,
  crossingTo,
  depthAhead,
  depthHere,
  depthRisk,
  tooDeepAt,
  wearOf,
} from "../../src/sim/deeps";
import {
  bandsPast,
  canReach,
  depthAt,
  draftBetween,
  draftOf,
  type Outline,
  watersOf,
} from "../../src/sim/depths";
import { windAt } from "../../src/sim/fields";
import { type Game, type GameEvent, newGame, obey, step } from "../../src/sim/game";
import { dist, polar, TAU, type Vec } from "../../src/sim/geometry";
import { handlingOf } from "../../src/sim/handling";
import { loseShip } from "../../src/sim/loss";
import { canReturn, sailToward } from "../../src/sim/pilot";
import { isShut } from "../../src/sim/port";
import { strike } from "../../src/sim/trades";
import { accessOf } from "../../src/sim/waterway";
import { islandById } from "../../src/sim/world";
import { command } from "../helpers/captains";
import { pastEdge } from "../helpers/deeps";
import { addBoat } from "../helpers/fight";
import { calmWind, clearTheSky, noPowers, ofType, openSea, run } from "../helpers/game";
import { hold } from "../helpers/holdings";
import { addWeather } from "../helpers/weather";

const S = TICKS_PER_SECOND;

/** Deep water on the hub side of the ocean still goes by draft. */
function innerDeep() {
  const game = pastEdge(300);
  Object.assign(game.ship, { x: 7000, y: 0 });
  expect(depthHere(game)).toBe("deep");
  return game;
}
describe("water too deep for the ship", () => {
  it("is known by its bands", () => {
    const game = pastEdge(200);
    expect(depthHere(game)).toBe("deep");
    expect(tooDeepAt(game)).toBe(1);
    game.ship.kind = "sloop";
    expect(tooDeepAt(game)).toBe(0);
    const rim = polar(0, RADIUS.deep + 4000);
    expect(tooDeepAt(game, rim)).toBe(1);
    game.ship.kind = "cutter";
    expect(tooDeepAt(game, rim)).toBe(2);
    game.ship.kind = "frigate";
    expect(tooDeepAt(game, rim)).toBe(0);
  });

  it("slows it, and by more the deeper it is", () => {
    const game = innerDeep();
    const inShallows = handlingOf(game, islandById(game.world, game.home)).speed;
    expect(handlingOf(game).speed).toBeCloseTo(inShallows * TOO_DEEP.speed[1]);
    game.ship.kind = "sloop";
    game.ship.hands = HULLS.sloop.minHands;
    expect(handlingOf(game).speed).toBeCloseTo(
      handlingOf(game, islandById(game.world, game.home)).speed,
    );
  });

  it("slows an engine as well, and a storm slows it again", () => {
    // Establish the fair-weather thrust before adding the storm.
    const game = clearTheSky(innerDeep());
    Object.assign(game.ship, { drive: "steam", hold: noGoods({ coal: 4 }) });
    const inShallows = handlingOf(game, islandById(game.world, game.home)).thrust;
    expect(inShallows).toBeGreaterThan(0);
    const deep = inShallows * TOO_DEEP.speed[1];
    expect(handlingOf(game).thrust).toBeCloseTo(deep);
    addWeather(game, { strength: 2 });
    expect(handlingOf(game).thrust).toBeCloseTo(deep * 0.55);
  });

  it("wears the hull steadily, less at anchor, and the same for any distance whatever sails it", () => {
    const game = innerDeep();
    const was = game.ship.hull;
    run(game, 4 * S);
    expect(was - game.ship.hull).toBeCloseTo(4 * TOO_DEEP.wears[1], 1);
    const [under, held] = [false, true].map((anchored) => wearOf({ kind: "skiff", anchored }, 1));
    expect(held).toBeCloseTo((under as number) * TOO_DEEP.anchored);
    expect(held).toBeGreaterThan(0);
    expect(held).toBeLessThan((under as number) / 2);
    for (const kind of ["skiff", "cutter"] as const)
      expect(wearOf({ kind, anchored: false }, 1) / HULLS[kind].speed).toBeCloseTo(
        TOO_DEEP.wears[1] / HULLS.skiff.speed,
      );
    expect(wearOf({ kind: "skiff", anchored: false }, 0)).toBe(0);
  });

  it.each([
    [1200, true],
    [2600, false],
  ])("lets a sound ship cross %d units on the best of winds: %s", (far, survives) => {
    for (const kind of ["skiff", "cutter"] as const) {
      const speed = HULLS[kind].speed * TOO_DEEP.speed[1];
      const left = HULL.max - (far / speed) * wearOf({ kind, anchored: false }, 1);
      expect(left > 0, `${kind}: ${left}`).toBe(survives);
      if (survives) expect(left).toBeLessThan(HULL.max * 0.65);
    }
  });

  it("can't be patched in, or it could be crossed one plank at a time", () => {
    const game = pastEdge(300);
    Object.assign(game.ship, { hull: 30, speed: 0, anchored: true });
    game.ship.hold.timber = 10;
    expect(step(game, [{ type: "patch" }])).toContainEqual({ type: "refused", why: "too-deep" });
    game.ship.kind = "sloop";
    expect(ofType(step(game, [{ type: "patch" }]), "refused")).toEqual([]);
  });

  it("sinks it in the end, by that name, and they wash up where a skiff can get home from", () => {
    const game = innerDeep();
    game.ship.hull = 2;
    const events = run(game, 2 * S);
    expect(ofType(events, "foundered")).toHaveLength(1);
    expect(ofType(events, "sunk")).toEqual([]);
    expect(game.losses).toBe(1);
    expect(depthHere(game)).toBe("shallow");
  });
});

describe("what is said of it", () => {
  it("is a warning ahead of it, once, then that it is too deep, and that it is over", () => {
    const game = pastEdge(-560);
    game.ship.speed = 0;
    const events: string[] = [];
    const isAbout = (type: string) => type.startsWith("deep") || type === "too-deep";
    for (let i = 0; i < 25 * S && depthHere(game) === "shallow"; i++)
      events.push(...step(game, [{ type: "sail", set: 2 }]).map((e) => e.type));
    expect(events.filter(isAbout)).toEqual(["deep-ahead", "too-deep"]);
    expect(depthRisk(game)).toBe("in");
    // Between the warning and the edge there is time to do something about it.
    const between = events.lastIndexOf("too-deep") - events.indexOf("deep-ahead");
    expect(between).toBeGreaterThan(-1);
    const home = islandById(game.world, game.home);
    const back: string[] = [];
    for (let i = 0; i < 40 * S && depthHere(game) !== "shallow"; i++)
      back.push(...step(game, sailToward(game, home)).map((e) => e.type));
    expect(back.filter(isAbout)).toEqual(["deep-left"]);
  });

  it("is nothing at all for a ship that is made for it", () => {
    const game = pastEdge(-300, "sloop");
    expect(run(game, 20 * S).map((e) => e.type)).not.toContain("deep-ahead");
    expect(depthHere(game)).toBe("deep");
    expect(depthRisk(game)).toBe("none");
    expect(game.ship.hull).toBe(HULL.max);
  });
});

describe("the warning", () => {
  const isWarned = (kind: HullId, by: number) => {
    const game = pastEdge(by, kind);
    const shelf = watersOf(game.world).shelves[0] as Outline;
    Object.assign(game.ship, { x: (shelf.coast[0] as number) + by, y: 0, heading: 0 });
    game.ship.speed = HULLS[kind].speed;
    return depthRisk(game) === "ahead";
  };

  it("comes as many seconds ahead whatever the hull, so farther off for a faster one", () => {
    const reach = (kind: HullId) => HULLS[kind].speed * TOO_DEEP.warning;
    expect(reach("cutter")).toBeGreaterThan(reach("skiff"));
    for (const kind of ["skiff", "cutter"] as const) {
      expect(isWarned(kind, 10 - reach(kind))).toBe(true);
      expect(isWarned(kind, -10 - reach(kind))).toBe(false);
    }
  });

  it("is of deep water on the way as well, with shallows past it", () => {
    const game = newGame("depths-0");
    const { world, ship } = game;
    const home = islandById(world, game.home);
    const shelf = watersOf(world).shelves.find((s) => s.region === home.region) as Outline;
    // A narrow notch in the shelf. Cross its tip one third of the way through the warning.
    shelf.coast[0] = shelf.reach - 200;
    shelf.coast[1] = shelf.coast[shelf.coast.length - 1] = shelf.reach;
    const heading = TAU / 4;
    Object.assign(ship, {
      x: shelf.x + shelf.coast[0] + 1,
      y: shelf.y - 20,
      heading,
      anchored: false,
    });
    ship.speed = 60;
    const past = polar(heading, ship.speed * TOO_DEEP.warning);
    expect(depthAt(world, { x: ship.x + past.x, y: ship.y + past.y })).toBe("shallow");
    expect(depthHere(game)).toBe("shallow");
    expect([depthRisk(game), depthAhead(game)]).toEqual(["ahead", "deep"]);
  });

  it("is followed by word of the hull when that is nearly gone, once", () => {
    const game = innerDeep();
    game.ship.hull = HULL.holed + 1;
    const events = run(game, 3 * S);
    expect(ofType(events, "holed")).toHaveLength(1);
    expect(game.ship.hull).toBeLessThan(HULL.holed);
  });
});

describe("the rim, for a ship out of its depth", () => {
  /** How far out a skiff can still get back from, with the wind blowing straight at the rim. */
  function limit(game: Game): number {
    const { wind } = calmWind(game).world;
    for (let share = 0.6; share < 1; share += 0.005) {
      // Where there is deep water, not some cluster's shallows, on this planet.
      const at = polar(2, DISC.radius - 16800 * (1 - share));
      wind.heading -= windAt(wind, at, 0).to;
      if (!canReturn(game, at)) return share;
    }
    return 1;
  }

  it("is past the point of no return sooner, as it is slower", () => {
    // With no land there are no depths.
    const usual = limit(openSea(newGame("limit")));
    expect(limit(newGame("limit"))).toBeLessThan(usual - 0.02);
  });
});

describe("deliveries", () => {
  it("are to somewhere the ship can get to", () => {
    for (let i = 0; i < 20; i++) {
      const game = newGame(`parcel-${i}`);
      for (let tries = 0; tries < 200 && !game.trades.some((t) => t.to !== null); tries++) {
        game.trades = [];
        strike(game, "easy");
      }
      const to = game.trades.find((t) => t.to !== null)?.to;
      expect(to).toBeDefined();
      const place = islandById(game.world, to as number);
      expect(canReach(game.world, game.ship, place, "shallow")).toBe(true);
    }
  });
});

describe("what others tell the player of", () => {
  const inRegion = (game: Game, id: number) => islandById(game.world, id).region;
  const homeRegion = (game: Game) => inRegion(game, game.home);
  /** What a trader alongside says, a good many times over, each time as if for the first. */
  function told(game: Game): GameEvent[] {
    const boat = addBoat(game, "trader", { x: game.ship.x + 60, y: game.ship.y });
    return Array.from({ length: 60 }, (_, s) => {
      const asked = structuredClone(game);
      asked.rng = { s };
      asked.meeting = { boat: boat.id, by: "you", toll: null, talked: false, demanded: false };
      return obey(asked, { type: "talk" })[0] as GameEvent;
    });
  }
  /** Beside home in a skiff, with everything here charted but these. */
  function beside(...unseen: number[]) {
    const game = newGame("told");
    const home = homeRegion(game);
    for (const island of game.world.islands)
      if (island.region === home) island.seen = !unseen.includes(island.id);
    const { x, y, reach } = islandById(game.world, game.home);
    Object.assign(game.ship, { x: x + reach + 150, y, anchored: false });
    game.boats = [];
    return { game, home };
  }

  it("is an island the ship can get to, for as long as there is one, near or not", () => {
    const { game, home } = beside();
    const far = game.world.islands
      .filter((i) => i.region === home && i.id !== game.home)
      .sort((a, b) => dist(b, game.ship) - dist(a, game.ship))[0]?.id as number;
    islandById(game.world, far).seen = false;
    // Nothing on it, and it still comes before one across deep water with a harbour.
    game.world.ports = game.world.ports.filter((p) => p.island !== far);
    game.world.sites = game.world.sites.filter((s) => s.island !== far);
    for (const event of told(game)) expect(event).toEqual({ type: "rumour", island: far });
  });

  it("is one across deep water when that is all there is, and they know what it takes", () => {
    const { game, home } = beside();
    const all = told(game);
    expect(ofType(all, "rumour")).toHaveLength(all.length);
    for (const { island } of ofType(all, "rumour")) {
      expect(inRegion(game, island)).not.toBe(home);
      const land = islandById(game.world, island);
      expect(canGetTo(game, land)).toBe(false);
      const ocean = draftBetween(game.world, game.ship, land) === "ocean";
      const needed = crossingTo(game, land);
      expect(needed).toBe(ocean ? 0 : game.world.regions[land.region]?.difficulty);
      const kind = ocean ? "frigate" : needed === 1 ? "cutter" : "sloop";
      expect(canReach(game.world, game.ship, land, accessOf({ ...game.ship, kind }))).toBe(true);
    }
  });

  it("is news of a port it can get to, before any of one it can't", () => {
    const { game, home } = beside();
    const news = { what: "blight", good: "provisions", times: 2, until: 1e9 } as const;
    for (const port of game.world.ports) port.news = news;
    const heard = () => ofType(told(game), "gossip").flatMap((e) => (e.news ? [e.news] : []));
    expect(heard().length).toBeGreaterThan(10);
    for (const { island } of heard()) expect(inRegion(game, island)).toBe(home);
    for (const port of game.world.ports) if (inRegion(game, port.island) === home) delete port.news;
    expect(heard().length).toBeGreaterThan(10);
    for (const { island } of heard()) expect(inRegion(game, island)).not.toBe(home);
  });

  it("goes by where the ship could get to from home, when it is out of its depth", () => {
    const game = pastEdge(200);
    const home = islandById(game.world, game.home);
    expect(canGetTo(game, home)).toBe(true);
    const rim = game.world.regions.find((r) => r.ring === "deep") as Vec;
    expect(canGetTo(game, rim)).toBe(false);
    expect(crossingTo(game, rim)).toBe(0);
    // Nor is anything delivered to where it can't.
    for (let tries = 0; tries < 200; tries++) {
      game.trades = [];
      strike(game, "easy");
      for (const { to } of game.trades)
        if (to !== null) expect(canGetTo(game, islandById(game.world, to))).toBe(true);
    }
  });
});

describe("washing up", () => {
  it("is only ever at a place that a skiff can get home from", () => {
    for (let i = 0; i < 6; i++) {
      const game = newGame(`wash-${i}`);
      const { world } = game;
      for (const island of world.islands) island.seen = true;
      const home = islandById(world, game.home);
      const far = world.ports.map((p) => islandById(world, p.island));
      for (const at of far.filter((p) => !isShut(game, p.id)).slice(0, 12)) {
        Object.assign(game.ship, { x: at.x, y: at.y });
        loseShip(game);
        expect(canReach(world, game.ship, home, "shallow"), at.name).toBe(true);
      }
    }
  });
});

describe("washing up from a bigger ship", () => {
  it("still goes by what a skiff can sail, as that is what they get", () => {
    const game = newGame("wash-0");
    const { world, ship } = game;
    const home = islandById(world, game.home);
    const abroad = world.ports
      .map((p) => islandById(world, p.island))
      .find((i) => draftBetween(world, home, i) === "deep" && !isShut(game, i.id));
    if (!abroad) throw new Error("no port for a sloop");
    abroad.seen = true;
    Object.assign(ship, { kind: "sloop", x: abroad.x + abroad.reach + 60, y: abroad.y });
    loseShip(game);
    expect(game.ship.kind).toBe("skiff");
    expect(canReach(world, game.ship, home, "shallow")).toBe(true);
  });
});

describe("everybody else", () => {
  /** Every boat that turns up round the player over a while. */
  function met(kind: HullId, at: (game: Game) => Vec, seed: string) {
    const game = newGame(seed);
    Object.assign(game.ship, { kind, hands: HULLS[kind].minHands, ...at(game), anchored: false });
    const seen: { at: Vec; kind: HullId; bound: Vec | null }[] = [];
    for (let i = 0; i < 60; i++) {
      game.boats = [];
      keepCompany(game);
      for (const { ship, bound, fleet } of game.boats)
        if (fleet === undefined)
          seen.push({ at: { x: ship.x, y: ship.y }, kind: ship.kind, bound });
    }
    return { game, seen };
  }

  it("turns up where the player can get to, in a ship that can get to the player", () => {
    let boats = 0;
    for (const seed of ["met-1", "met-2"]) {
      const { game, seen } = met("skiff", (g) => islandById(g.world, g.home), seed);
      for (const boat of seen) {
        boats++;
        expect(draftBetween(game.world, boat.at, game.ship)).toBe("shallow");
        if (boat.bound)
          expect(canReach(game.world, boat.at, boat.bound, HULLS[boat.kind].draft)).toBe(true);
      }
    }
    expect(boats).toBeGreaterThan(20);
  });

  it("is big enough for deep water when that is where the player is", () => {
    const { game, seen } = met("sloop", (g) => pastEdge(500, "sloop", g.seed).ship, "met-3");
    expect(depthHere(game)).toBe("deep");
    expect(seen.length).toBeGreaterThan(20);
    for (const boat of seen) {
      const between = draftBetween(game.world, boat.at, game.ship);
      expect(bandsPast(between, HULLS[boat.kind].draft), boat.kind).toBe(0);
    }
  });

  it("stays out of water too deep for it, whatever it is about", () => {
    const game = newGame("met-4");
    game.nextEvent = Number.MAX_SAFE_INTEGER;
    let [looks, strays] = [0, 0];
    for (let i = 0; i < 240 * S; i++) {
      game.meeting = null;
      step(game, []);
      if (i % S !== 0) continue;
      for (const { ship, fleet } of game.boats) {
        if (fleet !== undefined) continue;
        looks++;
        if (bandsPast(depthAt(game.world, ship), draftOf(ship)) > 0) strays++;
      }
    }
    expect(looks).toBeGreaterThan(300);
    expect(strays / looks).toBeLessThan(0.02);
  });
});

describe("the pilot", () => {
  it("keeps a skiff in the shallows all the way round to the far side of a cluster", () => {
    for (const seed of ["pilot-a", "pilot-b", "pilot-c"]) {
      const game = newGame(seed);
      noPowers(game);
      Object.assign(game.world, { hazards: [], relics: [] });
      const { world } = game;
      const home = islandById(world, game.home);
      const far = world.islands
        .filter((i) => i.region === home.region && i.id !== home.id)
        .sort(
          (a, b) => Math.hypot(b.x - home.x, b.y - home.y) - Math.hypot(a.x - home.x, a.y - home.y),
        );
      const to = far[0] as (typeof far)[number];
      game.ship.anchored = false;
      let deepest = 0;
      let [there, i] = [false, 0];
      for (; i < 240 * S && !there; i++) {
        game.boats = [];
        game.meeting = null;
        game.nextEvent = game.tick + 1000;
        step(game, i % 10 === 0 ? sailToward(game, to) : []);
        deepest = Math.max(deepest, tooDeepAt(game));
        there = Math.hypot(game.ship.x - to.x, game.ship.y - to.y) < to.reach + 200;
      }
      expect(there, seed).toBe(true);
      expect(deepest, seed).toBe(0);
    }
  });

  it("comes straight back out of water it shouldn't be in", () => {
    const game = pastEdge(300);
    const home = islandById(game.world, game.home);
    let seconds = 0;
    for (; depthHere(game) !== "shallow" && seconds < 60; seconds++)
      for (let i = 0; i < S; i++) step(game, i % 10 === 0 ? sailToward(game, home) : []);
    expect(seconds).toBeLessThan(25);
  });
});

describe("captains", () => {
  /** A captain at home, and an island of the player's across deep water. */
  function across(kind: HullId) {
    const game = newGame("captains-deep");
    noPowers(game);
    const home = islandById(game.world, game.home);
    const far = game.world.islands.find(
      (i) =>
        draftBetween(game.world, home, i) === "deep" &&
        game.world.regions[i.region]?.difficulty === 2,
    );
    if (!far) throw new Error("nothing across deep water");
    hold(game, far.id);
    const captain = command(game, { kind });
    return { game, captain, far };
  }

  it("aren't sent where their ship can't go, and are where it can", () => {
    const { game, captain, far } = across("skiff");
    const orders = [
      { kind: "supply", from: game.home, to: far.id },
      { kind: "patrol", region: far.region },
    ] as const;
    for (const order of orders) {
      expect(barToOrder(game, captain, order)).toBe("too-deep");
      captain.ship.kind = "cutter";
      expect(barToOrder(game, captain, order)).toBe(null);
      captain.ship.kind = "sloop";
      expect(barToOrder(game, captain, order)).toBe(null);
      captain.ship.kind = "skiff";
    }
    expect(barToOrder(game, captain, { kind: "escort" })).toBe(null);
  });

  it("turn for home when the player goes where they can't follow, and say so", () => {
    const { game, captain, far } = across("skiff");
    captain.order = { kind: "escort" };
    expect(ofType(run(game, S), "captain-idle")).toEqual([]);
    expect(captain.order).toEqual({ kind: "escort" });
    Object.assign(game.ship, { kind: "sloop", hands: 8, anchored: false });
    Object.assign(game.ship, { x: far.x + far.reach + 200, y: far.y });
    const events = run(game, S);
    expect(ofType(events, "captain-idle")).toEqual([
      { type: "captain-idle", id: captain.id, why: "deep" },
    ]);
    expect(captain.order).toBe(null);
  });
});

it("is shallow all over where there is nothing on the planet but home", () => {
  const { world } = openSea(newGame("empty"));
  for (let out = 0; out < 0.95; out += 0.05)
    for (let turn = 0; turn < 24; turn++)
      expect(depthAt(world, polar((turn / 24) * TAU, DISC.radius * out))).toBe("shallow");
});
