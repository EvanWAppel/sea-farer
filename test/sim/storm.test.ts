import { describe, expect, it } from "vitest";
import { sceneOf } from "../../src/app/replay";
import { TRAFFIC } from "../../src/content/boats";
import { DRIVE_IDS, DRIVES, type DriveId } from "../../src/content/drives";
import { HULLS } from "../../src/content/hulls";
import { LEVELS } from "../../src/content/levels";
import { CREWED } from "../../src/content/standing";
import { HULL, TICKS_PER_SECOND } from "../../src/content/tuning";
import { STORM, SYSTEM } from "../../src/content/weather";
import { noGoods } from "../../src/sim/cargo";
import { handlingIn } from "../../src/sim/company";
import { secondsLeft } from "../../src/sim/drives";
import { isInTrouble } from "../../src/sim/events";
import { xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { currentAt, windAt } from "../../src/sim/fields";
import { type Game, handlingOf, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { loseShip } from "../../src/sim/loss";
import { aheadOf, feltAt, type Overhead, weatherAt } from "../../src/sim/sky";
import { type GameEvent, ticksIn } from "../../src/sim/state";
import { comesIn, passStorms, stormBy, stormOn, tollOf, watchSky } from "../../src/sim/storm";
import { alongside, command } from "../helpers/captains";
import { homeBorder } from "../helpers/deeps";
import { addBoat, joinBattle } from "../helpers/fight";
import { calmWind, gameAt, ofType, openSea, runOn } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const inside = (strength: number, force = 1): Overhead => ({ cloud: force, strength, force });
const ENGINES: DriveId[] = ["steam", "diesel", "nuclear"];
/** What an overhead does to a ship under way with this to drive it. */
const toll = (drive: DriveId, over: Overhead, some = {}) =>
  tollOf({ drive, anchored: false, sail: 2, ...some }, over);

/** Out at sea in the middle of the planet, sailing east with the wind behind. */
function atSea(some: Partial<Game["ship"]> = {}): Game {
  const game = calmWind(openSea(gameAt({ x: 0, y: 2000 })));
  Object.assign(game.ship, { sail: 2, speed: 100, ...some });
  return Object.assign(game, { nextEvent: 1e9 });
}
/** Seconds of time passing, with the storm going along with the ship. */
function weathered(game: Game, seconds: number) {
  const events = [];
  for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) {
    for (const s of game.sky.systems) Object.assign(s, { x: game.ship.x, y: game.ship.y });
    events.push(...step(game, []));
  }
  return events;
}
const costOf = (game: Game, seconds: number) => {
  const { hull, rig } = game.ship;
  weathered(game, seconds);
  return { hull: hull - game.ship.hull, rig: rig - game.ship.rig };
};

describe("what weather does, by what drives a ship", () => {
  it.each(DRIVE_IDS)("is nothing at anchor, or under cloud: %s", (drive) => {
    const nothing = { speed: 1, burns: 1, rig: 0, hull: 0 };
    for (const strength of [1, 2, 3])
      expect(toll(drive, inside(strength), { anchored: true, sail: 0 })).toEqual(nothing);
    expect(toll(drive, { cloud: 1, strength: 0, force: 0 })).toEqual(nothing);
  });

  it("rips sails, worse in a stronger one, and slows nobody down", () => {
    const [weak, middling, worst] = [1, 2, 3].map((n) => toll("sail", inside(n)));
    expect(weak).toEqual({ speed: 1, burns: 1, rig: 0.5, hull: 0 });
    expect(middling).toMatchObject({ speed: 1, rig: 1.2, hull: 0 });
    expect(worst).toMatchObject({ speed: 1, rig: 2.5, hull: STORM.batters[2] });
  });

  it("takes a third as much of sails that are taken in", () => {
    const furled = toll("sail", inside(2), { sail: 0 });
    expect(furled.rig).toBeCloseTo(0.4);
  });

  it("stops a solar boat, and hurts it only at its strongest", () => {
    for (const n of [1, 2, 3]) expect(toll("solar", inside(n))).toMatchObject({ speed: 0, rig: 0 });
    expect(toll("solar", inside(1, 0.01)).speed).toBe(0);
    expect([1, 2, 3].map((n) => toll("solar", inside(n)).hull)).toEqual([0, 0, 0.7]);
  });

  it.each(ENGINES)("slows an engine down and makes it thirsty: %s", (drive) => {
    const tolls = [1, 2, 3].map((n) => toll(drive, inside(n)));
    expect(tolls.map((t) => t.speed)).toEqual([0.75, 0.55, 0.45]);
    expect(tolls.map((t) => t.burns)).toEqual([1.5, 1.5, 1.5]);
    expect(tolls.map((t) => t.hull)).toEqual([0, 0, 0.7]);
    expect(tolls.map((t) => t.rig)).toEqual([0, 0, 0]);
  });

  it("is less at the edge", () => {
    expect(toll("sail", inside(3, 0.5)).rig).toBeCloseTo(1.25);
    expect(toll("steam", inside(2, 0.5))).toMatchObject({ speed: 0.775, burns: 1.25 });
  });
});

describe("a storm over the player's ship", () => {
  it("does nothing to it at anchor", () => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    addWeather(game, { strength: 3 });
    expect(costOf(game, 20)).toEqual({ hull: 0, rig: 0 });
  });

  it("takes that much a second off the sails, and the hull only at its strongest", () => {
    for (const [strength, rips] of [0.5, 1.2, 2.5].entries()) {
      const game = atSea();
      addWeather(game, { strength: strength + 1 });
      const { hull, rig } = costOf(game, 10);
      expect(rig).toBeCloseTo(rips * 10);
      expect(hull).toBeCloseTo((STORM.batters[strength] ?? 0) * 10);
    }
  });

  it("does less to a tougher ship", () => {
    const game = atSea({ kind: "sloop", hands: 8 });
    addWeather(game, { strength: 3 });
    const { hull, rig } = costOf(game, 10);
    expect(rig).toBeCloseTo(25 / HULLS.sloop.tough);
    expect(hull).toBeCloseTo(7 / HULLS.sloop.tough);
  });

  it("does half as much to storm canvas", () => {
    const game = atSea({ gear: ["storm"] });
    addWeather(game);
    expect(costOf(game, 10).rig).toBeCloseTo(6);
  });

  it("goes by what is aboard that is good or bad for a hull", () => {
    const game = atSea({ gear: ["strakes"] });
    addWeather(game, { strength: 3 });
    expect(costOf(game, 10).hull).toBeCloseTo(4.9);
  });

  it("leaves enough of the hull to do something about", () => {
    const game = atSea({ hull: STORM.spares + 1 });
    addWeather(game, { strength: 3 });
    weathered(game, 4);
    // What the sea takes through a hole is another matter.
    const leaked = (HULL.leak / 60) * 4;
    expect(game.ship.hull).toBeGreaterThan(STORM.spares - leaked - 0.01);
    expect(game.sky.took?.hull).toBeGreaterThan(0.5);
    expect(game.sky.took?.hull).toBeLessThanOrEqual(1);
    game.ship.hull = 5;
    const { took } = game.sky;
    const had = took?.hull;
    weathered(game, 1);
    expect(took?.hull).toBe(had);
  });

  it("says so once when it has holed the hull, however long it goes on", () => {
    const game = atSea({ hull: HULL.holed + 1 });
    addWeather(game, { strength: 3 });
    expect(ofType(weathered(game, 1), "holed")).toEqual([]);
    expect(ofType(weathered(game, 1), "holed")).toHaveLength(1);
    expect(ofType(weathered(game, 20), "holed")).toEqual([]);
    const already = atSea({ hull: HULL.holed - 1 });
    addWeather(already, { strength: 3 });
    expect(ofType(weathered(already, 5), "holed")).toEqual([]);
  });

  it("can't take more of the sails than there is", () => {
    const game = atSea({ rig: 3 });
    addWeather(game, { strength: 3 });
    weathered(game, 5);
    expect(game.ship.rig).toBe(0);
    expect(game.sky.took?.rig).toBeCloseTo(3);
  });

  it("doesn't slow a sailing boat by itself", () => {
    const game = atSea();
    const before = handlingOf(game);
    addWeather(game, { strength: 3 });
    expect(handlingOf(game)).toEqual(before);
  });

  it.each(ENGINES)(
    "leaves an engine that much of its speed, and burns its fuel faster: %s",
    (drive) => {
      const hold = noGoods({ coal: 4, oil: 4, provisions: 5 });
      const [calm, stormy] = [atSea({ drive, hold }), atSea({ drive, hold: { ...hold } })];
      addWeather(stormy);
      expect(handlingOf(stormy).thrust).toBeCloseTo(handlingOf(calm).thrust * 0.55);
      for (const game of [calm, stormy]) weathered(game, 15);
      expect(stormy.ship.speed / calm.ship.speed).toBeCloseTo(0.55, 1);
      expect(stormy.ship.rig).toBe(100);
      if (!DRIVES[drive].burns) return;
      const burned = (game: Game) =>
        4 - (secondsLeft(game.ship) as number) / DRIVES.steam.burns.lasts;
      const usual = burned(calm);
      if (drive === "steam") expect(burned(stormy)).toBeCloseTo(usual * 1.5);
      expect(secondsLeft(stormy.ship)).toBeLessThan(secondsLeft(calm.ship) as number);
    },
  );

  it("stops a solar boat where it is, and nobody rows it either", () => {
    const game = atSea({ drive: "solar", charge: 1, speed: 0 });
    addWeather(game, { strength: 1 });
    expect(handlingOf(game).thrust).toBe(0);
    weathered(game, 5);
    expect(game.ship.speed).toBe(0);
    // Nor with a flat battery, when there would be rowing in any other weather.
    game.ship.charge = 0;
    expect(handlingOf(game).thrust).toBe(0);
    game.sky.systems = [];
    expect(handlingOf(game).thrust).toBeGreaterThan(0);
  });

  it("never sinks a sound skiff that anchors when it is warned", () => {
    for (const strength of [1, 2, 3]) {
      const game = atSea();
      addWeather(game, { strength, x: game.ship.x + 3300, reach: 1500 });
      let warned = false;
      for (let i = 0; i < 300 * TICKS_PER_SECOND; i++) {
        const events = step(game, warned ? [{ type: "anchor", down: true }] : []);
        warned ||= ofType(events, "storm-coming").length > 0;
      }
      expect(warned).toBe(true);
      expect([game.ship.hull, game.ship.rig, game.losses]).toEqual([100, 100, 0]);
    }
  });
});

describe("what is learnt from a storm", () => {
  /** What the player and the crew have learnt from the sky alone, once it has gone from overhead. */
  const learnt = (game: Game, ride: () => void) => {
    const [xp, crew] = [game.xp, game.ship.xp];
    const from = { x: game.ship.x, y: game.ship.y };
    const sailed = { xp: 0, crew: 0 };
    ride();
    for (const s of game.sky.systems) Object.assign(s, { x: game.ship.x + 9000 });
    step(game, []);
    const miles = dist(from, game.ship) / LEVELS.mile;
    sailed.xp = miles * LEVELS.earns.sailed;
    sailed.crew = miles * CREWED.earns.sailed;
    return { xp: game.xp - xp - sailed.xp, crew: game.ship.xp - crew - sailed.crew };
  };
  const { teaches } = STORM;

  it.each([1, 2, 3])("goes by how strong it was: %i", (strength) => {
    const game = atSea();
    addWeather(game, { strength });
    const { xp, crew } = learnt(game, () => weathered(game, teaches + 1));
    expect(xp).toBeCloseTo(LEVELS.earns.weathered * strength, 2);
    expect(crew).toBeCloseTo(CREWED.earns.weathered * strength, 2);
  });

  it.each(DRIVE_IDS)("is learnt whatever drives the ship, even stopped dead by it: %s", (drive) => {
    const game = atSea({ drive, charge: 1 });
    game.world.slack = 0;
    game.ship.hold.coal = 9;
    game.ship.hold.oil = 9;
    addWeather(game, { strength: 2 });
    const { xp, crew } = learnt(game, () => weathered(game, teaches + 1));
    expect(xp).toBeCloseTo(2 * LEVELS.earns.weathered, 2);
    expect(crew).toBeCloseTo(2 * CREWED.earns.weathered, 2);
  });

  it("is only learnt on coming out of it", () => {
    const game = atSea();
    addWeather(game);
    const before = game.xp;
    weathered(game, teaches + 5);
    expect(game.xp - before).toBeLessThan(LEVELS.earns.weathered);
    game.nextEvent = game.tick;
    expect(findFault(game)).toBeNull();
  });

  it("is nothing for crossing its edge, or for sitting it out at anchor", () => {
    const brief = atSea();
    addWeather(brief);
    expect(learnt(brief, () => weathered(brief, teaches - 1)).xp).toBeCloseTo(0, 2);
    const still = atSea({ anchored: true, sail: 0, speed: 0 });
    addWeather(still);
    expect(learnt(still, () => weathered(still, 3 * teaches))).toEqual({ xp: 0, crew: 0 });
  });

  it("takes that long to the tick, and is learnt on the tick that it goes from overhead", () => {
    const enough = teaches * TICKS_PER_SECOND;
    const xpAfter = (ridden: number) => {
      const game = atSea({ anchored: true, sail: 0, speed: 0 });
      const storm = addWeather(game, { strength: 1, ridden });
      step(game, []);
      expect([storm.ridden, game.ship.xp]).toEqual([ridden, 0]);
      storm.x += 9000;
      step(game, []);
      return game.ship.xp;
    };
    expect(xpAfter(enough - 1)).toBe(0);
    expect(xpAfter(enough)).toBe(CREWED.earns.weathered);
    // One tick under way is one tick of it.
    const game = atSea();
    const storm = addWeather(game, { strength: 1 });
    step(game, []);
    expect(storm.ridden).toBe(1);
  });

  it("is still learnt by somebody who drops anchor before it has gone over", () => {
    const game = atSea();
    addWeather(game);
    const { xp, crew } = learnt(game, () => {
      weathered(game, teaches + 1);
      Object.assign(game.ship, { anchored: true, sail: 0, speed: 0 });
      weathered(game, 1);
    });
    expect(xp).toBeCloseTo(2 * LEVELS.earns.weathered, 2);
    expect(crew).toBeCloseTo(2 * CREWED.earns.weathered, 2);
  });

  it("is nothing under a cloud, however long", () => {
    const game = atSea();
    const cloud = addWeather(game, { kind: "cloud", strength: 1 });
    const { xp, crew } = learnt(game, () => weathered(game, teaches + 5));
    expect(xp).toBeCloseTo(0, 2);
    expect(crew).toBeCloseTo(0, 2);
    expect(cloud.ridden).toBe(0);
  });

  it("is learnt once from each, however often the ship goes in and out of them", () => {
    const game = atSea();
    const one = addWeather(game, { strength: 1 });
    const { xp } = learnt(game, () => weathered(game, teaches + 1));
    expect(xp).toBeCloseTo(LEVELS.earns.weathered, 2);
    expect(one.ridden).toBeNull();
    expect(learnt(game, () => weathered(game, 2 * teaches)).xp).toBeCloseTo(0, 2);
    // Another one in between doesn't make the first one new again.
    addWeather(game, { strength: 1 });
    expect(learnt(game, () => weathered(game, teaches + 1)).xp).toBeCloseTo(xp, 2);
    expect(learnt(game, () => weathered(game, 2 * teaches)).xp).toBeCloseTo(0, 2);
    game.nextEvent = game.tick;
    expect(findFault(game)).toBeNull();
  });

  it("is learnt as well from one that blows itself out overhead", () => {
    const game = atSea();
    const { x, y } = game.ship;
    const storm = addWeather(game, { until: game.tick + ticksIn(SYSTEM.gathers) });
    const { xp } = game;
    // Not on its very middle, where no ship stays for long.
    while (game.sky.systems.includes(storm)) {
      Object.assign(storm, { x: game.ship.x + 100, y: game.ship.y });
      step(game, []);
    }
    const sailed = (dist({ x, y }, game.ship) / LEVELS.mile) * LEVELS.earns.sailed;
    expect(game.xp - xp - sailed).toBeCloseTo(2 * LEVELS.earns.weathered, 2);
  });

  it("adds up over several goes at the same one, until there is enough", () => {
    const game = atSea();
    addWeather(game, { strength: 1 });
    const half = () => learnt(game, () => weathered(game, 0.6 * teaches)).xp;
    expect(half()).toBeCloseTo(0, 2);
    expect(half()).toBeCloseTo(LEVELS.earns.weathered, 2);
  });

  it("can be what reaches a level, and says so", () => {
    const game = atSea();
    addWeather(game);
    weathered(game, teaches + 1);
    game.xp = xpFor(2) - 1;
    for (const s of game.sky.systems) Object.assign(s, { x: game.ship.x + 9000 });
    expect(ofType(step(game, []), "level")).toEqual([{ type: "level", level: 2 }]);
  });

  it("goes down with the ship", () => {
    const game = atSea();
    const storm = addWeather(game);
    weathered(game, teaches + 1);
    loseShip(game, "lost-over-rim");
    expect([storm.ridden, game.ship.xp]).toEqual([0, 0]);
    const { xp } = game;
    step(game, []);
    expect(game.xp).toBe(xp);
  });
});

describe("a storm over somebody else", () => {
  /** Somebody under way beside the player, who is at anchor, both under it for so many seconds. */
  const under = (strength: number, seconds: number, some = {}) => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    const boat = addBoat(game, "trader", { y: game.ship.y + 500, ...some });
    addWeather(game, { strength, reach: 6000 });
    const { hull, rig } = boat.ship;
    for (let i = 0; i < seconds * TICKS_PER_SECOND; i++) {
      for (const s of game.sky.systems) Object.assign(s, { x: boat.ship.x, y: boat.ship.y });
      step(game, []);
    }
    return { game, boat, lost: { hull: hull - boat.ship.hull, rig: rig - boat.ship.rig } };
  };

  it("takes as much off them as it would off the player", () => {
    expect(under(2, 10).lost.rig).toBeCloseTo(12, 0);
    expect(under(2, 10, { anchored: true, sail: 0, speed: 0 }).lost).toEqual({ hull: 0, rig: 0 });
    expect(under(3, 10).lost.hull).toBeCloseTo(7, 0);
  });

  it("sinks exposed traffic and leaves a short-lived wreck, keeping permanent sites intact", () => {
    const { game, boat } = under(3, 150);
    expect(game.boats).not.toContain(boat);
    expect(boat.ship.hull).toBe(0);
    expect(game.wrecks.find((w) => w.id === boat.id)).toMatchObject({
      name: boat.name,
      x: boat.ship.x,
      y: boat.ship.y,
    });
    for (const wreck of game.wrecks) expect(game.boats.some((b) => b.id === wreck.id)).toBe(false);
    const sites = game.world.sites.filter((s) => s.kind === "wreck").length;
    game.tick = Math.max(...game.wrecks.map((w) => w.until));
    step(game, []);
    expect(game.wrecks).toEqual([]);
    expect(game.world.sites.filter((s) => s.kind === "wreck")).toHaveLength(sites);
    expect(boat.ship.rig).toBeGreaterThanOrEqual(TRAFFIC.worn);
    expect(boat.ship.rig).toBeLessThan(TRAFFIC.worn + 1);
    // Somebody who came with worse keeps what they have.
    expect(under(3, 5, { rig: 20 }).boat.ship.rig).toBe(20);
  });

  it("slows their engines, and stops their solar boats, even in company", () => {
    const push = (drive: DriveId, strength: number | null, some = {}) => {
      const game = atSea();
      const boat = Object.assign(addBoat(game, "patrol", { drive }), some);
      if (strength) addWeather(game, { strength });
      return handlingIn(game, boat, false);
    };
    expect(push("steam", 2).thrust).toBeCloseTo(push("steam", null).thrust * 0.55);
    expect(push("solar", 1).thrust).toBe(0);
    expect(push("sail", 3)).toEqual(push("sail", null));
  });

  it("stops a captain's solar boat that is with the player, who sails on", () => {
    const game = atSea();
    const boat = alongside(game, command(game, { drive: "solar" }));
    expect(handlingIn(game, boat, false).speed).toBeGreaterThan(0);
    addWeather(game);
    expect(handlingIn(game, boat, false)).toMatchObject({ speed: 0, thrust: 0 });
  });

  it("wears a captain's own ship, and not only the boat it is seen as", () => {
    const game = atSea();
    const captain = command(game);
    const boat = alongside(game, captain);
    addWeather(game, { reach: 6000 });
    weathered(game, 10);
    expect(captain.ship.rig).toBeLessThan(95);
    expect(captain.ship.rig).toBeGreaterThan(85);
    expect(boat.ship.rig).toBeCloseTo(captain.ship.rig, 5);
  });

  it("does nothing while a fight is on, which is fought with what it left", () => {
    const { game, boat } = under(3, 10);
    const { rig, hull } = boat.ship;
    game.ship.anchored = false;
    joinBattle(game, boat);
    const { tick } = game;
    for (let i = 0; i < 60; i++) step(game, []);
    expect([game.tick, boat.ship.rig, boat.ship.hull]).toEqual([tick, rig, hull]);
    expect(sceneOf(game).fighters[1]).toMatchObject({ rig, hull });
  });
});

describe("what the player is told of it", () => {
  /** The ship at anchor, and a storm that goes east over it. */
  const waiting = (some = {}) => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    addWeather(game, { x: game.ship.x - 2700, y: game.ship.y - 500, reach: 1200, ...some });
    return game;
  };

  it("is that it's coming, then that it's here, then that it has gone, once each", () => {
    const game = waiting();
    const events = runOn(game, 200 * TICKS_PER_SECOND);
    const storms = events.filter((e) => e.type.startsWith("storm"));
    expect(storms.map((e) => e.type)).toEqual(["storm-coming", "storm-here", "storm-over"]);
    expect(storms[0]).toMatchObject({ strength: 2 });
    expect(Math.abs((storms[0] as { from: number }).from)).toBeCloseTo(Math.PI, 0);
    expect(storms[2]).toEqual({ type: "storm-over", rig: 0, hull: 0 });
    expect([game.sky.took, stormOn(game)]).toEqual([null, null]);
  });

  it("comes in time to do something", () => {
    const game = waiting();
    let [warned, here] = [0, 0];
    for (let i = 0; !here && i < 200 * TICKS_PER_SECOND; i++)
      for (const { type } of step(game, [])) {
        if (type === "storm-coming") warned = i;
        if (type === "storm-here") here = i;
      }
    const seconds = (here - warned) / TICKS_PER_SECOND;
    expect(seconds).toBeGreaterThan(STORM.warning - 3);
    expect(seconds).toBeLessThan(STORM.warning + 3);
  });

  it("is nothing of one that goes by, nor of cloud", () => {
    const by = waiting({ y: 2000 + 2500 });
    const cloud = waiting({ kind: "cloud", strength: 1 });
    for (const game of [by, cloud])
      expect(runOn(game, 200 * TICKS_PER_SECOND).filter((e) => e.type.startsWith("storm"))).toEqual(
        [],
      );
  });

  it("goes by the ship's own course as well", () => {
    const game = atSea();
    const storm = addWeather(game, { x: game.ship.x + 3000, reach: 1500 });
    // It is ahead, and going the same way more slowly.
    expect(comesIn(game, storm, 60)).toBeGreaterThan(0);
    game.ship.heading = Math.PI;
    expect(comesIn(game, storm, 60)).toBeNull();
    Object.assign(game.ship, { heading: 0, anchored: true, speed: 0 });
    expect(comesIn(game, storm, 60)).toBeNull();
  });

  it("is said once, however the ship turns, anchors and sets off again before it", () => {
    const game = atSea();
    const storm = addWeather(game, { x: game.ship.x + 3000, reach: 1500 });
    const chase = () => Math.atan2(storm.y - game.ship.y, storm.x - game.ship.x);
    const warned = (events: GameEvent[]) => ofType(events, "storm-coming").length;
    expect(warned(runOn(game, 60))).toBe(1);
    for (let i = 0; i < 4; i++) {
      Object.assign(game.ship, { anchored: true, speed: 0 });
      expect(warned(runOn(game, 60))).toBe(0);
      // Sailing after it was the only way to meet it.
      expect([storm.told, stormOn(game), stormBy(game)]).toEqual([true, null, storm]);
      Object.assign(game.ship, { anchored: false, sail: 2, speed: 100, heading: chase() });
      expect(warned(runOn(game, 60))).toBe(0);
      expect(stormOn(game)).toBe(storm);
    }
    // It really has left, and is back.
    storm.x = game.ship.x + storm.reach + STORM.leaves * 3;
    expect(warned(runOn(game, 30))).toBe(0);
    expect([storm.told, stormBy(game)]).toEqual([false, null]);
    storm.x = game.ship.x + 2000;
    expect(warned(runOn(game, 30))).toBe(1);
  });

  it("goes by the current too, for a ship under way, and not for one at anchor", () => {
    const at = (some: object) => {
      const game = calmWind(openSea(gameAt({ x: 36000, y: 0 })));
      game.world.wind.heading -= windAt(game.world.wind, game.ship, 0).to;
      Object.assign(game.ship, { sail: 0, speed: 0, ...some });
      return { game, storm: addWeather(game, { x: 34400, y: 0 }) };
    };
    const [adrift, still] = [at({ anchored: false }), at({ anchored: true })];
    const pull = currentAt(adrift.game.world, adrift.game.ship).x;
    expect(Math.abs(pull)).toBeGreaterThan(4);
    // Whatever the current does, only the storm moves for somebody at anchor.
    const there = comesIn(still.game, still.storm, 90);
    still.game.world.slack = 0;
    expect(comesIn(still.game, still.storm, 90)).toBe(there);
    still.game.world.slack = 1;
    const [a, b] = [adrift, still].map((g) => comesIn(g.game, g.storm, 900) ?? 900);
    expect(Math.abs((a as number) - (b as number))).toBeGreaterThan(1);
  });

  it("counts on one that is only gathering to grow", () => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    game.tick = ticksIn(1);
    const storm = addWeather(game, { x: -300, since: game.tick, until: game.tick + ticksIn(2) });
    // There is nothing of it yet, and by the time it is here there will be.
    expect(feltAt(storm, storm, game.tick)).toBe(0);
    expect(comesIn(game, storm, STORM.warning)).not.toBeNull();
  });

  it("goes on being on its way for a while after there would be no warning of it", () => {
    const game = atSea();
    game.world.slack = 0;
    // Straight after it, so fast that it is well off and still soon reached.
    const storm = addWeather(game, { told: true });
    const seconds = (STORM.forgets + STORM.warning) / 2;
    const gap = STORM.leaves + 500;
    Object.assign(storm, { x: game.ship.x + storm.reach + gap, y: game.ship.y });
    game.world.wind.heading -= aheadOf(game, storm).to;
    const { to, pace } = aheadOf(game, storm);
    Object.assign(game.ship, { heading: to, speed: gap / seconds + pace });
    expect(comesIn(game, storm, STORM.warning)).toBeNull();
    watchSky(game);
    expect([storm.told, stormOn(game)]).toEqual([true, storm]);
  });

  it("reports storm-over on reaching home with the storm still alongside", () => {
    const game = gameAt({ x: 0, y: 0 });
    const { at } = homeBorder(game);
    Object.assign(game.ship, at(50));
    addWeather(game);
    expect(passStorms(game).map((e) => e.type)).toContain("storm-here");
    const { took } = game.sky;
    Object.assign(game.ship, at(-50));
    expect(passStorms(game)).toEqual([{ type: "storm-over", ...took }]);
  });

  it("isn't put off saying that it has gone by a cloud", () => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    const storm = addWeather(game);
    addWeather(game, { kind: "cloud", strength: 1 });
    step(game, []);
    storm.x = game.ship.x + storm.reach + STORM.clears * 2;
    expect(step(game, []).map((e) => e.type)).toEqual(["storm-over"]);
  });

  it("is what it does to the boat, the first time it does it", () => {
    const game = atSea();
    addWeather(game, { strength: 3 });
    const types = weathered(game, 5).map((e) => e.type);
    expect(types.filter((t) => t.startsWith("storm"))).toEqual([
      "storm-here",
      "storm-rips",
      "storm-hurts",
    ]);
    const { took } = game.sky;
    expect(took?.rig).toBeCloseTo(12.5);
    game.sky.systems = [];
    const [over] = ofType(step(game, []), "storm-over");
    expect(over?.rig).toBeCloseTo(12.5);
  });

  it("isn't that it has gone, while its edge is still beside the ship", () => {
    const game = atSea({ anchored: true, sail: 0, speed: 0 });
    const storm = addWeather(game);
    step(game, []);
    storm.x = game.ship.x + storm.reach + STORM.clears / 2;
    expect(weatherAt(game, game.ship).strength).toBe(0);
    expect(step(game, [])).toEqual([]);
    storm.x += STORM.clears;
    expect(step(game, []).map((e) => e.type)).toEqual(["storm-over"]);
  });

  it("is about the worst of those overhead, or else the nearest of those on their way", () => {
    const game = atSea();
    const far = addWeather(game, { x: 2600, told: true });
    const near = addWeather(game, { x: 2500, told: true });
    addWeather(game, { x: 2000 });
    expect(stormOn(game)).toBe(near);
    addWeather(game, { strength: 1 });
    const worst = addWeather(game, { strength: 3 });
    expect(stormOn(game)).toBe(worst);
    expect(far.told).toBe(true);
  });

  it("starts again with another ship", () => {
    const game = atSea();
    addWeather(game);
    weathered(game, 1);
    loseShip(game, "lost-over-rim");
    expect(game.sky.took).toBeNull();
  });
});

it("nothing else happens by itself to somebody sailing into a storm", () => {
  const game = atSea();
  expect(isInTrouble(game)).toBe(false);
  addWeather(game, { x: game.ship.x + 2500, told: true });
  expect(isInTrouble(game)).toBe(true);
  Object.assign(game.ship, { anchored: true, sail: 0, speed: 0 });
  expect(isInTrouble(game)).toBe(false);
});
