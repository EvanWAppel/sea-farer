import { describe, expect, it, vi } from "vitest";
import { CAPTAINS, HABITS } from "../../src/content/captains";
import { HULLS } from "../../src/content/hulls";
import { LEFT, POWERS, PURSE, REALM } from "../../src/content/powers";
import { DAY_SECONDS, SHELF } from "../../src/content/tuning";
import { captainWage } from "../../src/sim/captains";
import { nearestIsland, sailDays, setOut, whereabouts } from "../../src/sim/convoy";
import * as depths from "../../src/sim/depths";
import {
  callHome,
  guardedBy,
  isLastFree,
  landFleets,
  placeOf,
  priceOf,
  sendFleet,
  usualOn,
  wayTo,
} from "../../src/sim/fleets";
import type { Game } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { handlingFor } from "../../src/sim/handling";
import { domainOn, takeIsland } from "../../src/sim/holdings";
import { powerOf } from "../../src/sim/powers";
import { militiaOf } from "../../src/sim/raids";
import { bandOrHub, landOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import { land as landCaptain, mealsFor } from "../../src/sim/routes";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Fleet, ticksIn } from "../../src/sim/state";
import { command } from "../helpers/captains";
import { seaOf } from "../helpers/difficulty";
import { afloat, emptyRealm, give, islandsWith, war } from "../helpers/powers";
import { passFor } from "../helpers/routes";
import { hold } from "../helpers/upkeep";

const id = (islands: { id: number }[], n = 0) => (islands[n] as { id: number }).id;

/** The Bureau at one easy island and the Company at another, and nobody anywhere else. */
function pair() {
  const game = emptyRealm();
  const bare = islandsWith(game, "easy", false);
  const [ours, theirs, free] = [id(bare, 0), id(bare, 1), id(bare, 2)];
  give(game, "bureau", ours);
  give(game, "salvage", theirs, 4);
  return { game, ours, theirs, free };
}

/** Let everything at sea land, this many times over with different luck, and count what `test` says. */
function luck(game: Game, times: number, test: (after: Game) => boolean): number {
  let count = 0;
  for (let i = 0; i < times; i++) {
    const copy = structuredClone(game);
    copy.rng = seedRng(`luck ${i}`);
    copy.tick += 15;
    landFleets(copy);
    if (test(copy)) count++;
  }
  return count;
}

function land(game: Game) {
  game.tick += 15;
  return landFleets(game);
}

describe("the way a fleet goes", () => {
  it("takes the short way across the far bearing within a sea or inside the ocean", () => {
    const { game, ours, theirs } = pair();
    const a = landOf(game, ours);
    const b = landOf(game, theirs);
    const draft = { draft: "deep", fitness: 3 } as const;
    for (const y of [46500, 12000]) {
      Object.assign(a, { x: -1000, y });
      Object.assign(b, { x: 1000, y, region: y === 46500 ? a.region : a.region + 1 });
      expect(wayTo(game, a.id, b.id, draft)).toBeCloseTo(2000);
    }
  });

  it("arrives on the arc when the last tangent has zero length", () => {
    const { game, ours, theirs } = pair();
    Object.assign(landOf(game, ours), { x: 46500, y: 0 });
    const end = { x: 0, y: SHELF.ocean.outer };
    Object.assign(landOf(game, theirs), end);
    const trip = { from: ours, to: theirs, left: 0, lands: game.tick };
    expect(placeOf(game, trip, "deep")).toMatchObject(end);
  });

  it("plots a skiff between neighbouring islands without sounding the whole shelf again", () => {
    const game = emptyRealm();
    const home = landOf(game, game.home);
    const next = game.world.islands.find((i) => i.region === home.region && i.id !== home.id);
    if (!next) throw Error("missing neighbour");
    const sounding = vi.spyOn(depths, "isStraight");
    try {
      expect(wayTo(game, home.id, next.id, "shallow")).toBe(dist(home, next));
      expect(sounding).not.toHaveBeenCalled();
    } finally {
      sounding.mockRestore();
    }
  });

  it("keeps the saved arrival when the ocean route changes and refuses impossible times", () => {
    const game = emptyRealm();
    const far = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 6);
    if (!far) throw Error("no far shore");
    const c = command(game, { kind: "sloop" }, { order: null });
    setOut(game, c, far.id);
    if (!c.leg) throw Error("no voyage");
    const { left, lands } = c.leg;
    const saved = writeSave(game);
    for (const duration of [1, 3 * (lands - left), lands - left + 0.5]) {
      c.leg.lands = left + duration;
      expect(() => parseSave(writeSave(game))).toThrow(/captains/);
    }
    const { short } = SHELF.ocean;
    try {
      Object.assign(SHELF.ocean, { short: short + 20 });
      expect(ticksIn(sailDays(game, c, far.id, game.home))).not.toBe(lands - left);
      const opened = parseSave(saved);
      const aboard = opened.captains[0];
      if (!aboard) throw Error("no captain");
      expect(aboard.leg?.lands).toBe(lands);
      opened.tick = lands - 1;
      landCaptain(opened, aboard);
      expect(aboard.leg?.lands).toBe(lands);
      opened.tick = lands;
      expect(dist(whereabouts(opened, aboard), far)).toBeLessThan(1);
      landCaptain(opened, aboard);
      expect(aboard.leg).toBeNull();
    } finally {
      Object.assign(SHELF.ocean, { short });
    }
  });

  it("takes a fully fitted brig round the ocean and budgets the entire voyage", () => {
    const game = emptyRealm();
    const far = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 6);
    if (!far) throw Error("missing far shore");
    const c = command(game, { kind: "brig", drive: "diesel", gear: ["strakes"] });
    c.ship.hold.provisions = 100;
    const pace =
      HULLS.brig.speed * handlingFor(c.ship, false).thrust * CAPTAINS.pace * HABITS.early.pace;
    const direct = wayTo(game, game.home, far.id);
    const days = sailDays(game, c, far.id);
    expect(days).toBeCloseTo(wayTo(game, game.home, far.id, "deep") / (pace * DAY_SECONDS), 8);
    setOut(game, c, far.id);
    const voyage = structuredClone(game);
    const aboard = voyage.captains[0];
    if (!aboard) throw Error("missing captain");
    voyage.coin = 10000;
    const elapsed = Math.floor(days);
    expect(elapsed).toBeGreaterThan(direct / (pace * DAY_SECONDS));
    passFor(voyage, elapsed);
    expect(aboard.leg).not.toBeNull();
    expect(10000 - voyage.coin + aboard.owed).toBeCloseTo(elapsed * captainWage(c, c.ship));
    expect(c.ship.hold.provisions - aboard.ship.hold.provisions + aboard.ship.meal).toBeCloseTo(
      mealsFor(c.ship, elapsed),
    );
    if (!c.leg) throw Error("no leg");
    expect(c.leg.lands - c.leg.left).toBe(ticksIn(days));
    let prev = whereabouts(game, c);
    let sailed = 0;
    for (let i = 1; i <= 200; i++) {
      game.tick = c.leg.left + ((c.leg.lands - c.leg.left) * i) / 200;
      const at = whereabouts(game, c);
      expect(depths.depthAt(game.world, at)).not.toBe("ocean");
      sailed += dist(prev, at);
      prev = at;
    }
    expect(dist(prev, far)).toBeLessThan(1);
    expect(sailed).toBeGreaterThan(direct * 1.3);
    expect(sailed).toBeCloseTo(wayTo(game, game.home, far.id, "deep"), -1);
    expect(wayTo(game, game.home, far.id, "ocean")).toBe(direct);
  });
  it("can save a damaged sloop on a voyage longer than a power's limit", () => {
    const game = emptyRealm();
    const far = game.world.islands.find((i) => game.world.regions[i.region]?.difficulty === 6);
    if (!far) throw Error("no far shore");
    const c = command(game, { kind: "sloop", rig: 10, hands: 3 });
    expect(sailDays(game, c, far.id)).toBeGreaterThan(REALM.voyage);
    setOut(game, c, far.id);
    expect(parseSave(writeSave(game)).captains[0]?.leg).toEqual(c.leg);
  });

  it("rejoins a voyage on the same side of the ocean when a deep sea is nearer", () => {
    const game = emptyRealm();
    const sea = game.world.regions.find((r) => r.ring === "deep");
    if (!sea) throw Error("missing deep sea");
    const at = { x: sea.x * 1.32, y: sea.y * 1.32 };
    expect(depths.depthAt(game.world, at)).toBe("deep");
    const c = command(game, { kind: "sloop" });
    const id = nearestIsland(game, at, c.ship);
    expect(game.world.regions[landOf(game, id).region]?.ring).toBe("rim");
  });

  const opposite = () => {
    const game = emptyRealm();
    const [a, b] = islandsWith(game, "easy", false);
    if (!a || !b) throw new Error("no islands");
    Object.assign(a, { x: -4000, y: 300 });
    Object.assign(b, { x: 5000, y: 0 });
    return { game, a, b };
  };

  it("begins where it left, ends where it is bound, and goes at one speed", () => {
    const { game, a, b } = opposite();
    const start = game.tick;
    const fleet: Fleet = {
      ...afloat(game, { by: "bureau", why: "trade", from: a.id, to: b.id }),
      lands: start + 1000,
    };
    const at = (t: number) => placeOf({ ...game, tick: start + t }, fleet);
    expect(dist(at(0), a)).toBeLessThan(1);
    expect(dist(at(1000), b)).toBeLessThan(1);
    // Past its time, it waits there.
    expect(dist(at(1500), b)).toBeLessThan(1);
    const step = wayTo(game, a.id, b.id) / 100;
    for (let t = 10; t <= 1000; t += 10) {
      expect(dist(at(t), at(t - 10))).toBeLessThanOrEqual(step + 0.01);
      expect(dist(at(t), at(t - 10))).toBeGreaterThan(step * 0.95);
    }
  });

  it("is round the hub, not through it, and straight when the hub isn't in the way", () => {
    const { game, a, b } = opposite();
    const fleet = afloat(game, { by: "bureau", why: "trade", from: a.id, to: b.id });
    fleet.lands = game.tick + 100;
    const nearest = () =>
      Math.min(
        ...Array.from({ length: 101 }, (_, t) => {
          const { x, y } = placeOf({ ...game, tick: fleet.left + t }, fleet);
          return Math.hypot(x, y);
        }),
      );
    expect(nearest()).toBeGreaterThan(REALM.hub * 0.99);
    expect(nearest()).toBeLessThan(REALM.hub * 1.1);
    expect(wayTo(game, a.id, b.id)).toBeGreaterThan(dist(a, b));
    Object.assign(b, { x: -4000, y: 5000 });
    expect(wayTo(game, a.id, b.id)).toBeCloseTo(dist(a, b));
    const { x } = placeOf({ ...game, tick: fleet.left + 50 }, fleet);
    expect(x).toBeCloseTo(-4000);
  });

  it("doesn't mind a patrol that goes nowhere", () => {
    const { game, ours } = pair();
    const fleet = afloat(game, { by: "bureau", why: "patrol", from: ours, to: ours });
    expect(placeOf(game, fleet)).toEqual({
      x: landOf(game, ours).x,
      y: landOf(game, ours).y,
    });
  });
});

describe("sending a fleet", () => {
  it("takes as long as the way there at the power's own pace", () => {
    const { game, ours, theirs } = pair();
    const days = wayTo(game, ours, theirs) / (REALM.speed * DAY_SECONDS);
    for (const by of ["bureau", "unmoored"] as const) {
      const orders = { why: "trade", strength: 1, from: ours, to: theirs } as const;
      const { left, lands } = sendFleet(game, powerOf(game, by), orders);
      expect(left).toBe(game.tick);
      expect(lands - left).toBe(ticksIn(days / POWERS[by].pace));
    }
  });

  it("is never quicker than asked, and never longer than the longest voyage", () => {
    const { game, ours, theirs } = pair();
    const orders = { why: "attack", strength: 1, from: ours, to: theirs } as const;
    const bureau = powerOf(game, "bureau");
    expect(sendFleet(game, bureau, { ...orders, days: 1 }).lands).toBe(game.tick + ticksIn(1));
    const far = sendFleet(game, bureau, { ...orders, days: 100 });
    expect(far.lands).toBe(game.tick + ticksIn(REALM.voyage));
  });

  it("is paid for at once, in whole coins, and not on credit", () => {
    const { game, ours, theirs } = pair();
    const bureau = powerOf(game, "bureau");
    const orders = { why: "attack", strength: 3.33, from: ours, to: theirs, extra: 7 } as const;
    sendFleet(game, bureau, orders);
    expect(bureau.coin).toBe(1000 - priceOf("bureau", 3.33) - 7);
    expect(Number.isInteger(bureau.coin)).toBe(true);
    bureau.coin = 5;
    expect(() => sendFleet(game, bureau, orders)).toThrow("can't pay");
  });
});

describe("a fleet that lands", () => {
  it("makes an empty island its own, and not a moment sooner", () => {
    const { game, free } = pair();
    const fleet = afloat(game, { by: "bureau", why: "settle", to: free, strength: 1.5 });
    game.tick = fleet.lands - 1;
    expect(landFleets(game)).toEqual([]);
    game.tick++;
    expect(landFleets(game)).toEqual([{ type: "taken", by: "bureau", island: free, from: null }]);
    expect(domainOn(game, free)).toEqual({
      island: free,
      by: "bureau",
      strength: 1.5,
      since: game.tick,
    });
    expect(game.fleets).toEqual([]);
  });

  it("settles nothing that somebody else has by then, whoever they are", () => {
    const { game, theirs, free } = pair();
    hold(game, free);
    afloat(game, { by: "bureau", why: "settle", to: theirs });
    afloat(game, { by: "bureau", why: "settle", to: free });
    expect(land(game)).toEqual([]);
    expect(domainOn(game, theirs)?.by).toBe("salvage");
    expect(domainOn(game, free)).toBeNull();
    expect(game.fleets).toEqual([]);
  });

  it("wins by strength, with some luck", () => {
    const { game, theirs } = pair();
    war(game, "bureau", "salvage");
    const won = (after: Game) => domainOn(after, theirs)?.by === "bureau";
    const fleet = afloat(game, { by: "bureau", why: "attack", to: theirs });
    const odds = [2, 4, 8].map((strength) => {
      fleet.strength = strength;
      return luck(game, 300, won) / 300;
    });
    expect(odds[0]).toBeLessThan(0.12);
    expect(odds[1]).toBeGreaterThan(0.4);
    expect(odds[1]).toBeLessThan(0.6);
    expect(odds[2]).toBeGreaterThan(0.88);
  });

  it("leaves the winner with what is left, and tells everybody", () => {
    const { game, theirs } = pair();
    war(game, "bureau", "salvage");
    const domain = domainOn(game, theirs);
    const fleet = afloat(game, { by: "bureau", why: "attack", to: theirs, strength: 5 });
    if (!domain) throw new Error("nobody there");
    domain.strength = 0;
    const easy = structuredClone(game);
    const taken = { type: "taken", by: "bureau", island: theirs, from: "salvage" };
    expect(land(easy)).toEqual([taken]);
    expect(domainOn(easy, theirs)?.strength).toBe(5);
    domain.strength = 4;
    let held = 0;
    luck(game, 200, (after) => {
      const { by, strength } = domainOn(after, theirs) ?? { by: null, strength: 0 };
      // Three parts in five of the fleet, or the least of the garrison that a fluke leaves.
      expect(strength).toBeCloseTo(by === "bureau" ? 3 : 4 * LEFT);
      if (by === "salvage") held++;
      return true;
    });
    expect(held).toBeGreaterThan(20);
    expect(fleet.strength).toBe(5);
  });

  it("leaves no more ashore than the island can keep", () => {
    const { game, free } = pair();
    afloat(game, { by: "bureau", why: "settle", to: free, strength: 500 });
    land(game);
    expect(domainOn(game, free)?.strength).toBe(usualOn(game, "bureau", free) * REALM.most);
  });

  it("goes home if the war is over, or if it is their own by now", () => {
    const { game, ours, theirs } = pair();
    afloat(game, { by: "bureau", why: "attack", to: theirs, strength: 100 });
    afloat(game, { by: "bureau", why: "attack", to: ours, strength: 100 });
    expect(land(game)).toEqual([]);
    expect(domainOn(game, theirs)).toMatchObject({ by: "salvage", strength: 4 });
    expect(domainOn(game, ours)?.strength).toBe(4);
  });

  it("finds the militia at home in a free port", () => {
    const { game } = pair();
    const port = id(islandsWith(game, "easy", true));
    const fleet = afloat(game, { by: "bureau", why: "attack", to: port });
    const won = (after: Game) => domainOn(after, port)?.by === "bureau";
    fleet.strength = militiaOf(game, port) / 2;
    expect(luck(game, 100, won)).toBeLessThan(15);
    fleet.strength *= 4;
    expect(luck(game, 100, won)).toBeGreaterThan(85);
  });

  it("has a patrol to deal with too, which is gone if the island is", () => {
    const { game, theirs } = pair();
    war(game, "bureau", "salvage");
    const domain = domainOn(game, theirs);
    if (!domain) throw new Error("nobody there");
    const lands = game.tick + ticksIn(1);
    afloat(game, { by: "salvage", why: "patrol", to: theirs, strength: 8, lands });
    afloat(game, { by: "salvage", why: "trade", to: theirs, strength: 50, lands });
    afloat(game, { by: "unmoored", why: "patrol", to: theirs, strength: 50, lands });
    expect(guardedBy(game, domain)).toBe(12);
    const fleet = afloat(game, { by: "bureau", why: "attack", to: theirs, strength: 6 });
    const won = (after: Game) => domainOn(after, theirs)?.by === "bureau";
    expect(luck(game, 100, won)).toBeLessThan(15);
    fleet.strength = 100;
    land(game);
    expect(won(game)).toBe(true);
    expect(game.fleets.map((f) => `${f.by} ${f.why}`)).toEqual([
      "salvage trade",
      "unmoored patrol",
    ]);
  });

  it("is paid nothing for a cargo to the player in a war", () => {
    const { game } = pair();
    const own = game.world.islands.find((i) => i.id !== game.home && !domainOn(game, i.id));
    const holding = hold(game, own?.id ?? -1);
    for (const to of [game.home, holding.island])
      for (const kind of ["war", "peace"] as const) {
        const copy = structuredClone(game);
        powerOf(copy, "bureau").terms.kind = kind;
        afloat(copy, { by: "bureau", why: "trade", to });
        land(copy);
        expect(powerOf(copy, "bureau").coin > 1000).toBe(kind === "peace");
      }
  });

  it("is paid for a cargo when it lands, and more for a longer way", () => {
    const { game, ours } = pair();
    const ports = game.world.ports.map((p) => p.island).filter((p) => !domainOn(game, p));
    const by = (a: number, b: number) => wayTo(game, ours, a) - wayTo(game, ours, b);
    const [near, far] = [ports.toSorted(by)[0] as number, ports.toSorted(by).at(-1) as number];
    const paid = [near, far].map((to) => {
      const copy = structuredClone(game);
      const fleet = afloat(copy, { by: "bureau", why: "trade", to });
      copy.tick = fleet.lands - 1;
      landFleets(copy);
      expect(powerOf(copy, "bureau").coin).toBe(1000);
      copy.tick++;
      landFleets(copy);
      return powerOf(copy, "bureau").coin - 1000;
    });
    expect(paid[0]).toBeGreaterThan(PURSE.cargo * 0.9);
    expect(paid[1]).toBeGreaterThan(paid[0] as number);
    expect(paid.every(Number.isInteger)).toBe(true);
    // Nobody pays an enemy.
    give(game, "salvage", near);
    war(game, "bureau", "salvage");
    afloat(game, { by: "bureau", why: "trade", to: near });
    land(game);
    expect(powerOf(game, "bureau").coin).toBe(1000);
  });

  it("leaves the player's islands to the raids", () => {
    const { game, free } = pair();
    const lands = game.tick + 15;
    hold(game, free, { raid: { lands, strength: 5, by: "bureau" } });
    const fleet = afloat(game, { by: "bureau", why: "attack", to: free });
    expect(land(game)).toEqual([]);
    expect(game.fleets).toEqual([fleet]);
    expect(domainOn(game, free)).toBeNull();
  });
});

describe("the last free port in easy waters", () => {
  it("is left alone by everybody, even a fleet already on its way", () => {
    const { game } = pair();
    const ports = game.world.ports
      .map((p) => p.island)
      .filter((p) => bandOrHub(seaOf(game.world.regions, landOf(game, p).region)) === "easy");
    const [last, second, third, ...rest] = ports as [number, number, number, ...number[]];
    for (const island of rest) give(game, "salvage", island);
    hold(game, third);
    expect(isLastFree(game, last)).toBe(false);
    afloat(game, { by: "bureau", why: "attack", to: second, strength: 100 });
    afloat(game, { by: "bureau", why: "attack", to: last, strength: 100 });
    expect(land(game)).toHaveLength(1);
    expect(domainOn(game, last)).toBeNull();
    expect(isLastFree(game, last)).toBe(true);
    // Only ports, only free ones, and only there.
    expect(isLastFree(game, second)).toBe(false);
    expect(isLastFree(game, id(islandsWith(game, "easy", false), 5))).toBe(false);
    const [rim, ...others] = islandsWith(game, "hard", true).map((i) => i.id);
    for (const island of others) give(game, "salvage", island);
    expect(isLastFree(game, rim as number)).toBe(false);
  });
});

describe("fleets that turn back", () => {
  it("do so when the player gets there first", () => {
    const { game, free } = pair();
    const settlers = afloat(game, { by: "bureau", why: "settle", to: free });
    afloat(game, { by: "bureau", why: "attack", to: free });
    const other = afloat(game, { by: "bureau", why: "attack", to: free + 1 });
    takeIsland(game, free, "outpost");
    expect(game.fleets).toEqual([settlers, other]);
  });

  it("are no longer a raid on the player", () => {
    const { game, theirs, free } = pair();
    const raid = { lands: game.tick + 15, strength: 5 };
    const [hit, spared] = [
      hold(game, free, { raid: { ...raid, by: "bureau" } }),
      hold(game, theirs),
    ];
    spared.raid = { ...raid };
    afloat(game, { by: "bureau", why: "attack", to: free });
    afloat(game, { by: "bureau", why: "trade", to: theirs });
    const kept = afloat(game, { by: "salvage", why: "trade", to: free });
    callHome(game, (f) => f.by === "bureau");
    expect(hit.raid).toBeNull();
    expect(spared.raid).toEqual(raid);
    expect(game.fleets).toEqual([kept]);
  });
});
