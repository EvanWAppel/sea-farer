import { describe, expect, it } from "vitest";
import { CAPTAINS, HABIT_IDS, HABITS, type Habit, LOYALTY } from "../../src/content/captains";
import { HULLS } from "../../src/content/hulls";
import { CREW, FLEET } from "../../src/content/tuning";
import {
  captainRoom,
  captainStrength,
  captainWage,
  driftOf,
  feel,
  hireFee,
  moodOf,
  mostCaptains,
  passCaptains,
  promoteFee,
} from "../../src/sim/captains";
import { cargoWeight, noGoods } from "../../src/sim/cargo";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { mostHands, mostRoom, roomIn } from "../../src/sim/fittings";
import { type Command, type Game, type GameEvent, obey } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import type { Port } from "../../src/sim/market";
import { freshName } from "../../src/sim/people";
import { powerOf } from "../../src/sim/powers";
import { landOf } from "../../src/sim/regions";
import { int, pick, seedRng } from "../../src/sim/rng";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Captain, type LaidUp, type Order, ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { layUp } from "../helpers/fleet";
import { ofType } from "../helpers/game";
import { emptyIslands, hold as outpost } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { give, islandsWith } from "../helpers/powers";
import { allGoods, another, archipelago, commission, HOUR, passFor } from "../helpers/routes";
import { richGame } from "../helpers/saves";
import { hold } from "../helpers/upkeep";

const refused = (why: string) => [{ type: "refused", why }];

/** Do something that should be refused, and change nothing. */
function expectRefusal(game: Game, command: Command, why: string): void {
  const before = structuredClone(game);
  expect(obey(game, command)).toEqual(refused(why));
  expect(game).toEqual(before);
}

describe("captains", () => {
  const captain = richGame().captains[0] as Captain;

  it("are each better at something for their habit, and worse at something", () => {
    for (const id of HABIT_IDS) {
      const { pace = 1, hold = 1, strength = 1, wage = 1, sulks = 1 }: Habit = HABITS[id];
      const gains = [pace - 1, hold - 1, strength - 1, 1 - wage, 1 - sulks];
      expect(gains.some((g) => g > 0) && gains.some((g) => g < 0), id).toBe(true);
    }
  });

  it("change what a ship costs, carries and could beat", () => {
    const { ship } = captain;
    const known = (habit: Captain["habit"]) => ({ ...captain, habit });
    expect(captainWage(known("grand"), ship)).toBeCloseTo(CAPTAINS.wage.cutter * 1.35);
    expect(captainRoom(known("packs"))).toBe(Math.floor(roomIn(ship) * 1.25));
    expect(captainStrength(known("peace"))).toBeCloseTo(strengthOf(ship) * 0.75);
    expect(captainStrength(known("early"))).toBe(strengthOf(ship));
  });

  it("are content, then unhappy, then for sale", () => {
    const at = (loyalty: number) => moodOf({ loyalty });
    expect([at(LOYALTY.starts), at(LOYALTY.sour)]).toEqual(["content", "content"]);
    expect([at(LOYALTY.sour - 0.1), at(LOYALTY.forSale)]).toEqual(["sour", "sour"]);
    expect(at(LOYALTY.forSale - 0.1)).toBe("for-sale");
  });
});

/** In a port with somebody looking for a ship, three islands held, and a cutter laid up at home. */
function hiring(ship: Partial<LaidUp["ship"]> = {}) {
  const { game, port } = gameInPort();
  for (const { id } of emptyIslands(game).slice(0, CAPTAINS.islands)) outpost(game, id);
  const until = game.tick + ticksIn(5);
  port.bridge = { captain: { name: "Ines Marl", habit: "grand" }, until };
  game.coin = 500;
  const berthed = layUp(game, "cutter", ship, { called: "Fair Copy" });
  return { game, port, berthed };
}

describe("looking for a ship to command", () => {
  /** What one port's bridge has been, over this many changes. */
  function bridgesAt(game: Game, port: Port, changes: number) {
    return Array.from({ length: changes }, () => {
      game.tick += ticksIn(HOUR);
      passCaptains(game, HOUR);
      const bridge = port.bridge as NonNullable<Port["bridge"]>;
      const days = (bridge.until - game.tick) / ticksIn(1);
      game.tick = bridge.until;
      return { captain: bridge.captain, days };
    });
  }

  it("begins once the player holds a few islands, at some ports, for days at a time", () => {
    const { game, port } = hiring();
    delete port.bridge;
    const all = game.holdings;
    game.holdings = all.slice(1);
    passFor(game, 1);
    expect(game.world.ports.every((p) => p.bridge === undefined)).toBe(true);
    game.holdings = all;
    passFor(game, 1 / 12);
    const near = (p: Port) => dist(landOf(game, p.island), game.ship) <= CAPTAINS.near;
    for (const p of game.world.ports) expect(p.bridge !== undefined).toBe(near(p));

    game.world.ports = [port];
    const seen = bridgesAt(game, port, 400);
    const captains = seen.flatMap((s) => s.captain ?? []);
    expect(Math.abs(captains.length / seen.length - CAPTAINS.share)).toBeLessThan(0.08);
    const days = seen.map((s) => s.days);
    expect(days.reduce((a, b) => a + b) / days.length).toBeCloseTo(CAPTAINS.stays, 0);
    expect(new Set(captains.map((c) => c.habit)).size).toBe(HABIT_IDS.length);
  });

  it("is done under a name nobody else has", () => {
    const { game, port } = hiring();
    const taken = (use: (name: string) => void) => {
      // Whatever would have been drawn is somebody's already.
      game.rng = seedRng("names");
      const name = freshName(game);
      use(name);
      game.rng = seedRng("names");
      expect(freshName(game)).not.toBe(name);
    };
    const [, other, third] = game.world.ports as [Port, Port, Port];
    taken((name) => commission(game, game.home, { name }));
    game.captains = [];
    taken((name) => (port.bridge = { captain: { name, habit: "early" }, until: 9 }));
    const hand = { role: "cook", trait: "hums", owed: 0 } as const;
    taken((name) => (other.berth = { person: { name, ...hand }, until: 9 }));
    taken((name) => (game.people = [{ name, ...hand }]));
    expect(third).toBeDefined();
  });
});

describe("hiring a captain", () => {
  const hire = (which = 0): Command => ({ type: "hire-captain", which });

  it("costs days of pay and the hands they have to bring, and puts them where the ship is", () => {
    const { game, port, berthed } = hiring({ hands: 1, hold: noGoods({ ore: 3 }) });
    const applicant = { name: "Ines Marl", habit: "grand" } as const;
    const wage = CAPTAINS.wage.cutter * HABITS.grand.wage;
    const fee = Math.ceil(wage * CAPTAINS.signOn) + 3 * CREW.signOn;
    expect(hireFee(applicant, berthed)).toBe(fee);
    const id = game.nextCaptain;
    expect(obey(game, hire())).toEqual([{ type: "captain-hired", id }]);
    expect(game.coin).toBe(500 - fee);
    expect(game.laidUp).toEqual([]);
    expect(port.bridge?.captain).toBeNull();
    expect(game.captains).toHaveLength(1);
    expect(game.captains[0]).toMatchObject({
      ...applicant,
      id,
      called: "Fair Copy",
      island: game.home,
      leg: null,
      order: null,
      loyalty: LOYALTY.starts,
      owed: 0,
    });
    expect(game.captains[0]?.ship).toMatchObject({ kind: "cutter", hands: 4 });
    expect(game.captains[0]?.ship.hold.ore).toBe(3);
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("brings nobody if there are enough hands aboard", () => {
    const { game, berthed } = hiring({ hands: 7 });
    const wage = CAPTAINS.wage.cutter * HABITS.grand.wage;
    const applicant = { name: "x", habit: "grand" } as const;
    expect(hireFee(applicant, berthed)).toBe(Math.ceil(wage * CAPTAINS.signOn));
    obey(game, hire());
    expect(game.captains[0]?.ship.hands).toBe(7);
  });

  it("can't be done just anywhere, with just anything, or for nothing", () => {
    const { game, port, berthed } = hiring();
    expectRefusal(game, hire(1), "not-now");
    expectRefusal(game, hire(-1), "not-now");
    berthed.how = "coming";
    expectRefusal(game, hire(), "not-now");
    berthed.how = "kept";
    const { bridge } = port;
    port.bridge = { captain: null, until: 9 };
    expectRefusal(game, hire(), "no-hands");
    Object.assign(port, { bridge });
    game.coin = hireFee({ name: "", habit: "grand" }, berthed) - 1;
    expectRefusal(game, hire(), "no-coin");
    game.coin = 500;
    game.xp = xpFor(TOP_LEVEL);
    for (let i = 0; i < CAPTAINS.most; i++) commission(game, game.home);
    expectRefusal(game, hire(), "crew-full");
    game.captains.pop();
    game.ship.anchored = false;
    expectRefusal(game, hire(), "not-in-port");
    game.ship.anchored = true;
    expect(ofType(obey(game, hire()), "captain-hired")).toHaveLength(1);
  });
});

describe("how many captains there can be", () => {
  const hire = (): Command => ({ type: "hire-captain", which: 0 });

  it("goes by the player's level: two at the first, eight from the ninth", () => {
    const most = Array.from({ length: TOP_LEVEL }, (_, i) => mostCaptains({ xp: xpFor(i + 1) }));
    expect(most).toEqual([2, 2, 3, 4, 5, 5, 6, 7, 8, 8, 8, 8]);
    expect(Math.max(...most)).toBe(CAPTAINS.most);
  });

  it("is refused above that, and taken up again at the next level that allows one more", () => {
    const { game } = hiring();
    game.xp = xpFor(3) - 1;
    for (let i = 0; i < 2; i++) commission(game, game.home);
    expectRefusal(game, hire(), "level");
    game.xp += 1;
    expect(ofType(obey(game, hire()), "captain-hired")).toHaveLength(1);
    expect(game.captains).toHaveLength(3);
  });

  it("sends nobody away who is there already, and lets nobody else in until there is room", () => {
    const { game } = hiring();
    for (let i = 0; i < 5; i++) commission(game, game.home);
    passCaptains(game, HOUR);
    expect(game.captains).toHaveLength(5);
    expect(findFault(game)).toBeNull();
    for (const left of [4, 3, 2]) {
      expectRefusal(game, hire(), "level");
      game.captains.pop();
      expect(game.captains).toHaveLength(left);
    }
    expectRefusal(game, hire(), "level");
    game.captains.pop();
    expect(ofType(obey(game, hire()), "captain-hired")).toHaveLength(1);
  });
});

describe("paying a captain off", () => {
  it("settles up and lays the ship up where they are, with everything in it", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { owed: 7.5 }, { hands: 5 });
    captain.ship.hold.glow = 4;
    const { called, name, ship, id } = captain;
    // From anywhere: they are in harbour, whoever else is.
    game.ship.anchored = false;
    const gone = { type: "captain-gone", name, called, by: null, ship: false };
    expect(obey(game, { type: "pay-off", id })).toEqual([gone]);
    expect(game.coin).toBe(1000 - 7);
    expect(game.captains).toEqual([]);
    expect(game.laidUp).toHaveLength(1);
    expect(game.laidUp[0]).toMatchObject({ called, island: game.home, how: "kept" });
    expect(game.laidUp[0]?.ship).toBe(ship);
    expect(ship).toMatchObject({ hands: 5, hold: { glow: 4 } });
    expect(obey(game, { type: "pay-off", id })).toEqual(refused("not-now"));
  });

  it("has to wait for a harbour with a berth, and for the money", () => {
    const { game, islands } = archipelago(1);
    const captain = commission(game, islands[0] as number, { owed: 7.5 });
    const off: Command = { type: "pay-off", id: captain.id };
    expectRefusal(game, off, "not-in-port");
    captain.island = game.home;
    captain.leg = { from: islands[0] as number, left: game.tick, lands: game.tick + 9 };
    expectRefusal(game, off, "not-in-port");
    captain.leg = null;
    game.coin = 6;
    expectRefusal(game, off, "no-coin");
    game.coin = 7;
    for (let i = 0; i < FLEET.home; i++) layUp(game, "skiff");
    expectRefusal(game, off, "no-room");
    game.laidUp.pop();
    expect(ofType(obey(game, off), "captain-gone")).toHaveLength(1);
    expect(game.coin).toBe(0);
  });
});

describe("a change of ship", () => {
  const change = ({ id }: Captain, which = 0): Command => ({ type: "promote", id, which });

  it("moves hands and cargo, as far as there is room, and leaves the old one behind", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { called: "Old" }, { kind: "cutter", hands: 6 });
    Object.assign(captain.ship.hold, { provisions: 9, ore: 12 });
    const berthed = layUp(game, "brig", { hands: 2 }, { called: "New" });
    const old = captain.ship;
    const before = allGoods(game);
    expect(obey(game, change(captain))).toEqual([]);
    expect(captain).toMatchObject({ called: "New", ship: { kind: "brig", hands: 8 } });
    expect(captain.ship.hold).toMatchObject({ provisions: 9, ore: 12 });
    expect(berthed).toMatchObject({ called: "Old", island: game.home, how: "kept" });
    expect(berthed.ship).toBe(old);
    expect(old.hands).toBe(0);
    expect(allGoods(game)).toEqual(before);
    expect(captain.loyalty).toBe(60 + LOYALTY.promoted);

    obey(game, change(captain));
    expect(captain).toMatchObject({ called: "Old", ship: { kind: "cutter", hands: 8 } });
    expect(captain.loyalty).toBe(60 + LOYALTY.promoted + LOYALTY.demoted);
    layUp(game, "cutter");
    obey(game, change(captain, 1));
    expect(captain.loyalty).toBe(60 + LOYALTY.promoted + LOYALTY.demoted);
    // Whoever there is no room for stays with the other ship, and so does what doesn't fit.
    captain.ship.hands = 10;
    captain.ship.hold.ore = 20;
    layUp(game, "skiff");
    obey(game, change(captain, 2));
    expect(captain.ship.hands).toBe(mostHands({ kind: "skiff", gear: [] }));
    expect(game.laidUp[2]?.ship.hands).toBe(5);
    expect(cargoWeight(captain.ship)).toBeLessThanOrEqual(captainRoom(captain));
    expect(allGoods(game).ore).toBe(before.ore + 8);
  });

  it("is only for a ship that is kept in the harbour they are in", () => {
    const { game, islands } = archipelago(2, { buildings: ["harbour"] });
    const [a, b] = islands as [number, number];
    const captain = commission(game, a);
    const berthed = layUp(game, "brig", {}, { island: b });
    expectRefusal(game, change(captain), "not-now");
    berthed.island = a;
    berthed.how = "coming";
    expectRefusal(game, change(captain), "not-now");
    berthed.how = "kept";
    expectRefusal(game, change(captain, 7), "not-now");
    captain.leg = { from: b, left: game.tick, lands: game.tick + 9 };
    expectRefusal(game, change(captain), "not-in-port");
    captain.leg = null;
    expect(obey(game, change(captain))).toEqual([]);
    expect(captain.ship.kind).toBe("brig");
  });

  it("costs what it would have cost more to sign them on for it", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { habit: "early" }, { kind: "skiff", hands: 40 });
    const berthed = layUp(game, "leviathan");
    const { wage, signOn } = CAPTAINS;
    const fee = (wage.leviathan - wage.skiff) * signOn;
    expect(promoteFee(captain, berthed)).toBe(fee);
    game.coin = fee - 1;
    expectRefusal(game, change(captain), "no-coin");
    game.coin = fee + 5;
    obey(game, change(captain));
    expect(game.coin).toBe(5);
    // Nobody gives any of it back.
    obey(game, change(captain));
    expect(captain.ship.kind).toBe("skiff");
    expect(game.coin).toBe(5);
  });

  it("cheers nobody up by going back and forth", () => {
    const { game } = archipelago(1);
    for (const habit of HABIT_IDS)
      for (const loyalty of [0, 10, 24, 26, 60, 90, 100]) {
        Object.assign(game, { captains: [], laidUp: [] });
        const captain = commission(game, game.home, { habit, loyalty }, { kind: "brig" });
        layUp(game, "skiff");
        for (let i = 0; i < 6; i++) obey(game, change(captain));
        if (captain.ship.kind === "skiff") obey(game, change(captain));
        expect(captain.loyalty, `${habit} at ${loyalty}`).toBeLessThanOrEqual(loyalty);
      }
  });
});

describe("a captain's pay", () => {
  it("comes due by the day, in whole coins, for whoever has waited longest first", () => {
    const { game } = archipelago(1);
    commission(game, game.home, { habit: "thrifty" }, { kind: "cutter" });
    passFor(game, 10);
    const wage = CAPTAINS.wage.cutter * HABITS.thrifty.wage;
    expect(Math.abs(1000 - game.coin - wage * 10)).toBeLessThan(1.05);

    game.coin = 5;
    game.captains = [];
    const [some, more] = [
      commission(game, game.home, { owed: 4 }),
      commission(game, game.home, { owed: 8 }),
    ];
    passFor(game, HOUR);
    expect(game.coin).toBe(0);
    const due = captainWage(some, some.ship) * HOUR;
    expect(some.owed).toBeCloseTo(4 + due, 9);
    expect(more.owed).toBeCloseTo(3 + due, 9);
  });

  it("is owed only for so long, and never more than there is coin for", () => {
    const { game } = archipelago(1);
    // Never sails near a harbour, so there is nowhere to resign.
    const captain = commission(game, game.holdings[0]?.island as number, { order: null });
    captain.ready = Number.MAX_SAFE_INTEGER;
    game.coin = 0;
    passFor(game, CAPTAINS.owed + 5);
    expect(captain.owed).toBeCloseTo(captainWage(captain, captain.ship) * CAPTAINS.owed, 6);
    expect(game.coin).toBe(0);
  });
});

describe("loyalty", () => {
  const escort: Order = { kind: "escort" };
  /** Loyalty after a day like this, for somebody who sulks no more than usual. */
  const dayOn = (some: Partial<Captain>, coin = 1000) => {
    const { game } = archipelago(1);
    game.coin = coin;
    const captain = commission(game, game.home, some);
    passFor(game, 1);
    return captain.loyalty;
  };

  it("climbs a little with work and pay, and falls with neither", () => {
    expect(dayOn({ order: escort })).toBeCloseTo(60 + LOYALTY.content, 6);
    expect(dayOn({ order: escort, loyalty: LOYALTY.most })).toBe(LOYALTY.most);
    expect(dayOn({})).toBeCloseTo(60 + LOYALTY.idle, 6);
    expect(dayOn({ habit: "duels" })).toBeCloseTo(60 + LOYALTY.idle * HABITS.duels.sulks, 6);
    expect(dayOn({ order: escort, owed: 12 }, 0)).toBeLessThan(60 + LOYALTY.unpaid * 2);
    expect(dayOn({ loyalty: 0.5, island: -1, ready: 1e12 })).toBe(0);
  });

  it("minds each day of pay it is owed, but not small change", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { order: escort });
    const wage = captainWage(captain, captain.ship);
    captain.owed = 0.9;
    expect(driftOf(captain)).toBe(LOYALTY.content);
    captain.owed = 3 * wage;
    expect(driftOf(captain)).toBeCloseTo(LOYALTY.unpaid * 3, 9);
    captain.habit = "loyal";
    expect(driftOf(captain)).toBeCloseTo(LOYALTY.unpaid * 3 * HABITS.loyal.sulks, 9);
  });

  it("goes up with a fight won and down with one lost, and is news only at a line", () => {
    const { game } = archipelago(1);
    const captain = commission(game, game.home, { habit: "lamps", loyalty: LOYALTY.sour - 3 });
    const { id } = captain;
    expect(feel(captain, "won")).toEqual([{ type: "captain-mood", id, mood: "content" }]);
    expect(captain.loyalty).toBe(LOYALTY.sour - 3 + LOYALTY.won);
    expect(feel(captain, "won")).toEqual([]);
    const was = captain.loyalty;
    expect(feel(captain, "lost")).toEqual([{ type: "captain-mood", id, mood: "sour" }]);
    expect(captain.loyalty).toBeCloseTo(was + LOYALTY.lost * HABITS.lamps.sulks, 9);
  });
});

describe("an offer from somebody else", () => {
  /** A captain with little left to keep them, and one power that would like a word. */
  function wavering(view = -10, loyalty = 10) {
    const { game } = archipelago(1);
    const seat = islandsWith(game, "hard", false)[0]?.id as number;
    const domain = give(game, "salvage", seat, 4);
    for (const power of game.powers) power.view = 50;
    powerOf(game, "salvage").terms.kind = "neutral";
    powerOf(game, "salvage").view = view;
    const captain = commission(game, game.home, { loyalty, order: { kind: "escort" } });
    captain.ship.gear = ["muskets"];
    return { game, captain, domain };
  }
  const until = (game: Game, type: GameEvent["type"], days = 40) => {
    for (const end = game.tick + ticksIn(days); game.tick < end; ) {
      const events = passFor(game, HOUR);
      if (events.some((e) => e.type === type)) return events;
    }
    return null;
  };

  it("comes with at least a day to answer it, for so many days' pay", () => {
    const { game, captain } = wavering();
    const { id } = captain;
    const coin = captainWage(captain, captain.ship) * LOYALTY.price;
    expect(until(game, "captain-offer")).toEqual([
      { type: "captain-offer", id, by: "salvage", coin },
    ]);
    expect(captain.offer).toEqual({
      by: "salvage",
      coin,
      until: game.tick + ticksIn(LOYALTY.notice),
    });
    expect(LOYALTY.notice).toBeGreaterThanOrEqual(1);
  });

  it("comes about as often as it should", () => {
    let days = 0;
    const n = 60;
    const { game: first, captain } = wavering(-10, 0.1);
    // Out of the way of any harbour, or they would be gone before they were asked.
    Object.assign(captain, { order: null, ready: Number.MAX_SAFE_INTEGER });
    for (let i = 0; i < n; i++) {
      const game = another(first, `offer ${i}`);
      const since = game.tick;
      until(game, "captain-offer");
      days += (game.tick - since) / ticksIn(1) / n;
    }
    expect(days).toBeGreaterThan(0.7 / LOYALTY.offer);
    expect(days).toBeLessThan(1.4 / LOYALTY.offer);
  });

  it("never comes to somebody who isn't for sale, or from anybody who is gone or doesn't mind you", () => {
    expect(until(wavering(-10, LOYALTY.forSale).game, "captain-offer")).toBeNull();
    expect(until(wavering(LOYALTY.view).game, "captain-offer", 10)).toBeNull();
    const { game } = wavering();
    Object.assign(game, { domains: [] });
    powerOf(game, "salvage").seat = null;
    expect(until(game, "captain-offer", 10)).toBeNull();
  });

  it("is over once it is matched, which does them good", () => {
    const { game, captain } = wavering();
    const match: Command = { type: "match-offer", id: captain.id };
    expectRefusal(game, match, "not-now");
    until(game, "captain-offer");
    const { coin } = captain.offer as NonNullable<Captain["offer"]>;
    game.coin = coin - 1;
    expectRefusal(game, match, "no-coin");
    game.coin = coin;
    const was = captain.loyalty;
    const mood = { type: "captain-mood", id: captain.id, mood: moodOf({ loyalty: was + 25 }) };
    expect(obey(game, match)).toEqual([mood]);
    expect(game.coin).toBe(0);
    expect(captain).toMatchObject({ offer: null, loyalty: was + LOYALTY.matched });
    expect(obey(game, match)).toEqual(refused("not-now"));
  });

  it("is taken if nobody matches it, with the ship, and makes the other side stronger", () => {
    const { game, captain, domain } = wavering();
    until(game, "captain-offer");
    const { name, called } = captain;
    const more = captainStrength(captain);
    const asked = game.tick;
    const gone = { type: "captain-gone", name, called, by: "salvage", ship: true };
    expect(until(game, "captain-gone")).toEqual([gone]);
    expect((game.tick - asked) / ticksIn(1)).toBeCloseTo(LOYALTY.notice, 2);
    expect(game.captains).toEqual([]);
    expect(game.laidUp).toEqual([]);
    expect(domain.strength).toBeCloseTo(4 + more, 9);
  });

  it("comes to nothing if they have been won round, or there is nobody left to go to", () => {
    const cheered = wavering();
    until(cheered.game, "captain-offer");
    cheered.captain.loyalty = 60;
    expect(until(cheered.game, "captain-gone", 3)).toBeNull();
    expect(cheered.captain.offer).toBeNull();

    const fallen = wavering();
    until(fallen.game, "captain-offer");
    Object.assign(fallen.game, { domains: [] });
    // The seat is only given up a moment later.
    expect(until(fallen.game, "captain-gone", 3)).toBeNull();
    expect(until(fallen.game, "captain-offer", 9)).toBeNull();
    powerOf(fallen.game, "salvage").seat = null;
    expect(until(fallen.game, "captain-offer", 9)).toBeNull();
  });

  it("is no use once they have had enough: paid or not, they go, and take no more orders", () => {
    const { game } = archipelago(1);
    const { region } = landOf(game, game.home);
    const order: Order = { kind: "patrol", region };
    const captain = commission(game, game.home, { loyalty: 0, order });
    for (const wish of [order, { kind: "escort" }] as Order[])
      expectRefusal(game, { type: "order-captain", id: captain.id, order: wish }, "goodwill");
    passFor(game, 2 * HOUR);
    expect(game.captains).toEqual([]);
    expect(game.laidUp).toHaveLength(1);
  });

  it("isn't waited for by somebody with no patience left, who brings the ship back first", () => {
    const { game } = archipelago(2);
    const a = game.holdings[0]?.island as number;
    game.coin = 0;
    const order: Order = { kind: "patrol", region: game.region };
    const captain = commission(game, a, { loyalty: 0, owed: 40, order });
    const { name, called } = captain;
    const events = until(game, "captain-gone");
    expect(events).toEqual([{ type: "captain-gone", name, called, by: null, ship: false }]);
    expect(game.laidUp[0]).toMatchObject({ called, island: game.home, how: "kept" });
  });
});

describe("a save with captains", () => {
  it("can have more in a hold than it holds, if whoever packed it could", () => {
    const { game } = hiring();
    for (const kind of ["skiff", "brig", "leviathan"] as const) {
      const gear = Array.from({ length: HULLS[kind].slots.hold }, () => "hold" as const);
      const room = Math.floor(mostRoom(kind) * HABITS.packs.hold);
      const full = { gear, hold: noGoods({ provisions: room + 18 }) };
      game.captains = [];
      const captain = commission(game, game.home, { habit: "packs" }, { kind, ...full });
      expect(captainRoom(captain)).toBe(room);
      expect(findFault(game)).toBeNull();
      captain.ship.hold.provisions += 60;
      expect(findFault(game)).toBe("a captain's cargo");
    }
  });
});

describe("a company of captains under any orders at all", () => {
  it("never breaks a save, makes goods, or makes coin out of nothing", () => {
    for (const seed of ["one", "two"]) {
      const { game } = hiring({ hands: 6 });
      const rng = seedRng(`orders ${seed}`);
      const { home } = game;
      const [first] = game.holdings;
      Object.assign(first ?? {}, { buildings: ["harbour", "workshop"], garrison: 3 });
      hold(game, emptyIslands(game).at(-1)?.id as number, { garrison: 1 });
      game.stores = noGoods({ provisions: 300, timber: 90, ore: 60, planks: 40 });
      for (const kind of ["skiff", "brig", "sloop"] as const) layUp(game, kind, { hands: 9 % 5 });
      for (const habit of HABIT_IDS.slice(0, 5)) commission(game, home, { habit });
      game.coin = 700;
      const islands = [home, ...game.holdings.map((h) => h.island), -1, 3];
      const some = (): Order | null =>
        pick<() => Order | null>(rng, [
          () => ({
            kind: "supply",
            market: { sell: "timber", budget: 0 },
            from: pick(rng, islands),
            to: pick(rng, islands),
          }),
          () => ({
            kind: "supply",
            market: { sell: "timber", budget: 0 },
            from: home,
            to: pick(rng, islands),
          }),
          () => ({ kind: "patrol", region: int(rng, 0, 23) }),
          () => ({ kind: "raid", on: "bureau" }),
          () => ({ kind: "escort" }),
          () => null,
        ])();
      const id = () => int(rng, 0, game.nextCaptain);
      const which = () => int(rng, -1, 4);
      const orders: (() => Command)[] = [
        () => ({ type: "order-captain", id: id(), order: some() }),
        () => ({ type: "order-captain", id: id(), order: some() }),
        () => ({ type: "order-captain", id: id(), order: some() }),
        () => ({ type: "promote", id: id(), which: which() }),
        () => ({ type: "pay-off", id: id() }),
        () => ({ type: "match-offer", id: id() }),
        () => ({ type: "hire-captain", which: which() }),
        () => ({ type: "abandon", island: pick(rng, islands) }),
      ];
      const heads = () =>
        game.captains.reduce((n, c) => n + c.ship.hands, 0) +
        game.laidUp.reduce((n, l) => n + l.ship.hands, 0);
      for (let i = 0; i < 220; i++) {
        const goods = allGoods(game);
        const [coin, hands, ships] = [
          game.coin,
          heads(),
          game.captains.length + game.laidUp.length,
        ];
        const command =
          i % 40 === 39 ? (orders.at(-1) as () => Command)() : pick(rng, orders.slice(0, -1))();
        const events = obey(game, command);
        if (command.type !== "abandon") {
          expect(allGoods(game), command.type).toEqual(goods);
          expect(game.captains.length + game.laidUp.length).toBe(ships);
        }
        expect(game.coin).toBeLessThanOrEqual(coin);
        if (!ofType(events, "captain-hired").length) expect(heads()).toBeLessThanOrEqual(hands);
        passFor(game, 0.3);
        expect(findFault(game), JSON.stringify(command)).toBeNull();
        for (const good of Object.keys(goods) as (keyof typeof goods)[])
          expect(allGoods(game)[good]).toBeLessThanOrEqual(goods[good]);
      }
      expect(game.tick).toBeGreaterThan(ticksIn(60));
    }
  });
});
