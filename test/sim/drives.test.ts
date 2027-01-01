import { describe, expect, it } from "vitest";
import { BATTERY, DRIVE_IDS, DRIVES, DRIVING, type DriveId } from "../../src/content/drives";
import type { Goods } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { A as AFTERGLOW, SEA } from "../../src/content/seas/afterglow";
import {
  DAY_SECONDS,
  DAYLIGHT,
  FULL_HOLD,
  HELM,
  HULL,
  RIG,
  TICKS_PER_SECOND,
} from "../../src/content/tuning";
import { capacity } from "../../src/sim/cargo";
import { sailDays } from "../../src/sim/convoy";
import { paceNow, secondsLeft, supplyOf } from "../../src/sim/drives";
import type { Game } from "../../src/sim/game";
import { TAU, wrap } from "../../src/sim/geometry";
import { handlingFor, handlingOf, windOver } from "../../src/sim/handling";
import { courseTo, sailorOf } from "../../src/sim/pilot";
import type { Sail } from "../../src/sim/sailing";
import { lightAt } from "../../src/sim/sky";
import { ticksIn } from "../../src/sim/state";
import { effectsAboard } from "../../src/sim/trades";
import type { Island, Region } from "../../src/sim/world";
import { command } from "../helpers/captains";
import { addBoat } from "../helpers/fight";
import { fresh } from "../helpers/fresh";
import { calmWind, gameAt, ofType, openSea, run } from "../helpers/game";
import { addWeather } from "../helpers/weather";

const ENGINES = ["steam", "solar", "diesel", "nuclear"] as const satisfies readonly DriveId[];
const TOP = HULLS.skiff.speed;

const emptySea = fresh(() => calmWind(openSea(gameAt({ x: 0, y: 1500 }))));

/** At sea with nothing in the way and nothing aboard but what a test says, driven by this. */
function driven(drive: DriveId, hold: Partial<Goods> = {}, heading = 0): Game {
  const game = emptySea();
  game.ship.heading = heading;
  for (const good of Object.keys(game.ship.hold)) game.ship.hold[good as keyof Goods] = 0;
  Object.assign(game.ship.hold, hold);
  Object.assign(game.ship, { drive, charge: 1, sail: 2 });
  game.tick = noon;
  return game;
}

const dayTicks = DAY_SECONDS * TICKS_PER_SECOND;
const noon = Math.round((DAYLIGHT / 2) * dayTicks);
const dusk = Math.ceil(DAYLIGHT * dayTicks);
const FUEL = { steam: { coal: 5 }, solar: {}, diesel: { oil: 5 }, nuclear: {} } as const;

/** Start from rest at a constant crew speed so the ship never coasts on its earlier thrust. */
function nuclearCrew(game: Game) {
  expect(handlingOf(game).thrust).toBe(DRIVES.nuclear.pace);
  game.ship.sail = 0;
  run(game, AFTERGLOW.exposure * TICKS_PER_SECOND);
  expect(game.seas[SEA]?.facts.sick).toBe(game.called);
  expect(handlingOf(game).thrust).toBe(DRIVES.nuclear.pace * AFTERGLOW.sickness);
  game.ship.sail = 2;
}

/** Straight into the wind there is there. */
const upwind = (() => {
  const game = driven("sail");
  return windOver(game, game.ship).to + Math.PI;
})();

/** Seconds until something is so, stopping short of a day. */
function secondsUntil(game: Game, isSo: () => boolean): number {
  for (let t = 0; t < dayTicks; t++) {
    if (isSo()) return t / TICKS_PER_SECOND;
    // Nobody is there to be hungry, and nowhere is too far.
    Object.assign(game.ship, { x: 0, y: 1500, meal: 0, hungry: false });
    run(game, 1);
  }
  throw new Error("it never was");
}

describe("an engine", () => {
  it.each(ENGINES)("goes as fast whichever way the wind blows: %s", (drive) => {
    const speeds = Array.from({ length: 8 }, (_, i) => {
      const game = driven(drive, FUEL[drive], (i / 8) * TAU);
      if (drive === "nuclear") nuclearCrew(game);
      run(game, 20 * TICKS_PER_SECOND);
      return game.ship.speed;
    });
    // Its load is burned as it goes, so not quite to the last decimal.
    const [first = 0] = speeds;
    for (const speed of speeds) expect(speed / first).toBeCloseTo(1, 6);
    const laden = 1 - (FULL_HOLD * 5) / HULLS.skiff.hold;
    // The nuclear crew has caught scrap-sickness by now, even in open water.
    const top = TOP * DRIVES[drive].pace * (drive === "nuclear" ? AFTERGLOW.sickness : 1);
    expect(speeds[0]).toBeGreaterThan(top * laden * 0.98);
    expect(speeds[0]).toBeLessThanOrEqual(top);
  });

  it("is slower than the best wind and faster than a poor one, steam and solar both", () => {
    /** So many degrees off straight into the wind. */
    const under = (degrees: number) => {
      const game = driven("sail", {}, upwind + (degrees * Math.PI) / 180);
      run(game, 20 * TICKS_PER_SECOND);
      return game.ship.speed / TOP;
    };
    expect(under(180)).toBeGreaterThan(DRIVES.steam.pace);
    expect(under(60)).toBeLessThan(DRIVES.solar.pace);
    expect(under(0)).toBeLessThan(0.01);
    expect(DRIVES.solar.pace).toBeLessThan(DRIVES.steam.pace);
    expect(DRIVES.steam.pace).toBeLessThan(DRIVES.diesel.pace);
    expect(DRIVES.diesel.pace).toBeLessThan(DRIVES.nuclear.pace);
  });

  it.each(ENGINES)("is slowed by whatever slows sails, and by as much: %s", (drive) => {
    const push = (change: Partial<Game["ship"]>, by: DriveId = drive) => {
      // Give both ships equal cargo weight. Steam and diesel carry their fuel in a separate bunker.
      const { ship } = driven(
        by,
        (drive === "steam" || drive === "diesel") && by === "sail" ? {} : FUEL[drive],
      );
      const how = handlingFor(Object.assign(ship, change), false);
      return Math.max(how.speed, how.thrust);
    };
    const sound = push({});
    for (const change of [
      { rig: RIG.max / 2 },
      { hull: HULL.holed - 1 },
      { hungry: true },
      { kind: "cutter", hands: 2 },
      { hold: { ...driven(drive).ship.hold, ore: 10 } },
    ] as const) {
      expect(push(change), JSON.stringify(change)).toBeLessThan(sound);
      const [with1, without] = [push(change, "sail"), push({}, "sail")];
      if (!("kind" in change)) expect(push(change) / sound).toBeCloseTo(with1 / without, 9);
    }
  });

  it("gets a captain there in as long as its pace says", () => {
    const game = driven("sail");
    const captain = command(game);
    const hub = game.world.regions.find((r) => r.ring === "hub") as Region;
    game.world.islands.push({ ...(game.world.islands[0] as Island), id: 999, x: hub.x, y: hub.y });
    const days = (drive: DriveId) => {
      captain.ship.drive = drive;
      return sailDays(game, captain, 999);
    };
    expect(days("steam") / days("diesel")).toBeCloseTo(DRIVES.diesel.pace / DRIVES.steam.pace, 6);
  });

  it("goes stopped, half and full ahead by the same helm", () => {
    const at = (sail: Sail) => {
      const game = driven("nuclear");
      nuclearCrew(game);
      game.ship.sail = sail;
      run(game, 30 * TICKS_PER_SECOND);
      return game.ship.speed / (TOP * AFTERGLOW.sickness);
    };
    expect(at(0)).toBe(0);
    expect(at(1)).toBeCloseTo(HELM.sails[1] as number, 3);
    expect(at(2)).toBeCloseTo(1, 3);
  });

  it("is steered straight at a place dead upwind, where sails have to tack", () => {
    const off = (drive: DriveId) => {
      const game = driven(drive, { coal: 5 }, upwind);
      const { x, y } = game.ship;
      const to = { x: x + 6000 * Math.cos(upwind), y: y + 6000 * Math.sin(upwind) };
      return Math.abs(wrap(courseTo(sailorOf(game), to) - upwind));
    };
    expect(off("steam")).toBeLessThan(0.15);
    expect(off("sail")).toBeGreaterThan(0.6);
  });
});

describe("fuel", () => {
  const lasts = DRIVES.steam.burns.lasts;

  it("is burned a unit at a time out of the hold, by how hard the engine works", () => {
    const game = driven("steam", { coal: 3 });
    run(game, 1);
    expect(game.ship.hold.coal).toBe(2);
    expect(game.ship.fire).toBeCloseTo(1, 2);
    run(game, Math.round(lasts * TICKS_PER_SECOND) - 10);
    expect(game.ship.hold.coal).toBe(2);
    run(game, 20);
    expect(game.ship.hold.coal).toBe(1);

    const half = driven("steam", { coal: 1 });
    half.ship.sail = 1;
    expect(secondsUntil(half, () => supplyOf(half.ship) === "out")).toBeCloseTo(
      lasts / (HELM.sails[1] as number),
      0,
    );
  });

  it("isn't burned at anchor, nor with the engine stopped, and none is lit", () => {
    const cold = driven("steam", { coal: 2 });
    cold.ship.sail = 0;
    run(cold, 200);
    expect([cold.ship.hold.coal, cold.ship.fire]).toEqual([2, 0]);
    const game = driven("steam", { coal: 2 });
    game.ship.fire = 0.5;
    game.ship.sail = 0;
    run(game, 200);
    Object.assign(game.ship, { anchored: true, speed: 0 });
    run(game, 200);
    expect([game.ship.hold.coal, game.ship.fire]).toEqual([2, 0.5]);
  });

  it("is timber once there is no coal, which goes half as far, and the crew says so", () => {
    const game = driven("steam", { coal: 1, timber: 2 });
    const events = run(game, 2);
    expect(ofType(events, "burning")).toEqual([{ type: "burning", good: "timber" }]);
    expect(game.ship.hold.timber).toBe(2);
    const all = secondsUntil(game, () => supplyOf(game.ship) === "out");
    expect(all).toBeCloseTo(lasts * 2, 0);
    // Coal goes first, wherever it came from.
    const both = driven("steam", { coal: 2, timber: 2 });
    expect(ofType(run(both, 2 * TICKS_PER_SECOND), "burning")).toEqual([]);
    expect(both.ship.hold).toMatchObject({ coal: 1, timber: 2 });
  });

  it("is oil and nothing else for diesel, and nothing at all for the rest", () => {
    const all = { coal: 3, timber: 3, oil: 1 };
    const game = driven("diesel", all);
    const spent = secondsUntil(game, () => supplyOf(game.ship) === "out");
    expect(spent).toBeCloseTo(DRIVES.diesel.burns.lasts, 0);
    expect(game.ship.hold).toMatchObject({ coal: 3, timber: 3, oil: 0 });
    for (const drive of ["sail", "solar", "nuclear"] as const) {
      const other = driven(drive, all);
      run(other, 100 * TICKS_PER_SECOND);
      expect(other.ship.hold).toMatchObject(all);
      expect(other.ship.fire).toBe(0);
    }
  });

  it("goes faster in a bigger hull", () => {
    const spent = (kind: "skiff" | "sloop") => {
      const game = driven("steam", { coal: 1 });
      Object.assign(game.ship, { kind, hands: 6 });
      return secondsUntil(game, () => supplyOf(game.ship) === "out");
    };
    expect(spent("skiff") / spent("sloop")).toBeCloseTo(HULLS.sloop.radius / HULLS.skiff.radius, 1);
    // And the gauge knows.
    const left = (kind: "skiff" | "sloop") =>
      secondsLeft({ ...driven("steam", { coal: 1 }).ship, kind }) ?? 0;
    expect(left("sloop")).toBeCloseTo(spent("sloop"), 0);
    expect(left("skiff")).toBeCloseTo(spent("skiff"), 0);
  });

  it("warns when it is low and when it is out, once each, and then they row", () => {
    const game = driven("steam", { coal: 3 });
    const events = run(game, 200 * TICKS_PER_SECOND);
    expect(ofType(events, "supply").map((e) => e.left)).toEqual(["low", "out"]);
    expect(secondsLeft(game.ship)).toBe(0);
    expect(game.ship.speed).toBeCloseTo(TOP * DRIVING.rowed, 1);
    // Nothing holds them back from that much, or somebody would be stranded.
    Object.assign(game.ship, { hull: HULL.holed, rig: 0, hungry: true });
    expect(handlingOf(game).thrust).toBe(DRIVING.rowed);
    // And a lump of coal is all it takes.
    game.ship.hold.coal = 1;
    run(game, 1);
    expect(handlingOf(game).thrust).toBeGreaterThan(DRIVING.rowed);
  });

  it("is seen to by whoever sails the others: only the player's own burns any", () => {
    const game = driven("sail");
    const boat = addBoat(game, "trader", { x: 300, y: 1500 });
    Object.assign(boat.ship, { drive: "steam", sail: 2 });
    boat.ship.hold.coal = 0;
    const how = handlingFor(boat.ship, false);
    expect(how.thrust).toBeGreaterThan(DRIVES.steam.pace * 0.7);
    const { fire, hold } = structuredClone(boat.ship);
    run(game, 60);
    expect(boat.ship.fire).toBe(fire);
    expect(boat.ship.hold.coal).toBe(hold.coal);
  });
});

describe("a push from something strange aboard", () => {
  it("is as good to a ship with an engine, if the engine has less to give", () => {
    const { ship } = driven("steam");
    const push = (thrust: number, pace: number) =>
      handlingFor(ship, false, { ...effectsAboard(ship), thrust }, pace).thrust;
    expect(push(0.5, 0)).toBe(0.5);
    expect(push(0.5, 0.9)).toBeGreaterThan(0.8);
  });
});

it("a storm somewhere else is only felt there", () => {
  const game = driven("steam", { coal: 5 });
  const there = { x: 5000, y: 1500 };
  const clear = handlingOf(game, there).thrust;
  addWeather(game, { ...there, strength: 3 });
  expect(handlingOf(game, there).thrust).toBeLessThan(clear * 0.6);
  expect(handlingOf(game).thrust).toBeGreaterThan(clear * 0.9);
});

describe("a battery", () => {
  it("runs down more slowly when it is weak, as it gives less", () => {
    const spent = (charge: number) => {
      const game = driven("solar");
      Object.assign(game, { tick: dusk });
      game.ship.charge = charge;
      run(game, 30);
      return charge - game.ship.charge;
    };
    expect(spent(BATTERY.weak / 2) / spent(0.9)).toBeCloseTo(0.5, 1);
  });

  it("lasts about five hours of the dark at full ahead, slowing as it gives out", () => {
    const game = driven("solar");
    game.tick = dusk;
    const hours = (seconds: number) => (seconds / DAY_SECONDS) * 24;
    const weak = secondsUntil(game, () => supplyOf(game.ship) === "low");
    expect(hours(weak)).toBeGreaterThan(3.5);
    expect(paceNow(game.ship)).toBeCloseTo(DRIVES.solar.pace, 2);
    expect(hours(secondsLeft({ ...game.ship, charge: 1 }) ?? 0)).toBeCloseTo(5, 5);
    game.ship.charge = BATTERY.weak / 2;
    expect(paceNow(game.ship)).toBeCloseTo(DRIVES.solar.pace / 2, 6);
    const rest = secondsUntil(game, () => supplyOf(game.ship) === "out");
    expect(hours(weak + rest)).toBeLessThan(7);
    expect(paceNow(game.ship)).toBe(0);
    expect(handlingOf(game).thrust).toBe(DRIVING.rowed);
  });

  it("goes on filling at noon with the engine flat out, and at anchor whenever it is light", () => {
    const game = driven("solar");
    game.ship.charge = 0.5;
    run(game, 10 * TICKS_PER_SECOND);
    expect(game.ship.charge).toBeGreaterThan(0.5);
    // Early in the day it doesn't keep up, unless she is lying still.
    const early = (sail: Sail) => {
      const morning = driven("solar");
      Object.assign(morning.ship, { charge: 0.5, sail });
      morning.tick = Math.round(0.04 * dayTicks);
      run(morning, 5 * TICKS_PER_SECOND);
      return morning.ship.charge;
    };
    expect(early(2)).toBeLessThan(0.5);
    expect(early(0)).toBeGreaterThan(0.5);
    // Never more than full, and nothing at all at night.
    game.ship.charge = 1;
    run(game, 60);
    expect(game.ship.charge).toBe(1);
    Object.assign(game, { tick: dusk });
    Object.assign(game.ship, { charge: 0.5, sail: 0, anchored: true });
    run(game, 60);
    expect(game.ship.charge).toBe(0.5);
  });

  it("warns once when it is weak and once when it is flat, however the light comes and goes", () => {
    const game = driven("solar");
    Object.assign(game.ship, { charge: 0.3 });
    game.tick = dusk;
    const left: string[] = [];
    // Through the night, and into the first of the light.
    for (let t = 0; t < 0.42 * dayTicks; t++) {
      Object.assign(game.ship, { x: 0, y: 1500, meal: 0, hungry: false });
      left.push(...ofType(run(game, 1), "supply").map((e) => e.left));
    }
    expect(left).toEqual(["low", "out"]);
    // The sun gets her going again by itself.
    secondsUntil(game, () => paceNow(game.ship) > DRIVES.solar.pace / 2);
  });

  it("has more light at noon than in the morning, and none after dark", () => {
    const at = (share: number) => {
      const game = driven("solar");
      game.tick = ticksIn(3 + share);
      return lightAt(game, game.ship);
    };
    expect(at(DAYLIGHT / 2)).toBeCloseTo(1, 6);
    expect(at(DAYLIGHT / 10)).toBeLessThan(at(DAYLIGHT / 4));
    expect(at(DAYLIGHT / 10)).toBeGreaterThan(0);
    expect([at(DAYLIGHT), at(0.8), at(0.99)]).toEqual([0, 0, 0]);
  });
});

describe("every drive", () => {
  it("has room for a skiff to carry a day's fuel and still have most of its hold", () => {
    for (const id of DRIVE_IDS) {
      const { burns } = DRIVES[id];
      if (burns) expect(DAY_SECONDS / burns.lasts).toBeLessThan(capacity(driven(id)) / 5);
    }
  });
});
