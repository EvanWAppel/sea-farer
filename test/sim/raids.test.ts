import { describe, expect, it } from "vitest";
import { ROLE_IDS } from "../../src/content/crew";
import {
  ASSAULT,
  BONUSES,
  CLAIM,
  GUARD,
  RAIDS,
  STABILITY,
  STAGES,
} from "../../src/content/holdings";
import { HULLS } from "../../src/content/hulls";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { noGoods } from "../../src/sim/cargo";
import { launchAt } from "../../src/sim/dealings";
import { findFault } from "../../src/sim/faults";
import { embark, newGame, obey, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import { claimsHere, holdingOn, takeIsland } from "../../src/sim/holdings";
import { defenceOf, holdOdds, militiaOf, passRaids, raidChance } from "../../src/sim/raids";
import { bandOf, bonusOf, regionOf } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { daysLeft } from "../../src/sim/stability";
import {
  type Fighter,
  type Game,
  type GameEvent,
  type Holding,
  refuse,
  ticksIn,
} from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { burnTemple } from "../../src/sim/temples";
import { coastRadius, islandById } from "../../src/sim/world";
import { atWar } from "../helpers/dealings";
import { seaOf } from "../helpers/difficulty";
import { addBoat, meet } from "../helpers/fight";
import { anchorBy, ofType } from "../helpers/game";
import { gameInPort } from "../helpers/ports";
import { CUTTER, END, nobodySent, order, over, sent, spoils } from "../helpers/stakes";
import { bareGame, firstOut, hold, islandsIn, pass } from "../helpers/upkeep";

const RINGS = ["easy", "middling", "hard"] as const;
type OuterRing = (typeof RINGS)[number];

const BARE = bareGame("raids");

/** An island held far from the ship. */
function held(some: Partial<Holding> = {}, ring: OuterRing = "middling", seed = "raid") {
  const game = structuredClone(BARE);
  game.rng = seedRng(seed);
  game.tick = 9000;
  const island = firstOut(game, ring);
  return { game, island, holding: hold(game, island, some) };
}

const raid = (strength: number): Holding["raid"] => ({ lands: 9000, strength });

/** The same, with the player at anchor there in a good ship, and raiders due now. */
function defended(some: Partial<Holding> = {}, ship: Partial<Ship> = CUTTER, seed = "raid") {
  const all = held({ raid: raid(5), ...some }, "middling", seed);
  anchorBy(all.game, islandById(all.game.world, all.island));
  Object.assign(all.game.ship, structuredClone(ship));
  return all;
}

const land = (game: Game) => passRaids(game, 0);
const raids = (events: GameEvent[]) => ofType(events, "raid");

describe("a raid gathering", () => {
  it("is as likely as the stage says, and is announced a day or more ahead", () => {
    for (const stage of STAGES) {
      const { game, island, holding } = held({ stage, garrison: GUARD.middling });
      const days = 0.5;
      const tries = 1500;
      let came = 0;
      for (let i = 0; i < tries; i++) {
        holding.raid = null;
        const events = passRaids(game, days);
        if (!holding.raid) {
          expect(events).toEqual([]);
          continue;
        }
        came++;
        const { lands, strength } = holding.raid as NonNullable<Holding["raid"]>;
        const ahead = (lands - game.tick) / ticksIn(1);
        expect(events).toEqual([{ type: "raid-coming", island, days: ahead, strength }]);
        expect(ahead).toBeGreaterThanOrEqual(RAIDS.warning[0] - 1e-3);
        expect(ahead).toBeLessThanOrEqual(RAIDS.warning[1] + 1e-3);
      }
      const chance = RAIDS.chance[stage] * days;
      const spread = Math.sqrt((chance * (1 - chance)) / tries);
      expect(Math.abs(came / tries - chance), stage).toBeLessThan(4 * spread);
    }
  });

  it("is likelier where there are too few hands, the more so the fewer", () => {
    const chanceAt = (some: Partial<Holding>) => {
      const { game, holding } = held(some);
      return raidChance(game, holding);
    };
    const { calm, unrest } = RAIDS.chance;
    expect(chanceAt({ garrison: 0 })).toBeCloseTo(calm + RAIDS.tempting);
    expect(chanceAt({ garrison: 2 })).toBeCloseTo(calm + RAIDS.tempting / 2);
    expect(chanceAt({ garrison: 2, buildings: ["fort"] })).toBeCloseTo(calm);
    expect(chanceAt({ garrison: 9 })).toBeCloseTo(calm);
    expect(chanceAt({ garrison: 0, stage: "unrest" })).toBeCloseTo(unrest + RAIDS.tempting);
  });

  /** Strengths of many raids on one island. */
  function strengths(game: Game, holding: Holding, n = 300): number[] {
    return Array.from({ length: n }, () => {
      holding.raid = null;
      passRaids(game, 1000);
      return (holding.raid as Holding["raid"])?.strength ?? Number.NaN;
    });
  }

  it("is as strong as the band says, from one end of it to the other", () => {
    for (const ring of RINGS) {
      const { game, holding } = held({}, ring);
      const [least, most] = RAIDS.strength[ring];
      const all = strengths(game, holding);
      const edge = (most - least) / 20;
      expect(Math.min(...all)).toBeGreaterThanOrEqual(least);
      expect(Math.min(...all)).toBeLessThan(least + edge);
      expect(Math.max(...all)).toBeLessThanOrEqual(most);
      expect(Math.max(...all)).toBeGreaterThan(most - edge);
    }
  });

  it("is weaker where you control the region and have lookouts, but never next to nothing", () => {
    const { game } = held();
    game.holdings = [];
    const watched = game.world.regions.filter((r) => r.ring !== "hub" && bonusOf(r.id) === "watch");
    expect(watched.length).toBeGreaterThan(0);
    for (const { id, difficulty } of watched.filter((r) => islandsIn(game, r.id).length >= 3)) {
      game.holdings = [];
      const [first] = islandsIn(game, id)
        .slice(0, 3)
        .map((i) => hold(game, i));
      const [least, most] = RAIDS.strength[bandOf({ difficulty })];
      const all = strengths(game, first as Holding);
      expect(Math.max(...all)).toBeLessThanOrEqual(most * BONUSES.watch.raids);
      expect(Math.max(...all)).toBeGreaterThan(most * BONUSES.watch.raids * 0.95);
      const floor = Math.max(RAIDS.least, least * BONUSES.watch.raids);
      expect(Math.min(...all)).toBeGreaterThanOrEqual(floor);
    }
  });

  it("waits for the last one to land, and then for the island to have had its rest", () => {
    const { game, holding } = held({ raid: { lands: 9500, strength: 4 }, stage: "unrest" });
    expect(passRaids(game, 1000)).toEqual([]);
    expect(holding.raid).toEqual({ lands: 9500, strength: 4 });
    Object.assign(holding, { raid: null, rested: 9001 });
    expect(passRaids(game, 1000)).toEqual([]);
    game.tick = 9001;
    expect(ofType(passRaids(game, 1000), "raid-coming")).toHaveLength(1);
  });

  it("goes on while the game is played, on every island outside the Reasonable Sea, at the game's own pace", () => {
    const { game } = held();
    const islands = game.world.islands.filter(
      (i) =>
        game.world.regions[i.region]?.difficulty !== 0 &&
        game.world.regions[i.region]?.ring !== "hub",
    );
    game.holdings = [];
    for (const { id } of islands)
      hold(game, id, { stage: "unrest", stability: 15, raid: { lands: 9900, strength: 4 } });
    const third = Math.floor(islands.length / 3);
    for (const h of game.holdings.slice(third)) h.raid = null;
    const days = 0.25;
    const events: GameEvent[] = [];
    for (let i = 0; i < ticksIn(days); i++) events.push(...step(game, []));
    expect(raids(events)).toHaveLength(third);
    const expected = game.holdings
      .slice(third)
      .reduce((sum, h) => sum + raidChance(game, h) * days, 0);
    const came = ofType(events, "raid-coming").length;
    expect(Math.abs(came - expected)).toBeLessThan(4 * Math.sqrt(expected));
    expect(came).toBeGreaterThan(0);
  });
});

describe("the defence of an island", () => {
  it("is its hands, doubled by a fort, and the islanders as far as they like you", () => {
    const of = (some: Partial<Holding>) => {
      const { game, holding } = held(some);
      return defenceOf(game, holding);
    };
    expect(of({ garrison: 3 })).toBe(3 * RAIDS.hand + RAIDS.islanders);
    expect(of({ garrison: 3, buildings: ["fort"] })).toBe(6 * RAIDS.hand + RAIDS.islanders);
    expect(of({ garrison: 3, buildings: ["hall"] })).toBe(3 * RAIDS.hand + RAIDS.islanders);
    expect(of({ garrison: 3, stage: "grumbling" })).toBe(3 * RAIDS.hand + RAIDS.islanders / 2);
    expect(of({ garrison: 3, stage: "raids" })).toBe(3 * RAIDS.hand);
    expect(of({ garrison: 0, stage: "unrest" })).toBe(0);
  });

  it("holds an equal raid half the time, and is never sure either way", () => {
    for (const strength of [1.5, 4, 8]) {
      expect(holdOdds(strength, strength)).toBeCloseTo(0.5, 9);
      expect(Math.abs(holdOdds(1.5 * strength, strength) - 0.85)).toBeLessThan(0.02);
      expect(Math.abs(holdOdds((2 / 3) * strength, strength) - 0.15)).toBeLessThan(0.02);
      const all = [0, 0.5, 1, 2, 4, 8, 16, 1000].map((d) => holdOdds(d, strength));
      expect(all).toEqual(all.toSorted((a, b) => a - b));
      expect(all[0]).toBeGreaterThan(0);
      expect(all.at(-1)).toBeLessThan(1);
    }
  });

  it("is enough, with the hands an island wants, to see off most raids", () => {
    for (const ring of RINGS) {
      const { game, holding } = held({ garrison: GUARD[ring] }, ring);
      const [least, most] = RAIDS.strength[ring];
      const ours = defenceOf(game, holding);
      const odds = Array.from({ length: 50 }, (_, i) =>
        holdOdds(ours, least + ((most - least) * (i + 0.5)) / 50),
      );
      expect(odds.reduce((a, b) => a + b) / 50, ring).toBeGreaterThan(0.6);
    }
  });
});

describe("a raid settled ashore", () => {
  /** The same raid many times over, each with its own luck. */
  function often(some: Partial<Holding>, strength: number, n = 200) {
    const { game, island } = held();
    const before = { ...game.holdings[0], ...some, raid: raid(strength) } as Holding;
    return Array.from({ length: n }, () => {
      const holding = structuredClone(before);
      game.holdings = [holding];
      const events = land(game);
      const [event] = raids(events);
      if (!event) throw new Error("no raid");
      expect(events).toEqual([event]);
      expect(event.island).toBe(island);
      expect([holding.raid, holding.rested]).toEqual([null, game.tick + ticksIn(RAIDS.rest)]);
      return { holding, event };
    });
  }

  it("is held off as often as the odds say", () => {
    for (const strength of [3, 5, 8]) {
      const n = 600;
      const wins = often({ garrison: 4 }, strength, n).filter((r) => r.event.held).length;
      expect(Math.abs(wins / n - holdOdds(5, strength))).toBeLessThan(0.08);
    }
  });

  it("lifts everybody's spirits if it is held, up to a point", () => {
    const won = often({ garrison: 30, stability: 60 }, 5).filter((r) => r.event.held);
    expect(won.length).toBeGreaterThan(150);
    for (const { holding, event } of won) {
      expect(holding).toMatchObject({ stability: 60 + RAIDS.beaten, garrison: 30 });
      expect(event).toMatchObject({ hands: 0, lost: {} });
    }
    const [best] = often({ garrison: 30, stability: 99 }, 5).filter((r) => r.event.held);
    expect(best?.holding.stability).toBe(STABILITY.max);
  });

  it("can cost a hand when it was close, but never the last one", () => {
    const close = often({ garrison: 4 }, 5).filter((r) => r.event.held);
    const share = close.filter((r) => r.event.hands === 1).length / close.length;
    expect(Math.abs(share - RAIDS.close.falls)).toBeLessThan(0.2);
    for (const { holding, event } of close) expect(holding.garrison).toBe(4 - event.hands);
    const alone = often({ garrison: 1 }, 2).filter((r) => r.event.held);
    expect(alone.length).toBeGreaterThan(10);
    for (const { holding } of alone) expect(holding.garrison).toBe(1);
  });

  it("takes half of what is there if it isn't, and frightens everybody", () => {
    const stores = noGoods({ provisions: 9, ore: 4, glow: 1 });
    const lost = often({ garrison: 5, stability: 60, stores }, 30).filter((r) => !r.event.held);
    expect(lost.length).toBeGreaterThan(150);
    for (const { holding, event } of lost) {
      expect(event).toMatchObject({ hands: 2, lost: { provisions: 4, ore: 2 } });
      expect(Object.keys(event.lost)).toHaveLength(2);
      expect(holding.garrison).toBe(3);
      expect(holding.stores).toEqual(noGoods({ provisions: 5, ore: 2, glow: 1 }));
      expect(holding.stability).toBe(60 - RAIDS.takes.stability);
    }
  });

  it("leaves a lone hand alone, and never takes the island by itself", () => {
    const { game, holding } = held({ garrison: 1, stability: 5, raid: raid(500) });
    // Luck is luck: try again until it runs out.
    for (let events = land(game); raids(events)[0]?.held; events = land(game))
      Object.assign(holding, { raid: raid(500), stability: 5 });
    expect(holding).toMatchObject({ garrison: 1, stability: 0 });
    expect(game.holdings).toEqual([holding]);
    // That is for the islanders to do, with their usual warnings.
    const told = pass(game, 3).filter((e) => e.type === "stage" || e.type === "holding-lost");
    expect(told.map((e) => (e.type === "stage" ? e.stage : "lost"))).toEqual([
      "grumbling",
      "raids",
      "unrest",
      "lost",
    ]);
  });

  it("waits until it is due", () => {
    const { game, holding } = held({ raid: { lands: 9015, strength: 5 } });
    expect(land(game)).toEqual([]);
    expect(holding.raid).not.toBeNull();
    game.tick = 9015;
    expect(raids(land(game))).toHaveLength(1);
  });

  it("is left out of the days an island has left", () => {
    const { game, holding } = held({ stability: 40, stage: "grumbling" });
    const quiet = daysLeft(game, holding);
    holding.raid = raid(500);
    expect(daysLeft(game, holding)).toBe(quiet);
  });

  it.each(["abandoned", "in revolt"])("comes to nothing once the island is lost: %s", (how) => {
    const { game, island, holding } = held({ raid: { lands: 9600, strength: 5 } });
    if (how === "abandoned") obey(game, { type: "abandon", island });
    else {
      Object.assign(holding, { stability: 0, stage: "unrest", warned: 0, meal: 1 });
      expect(ofType(pass(game, 0.01), "holding-lost")).toHaveLength(1);
    }
    game.tick = 9600;
    expect(land(game)).toEqual([]);
    takeIsland(game, island, "outpost");
    expect(holdingOn(game, island)?.raid).toBeNull();
    expect(land(game)).toEqual([]);
  });
});

describe("whose fight a raid is", () => {
  it("is the player's if they are there and armed: a raider as strong as the raid, going first", () => {
    for (let strength = RAIDS.least; strength <= RAIDS.strength.hard[1]; strength += 0.13) {
      const seed = `raid ${strength}`;
      const { game, island, holding } = defended({ raid: raid(strength) }, CUTTER, seed);
      const events = land(game);
      // The odd one is over before it has begun.
      const [joined] = ofType(events, "battle-joined");
      expect(joined?.first).toBe("them");
      if (!game.battle) continue;
      const boat = sent(game);
      const theirs = strengthOf({ ...boat.ship, hands: joined ? handsAtStart(events) : 0 });
      expect(boat.kind).toBe("raider");
      expect(joined?.boat).toBe(boat.id);
      expect(Math.abs(theirs / strength - 1), `${strength}`).toBeLessThan(0.15);
      expect(boat.ship.gear).toContain("muskets");
      expect(game.stake).toEqual({ island, what: "raid" });
      // It hasn't landed yet, so nothing is settled.
      expect(raids(events)).toEqual([]);
      expect(holding).toMatchObject({ stability: 75, raid: { strength } });
      expect(dist(boat.ship, game.ship)).toBeLessThan(RAIDS.near);
      for (const i of game.world.islands) {
        const angle = Math.atan2(boat.ship.y - i.y, boat.ship.x - i.x);
        const off = dist(i, boat.ship) - coastRadius(i, angle);
        expect(off).toBeGreaterThan(HULLS[boat.ship.kind].radius);
      }
    }
  });

  const handsAtStart = (events: GameEvent[]) =>
    ofType(events, "battle-joined")[0]?.start.fighters[1]?.began ?? 0;

  /** How far the ship is off the coast. */
  function standOff(game: Game, island: number, off: number): void {
    const { x, y, coast } = islandById(game.world, island);
    Object.assign(game.ship, { x: x + (coast[0] as number) + off, y, anchored: false });
  }

  it("is the island's if they are too far off, or unarmed", () => {
    const near = defended();
    standOff(near.game, near.island, RAIDS.near - 5);
    land(near.game);
    expect(near.game.stake).not.toBeNull();
    const far = defended();
    standOff(far.game, far.island, RAIDS.near + 5);
    const unarmed = defended({}, { ...CUTTER, gear: ["sails"] });
    for (const { game } of [far, unarmed]) {
      expect(raids(land(game))).toHaveLength(1);
      expect([game.battle, game.stake, nobodySent(game)]).toEqual([null, null, true]);
    }
  });

  it("is the island's if they are busy talking", () => {
    const { game } = defended();
    meet(game, addBoat(game, "trader"));
    expect(raids(land(game))).toHaveLength(1);
    expect([game.battle, game.stake]).toEqual([null, null]);
  });

  it("is only one of two that land at the same moment", () => {
    const { game, island } = defended();
    const other = islandsIn(game, regionOf(game, island))[1] as number;
    hold(game, other, { raid: raid(5) });
    const place = islandById(game.world, island);
    Object.assign(islandById(game.world, other), { x: place.x, y: place.y });
    const events = land(game);
    expect(game.stake).toEqual({ island, what: "raid" });
    expect(raids(events).map((e) => e.island)).toEqual([other]);
    expect(sent(game)).toBeDefined();
  });

  it("stops time in the middle of play, and everything else with it", () => {
    const { game } = defended();
    game.tick = 9000 - 1;
    const events = step(game, []);
    expect(ofType(events, "battle-joined")).toHaveLength(1);
    expect(game.tick).toBe(9000);
    expect(game.battle).not.toBeNull();
    step(game, []);
    expect(game.tick).toBe(9000);
  });
});

describe("a raid met at sea", () => {
  const expectHeld = ({ holding, island, game }: ReturnType<typeof held>, events: GameEvent[]) => {
    expect(raids(events)).toEqual([{ type: "raid", island, held: true, hands: 0, lost: {} }]);
    expect(holding).toMatchObject({ stability: 75 + RAIDS.beaten, garrison: 1, raid: null });
    expect(holding.rested).toBe(game.tick + ticksIn(RAIDS.rest));
  };

  it.each(["sink", "loot", "release", "commandeer"] as const)(
    "is held once the raiders are beaten, and none are left about: %s",
    (choose) => {
      const all = defended({ garrison: 1 });
      const { game } = all;
      land(game);
      const theirs = sent(game).ship;
      expect(raids(END.win(game))).toEqual([]);
      const events = spoils(game, choose);
      expectHeld(all, events);
      expect([game.stake, game.battle, nobodySent(game)]).toEqual([null, null, true]);
      expect(game.ship === theirs).toBe(choose === "commandeer");
    },
  );

  it("is held if they think better of it", () => {
    const all = defended({ garrison: 1 });
    land(all.game);
    expectHeld(all, END.theyFlee(all.game));
    expect([all.game.stake, nobodySent(all.game)]).toEqual([null, true]);
  });

  it.each(["flee", "lose"] as const)("lands after all if the player goes: %s", (how) => {
    const stores = noGoods({ ore: 8 });
    const all = defended({ garrison: 0, stage: "raids", stores });
    const { game, island, holding } = all;
    land(game);
    const { losses } = game;
    // With nobody there to stop them, and luck of one in fifty.
    const events = END[how](game);
    expect(raids(events)).toEqual([
      { type: "raid", island, held: false, hands: 0, lost: { ore: 4 } },
    ]);
    expect(holding).toMatchObject({ stability: 75 - RAIDS.takes.stability, raid: null });
    expect(game.losses).toBe(losses + (how === "lose" ? 1 : 0));
    expect([game.stake, game.battle, nobodySent(game)]).toEqual([null, null, true]);
  });

  it("lands with only the strength it has left", () => {
    let kept = 0;
    for (let i = 0; i < 30; i++) {
      const { game } = defended({ garrison: 2, raid: raid(8) }, CUTTER, `left ${i}`);
      land(game);
      if (!game.battle) continue;
      // A crew of ten becomes one: two hands and the islanders can manage that.
      Object.assign(sent(game).ship, { hands: 1, hull: 45, rig: 0 });
      if (raids(END.flee(game))[0]?.held) kept++;
    }
    expect(kept).toBeGreaterThan(24);
  });

  it("can be lost before the player has had a turn, and is settled all the same", () => {
    let quick = 0;
    for (let i = 0; i < 40; i++) {
      const weak = { kind: "skiff", hands: 1, hull: 5, gear: ["muskets"] } satisfies Partial<Ship>;
      const { game, holding } = defended({ raid: raid(8) }, weak, `quick ${i}`);
      game.tick = 8999;
      game.region = regionOf(game, holding.island);
      const events = step(game, []);
      if (game.battle) continue;
      quick++;
      expect(over(events)).toEqual(["lost"]);
      expect(raids(events)).toHaveLength(1);
      expect([holding.raid, game.stake, nobodySent(game)]).toEqual([null, null, true]);
      // They wash up somewhere else, and that is where they are.
      expect(ofType(events, "entered-region")).toEqual([]);
      expect(game.region).toBe(regionOf(game, game.home));
    }
    expect(quick).toBeGreaterThan(0);
  });
});

// One whose militia is worth fighting: 3.5, where others have as little as 2.
const PORT = gameInPort("harbour d");

/** At anchor in a free port, with a good ship. */
function atPort(ship: Partial<Ship> = CUTTER) {
  const { game, port } = structuredClone(PORT);
  // The copy's port is a copy as well.
  const here = game.world.ports.find((p) => p.island === port.island);
  if (!here) throw new Error("no port");
  Object.assign(game.ship, structuredClone(ship));
  return { game, port: here, island: here.island };
}

const attack = (game: Game) => obey(game, { type: "assault" });

describe("the militia of a free port", () => {
  it("is as strong as its band says, on every planet, and is not the same everywhere", () => {
    const all: Record<string, number[]> = { easy: [], middling: [], hard: [] };
    for (const seed of ["one", "two", "three", "four", "five", "six"]) {
      const game = newGame(seed);
      game.domains = [];
      for (const { island } of game.world.ports) {
        const ring = bandOf(seaOf(game.world.regions, regionOf(game, island)));
        const strength = militiaOf(game, island);
        const [least, most] = ASSAULT.militia[ring];
        expect(strength).toBeGreaterThanOrEqual(least - 1e-9);
        expect(strength).toBeLessThanOrEqual(most + 1e-9);
        all[ring]?.push(strength);
      }
      const here = game.world.ports.map((p) => militiaOf(game, p.island));
      expect(new Set(here).size).toBeGreaterThan(here.length / 2);
    }
    for (const ring of RINGS) {
      const [least, most] = ASSAULT.militia[ring];
      const found = all[ring] as number[];
      expect(Math.max(...found) - Math.min(...found)).toBeGreaterThan((most - least) * 0.6);
    }
  });

  it("is the same whenever the player looks, and is what they then face", () => {
    const { game, island } = atPort();
    const before = structuredClone(game);
    const strength = militiaOf(game, island);
    expect(game).toEqual(before);
    game.rng = seedRng("something else entirely");
    game.tick += 5000;
    expect(militiaOf(parseSave(writeSave(game)), island)).toBe(strength);
    attack(game);
    expect(strengthOf(sent(game).ship)).toBe(strength);
  });
});

describe("while a raid is being fought", () => {
  it("nobody else sails up, even in the tick it began", () => {
    const { game } = defended({ raid: { lands: 9000, strength: 5 } });
    const pirate = addBoat(game, "pirate", { kind: "cutter", hands: 10 }, { mood: "chasing" });
    // The next tick is one on which raids are looked at.
    game.tick = 9000 + TICKS_PER_SECOND / 2 - 1;
    const before = structuredClone(pirate);
    const events = step(game, []);
    expect(ofType(events, "battle-joined")).toHaveLength(1);
    expect(game.meeting).toBeNull();
    expect(game.boats.find((b) => b.id === pirate.id)).toEqual(before);
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("the island can't be let go from under it", () => {
    const { game, island } = defended();
    expect(ofType(land(game), "battle-joined")).toHaveLength(1);
    expect(obey(game, { type: "abandon", island })).toEqual(refuse("engaged"));
    expect(holdingOn(game, island)).toBeDefined();
  });
});

describe("attacking a free port", () => {
  it.each([
    ["play:Trivet Major", "ship", "won"],
    ["play:Trivet Major", "rig", "lost"],
    ["port held", "ship", "lost"],
    ["port held", "rig", "lost"],
  ] as const)(
    "settles the lone hand's assault within 20 turns (%s, %s)",
    (luck, target, result) => {
      const { game } = gameInPort("Trivet Major");
      game.rng = seedRng(luck);
      Object.assign(game.ship, { hull: 3, rig: 70, hands: 1, gear: ["muskets"] });
      Object.assign(game.ship.hold, { timber: 5, canvas: 4 });
      expect(ofType(attack(game), "battle-joined")).toHaveLength(1);
      const events: GameEvent[] = [];
      for (let i = 0; i < 20 && game.battle?.stage === "fight"; i++) {
        if (i === 1 && target === "rig") order(game, { do: "aim", target });
        events.push(...order(game, { do: "end" }));
      }
      expect(over(events)).toEqual([result]);
    },
  );

  it("needs a free port, muskets, and a port that isn't ready for it", () => {
    const { game, port, island } = atPort({ ...CUTTER, gear: [] });
    const expectRefusal = (why: Parameters<typeof refuse>[0]) => {
      const before = structuredClone(game);
      expect(attack(game)).toEqual(refuse(why));
      expect(game).toEqual(before);
    };
    expectRefusal("unarmed");
    game.ship.gear = ["muskets"];
    game.wary = [{ island: port.island, until: game.tick + 1 }];
    expectRefusal("on-guard");
    expect(claimsHere(game).find((c) => c.how === "force")?.bar).toBe("on-guard");
    game.wary = [{ island: port.island, until: game.tick }];
    expect(claimsHere(game).find((c) => c.how === "force")?.bar).toBeNull();
    game.ship.anchored = false;
    expectRefusal("not-now");
    game.ship.anchored = true;
    takeIsland(game, island, "agreement");
    expectRefusal("not-now");
  });

  it("starts a fight about it, with the player going first and traders making themselves scarce", () => {
    const { game, island } = atPort();
    const trader = addBoat(game, "trader");
    const events = attack(game);
    expect(ofType(events, "battle-joined")).toMatchObject([
      { boat: sent(game).id, first: "you", type: "battle-joined" },
    ]);
    expect(sent(game).kind).toBe("militia");
    expect(game.stake).toEqual({ island, what: "assault" });
    expect(game.battle?.turn).toBe(0);
    expect(trader.mood).toBe("fleeing");
    expect(game.holdings).toEqual([]);
    expect(attack(game)).toEqual(refuse("engaged"));
  });

  it.each(["win", "flee"] as const)("costs goodwill across the region, once: %s", (how) => {
    const { game, island } = atPort();
    const region = regionOf(game, island);
    const near = game.world.ports.filter((p) => regionOf(game, p.island) === region);
    expect(near.length).toBeGreaterThan(1);
    for (const p of game.world.ports) p.goodwill = 90;
    const sour = near.at(-1);
    if (sour) sour.goodwill = 5;
    const expectCost = () => {
      for (const p of game.world.ports)
        expect(p.goodwill).toBe(
          p === sour ? 5 + CLAIM.force : near.includes(p) ? 90 + CLAIM.force : 90,
        );
    };
    attack(game);
    expectCost();
    END[how](game);
    if (how === "win") spoils(game, "release");
    expectCost();
  });

  it.each(["sink", "loot", "release", "commandeer"] as const)(
    "takes the island once it is won, after the spoils: %s",
    (choose) => {
      const { game, island } = atPort();
      attack(game);
      const theirs = sent(game).ship;
      END.win(game);
      expect(game.holdings).toEqual([]);
      const events = spoils(game, choose);
      expect(events.map((e) => e.type)).toEqual(["spoils", "claimed"]);
      expect(game.holdings).toMatchObject([
        { island, how: "force", stability: STABILITY.start.force, garrison: 0 },
      ]);
      expect([game.stake, game.battle, nobodySent(game)]).toEqual([null, null, true]);
      expect(game.ship === theirs).toBe(choose === "commandeer");
      expect(game.wary).toEqual([]);
    },
  );

  it.each(["sink", "loot", "release", "commandeer"] as const)(
    "can be saved with their ship seen to and a friend of theirs still waiting: %s",
    (choose) => {
      const { game, island } = atPort();
      attack(game);
      const friend = addBoat(game, "patrol", { hands: 1 });
      const { fighters } = game.battle as NonNullable<Game["battle"]>;
      const theirs = fighters[1] as Fighter;
      fighters.push({ ...theirs, boat: friend.id, at: { q: -5, r: 0 }, out: "struck" });
      END.win(game);
      expect(game.battle?.stage).toBe("spoils");
      expect(spoils(game, choose).map((e) => e.type)).toEqual(["spoils"]);
      expect(game.stake).toEqual({ island, what: "assault" });
      expect(findFault(game)).toBeNull();
      const again = parseSave(writeSave(game));
      expect(spoils(again, "release").map((e) => e.type)).toEqual(["spoils", "claimed"]);
      expect([again.stake, nobodySent(again)]).toEqual([null, true]);
      expect(findFault(again)).toBeNull();
    },
  );

  it("takes it if they run, too", () => {
    const { game, island } = atPort();
    attack(game);
    const events = END.theyFlee(game);
    expect(events.at(-1)).toEqual({ type: "claimed", island, how: "force" });
    expect([game.stake, nobodySent(game)]).toEqual([null, true]);
  });

  it.each(["flee", "lose"] as const)("gets nothing, and a wait, if it fails: %s", (how) => {
    const { game, port } = atPort();
    attack(game);
    END[how](game);
    expect(game.holdings).toEqual([]);
    expect([game.stake, game.battle, nobodySent(game)]).toEqual([null, null, true]);
    expect(game.wary).toEqual([{ island: port.island, until: game.tick + ticksIn(ASSAULT.wary) }]);
    anchorBy(game, islandById(game.world, port.island));
    Object.assign(game.ship, structuredClone(CUTTER));
    expect(attack(game)).toEqual(refuse("on-guard"));
    expect(parseSave(writeSave(game))).toEqual(game);
    game.tick += ticksIn(ASSAULT.wary);
    expect(ofType(attack(game), "battle-joined")).toHaveLength(1);
  });
});

describe("a save made in the middle of it", () => {
  /** Play both on in the same way, saving and loading one of them at every turn. */
  function playOn(game: Game, turns: number): GameEvent[] {
    let copy = parseSave(writeSave(game));
    expect(copy).toEqual(game);
    const all: GameEvent[] = [];
    for (let i = 0; i < turns; i++) {
      const next = (g: Game): GameEvent[] => {
        if (g.battle?.stage === "spoils") return spoils(g, "loot");
        const near = order(g, { do: "board", at: 1 });
        return g.battle ? [...near, ...order(g, { do: "end" })] : near;
      };
      const play = (g: Game) =>
        g.battle ? next(g) : Array.from({ length: TICKS_PER_SECOND }, () => step(g, [])).flat();
      const events = play(game);
      expect(play(copy)).toEqual(events);
      copy = parseSave(writeSave(copy));
      expect(copy).toEqual(game);
      all.push(...events);
    }
    return all;
  }

  it("goes on the same with raiders on their way, through the fight and out of it", () => {
    const { game } = defended({ garrison: 2, raid: { lands: 9000 + 45, strength: 4 } });
    const events = playOn(game, 25);
    expect(ofType(events, "battle-joined").length).toBeGreaterThan(0);
    expect(raids(events)).toHaveLength(1);
  });

  it("goes on the same in an assault", () => {
    const { game } = atPort();
    attack(game);
    const events = playOn(game, 25);
    expect(over(events)).toHaveLength(1);
    expect(game.stake).toBeNull();
  });

  it.each(["raid", "assault"] as const)("never has more people than hands: %s", (what) => {
    let fallen = 0;
    for (let i = 0; i < 2; i++) {
      const { game } =
        what === "raid"
          ? defended({ garrison: 2, raid: { lands: 9000 + 45, strength: 8 } }, CUTTER, `lost ${i}`)
          : atPort();
      // A well-defended port, so that the assault costs hands.
      if (what === "assault") {
        const port = game.world.ports.find(
          (p) =>
            game.world.regions[regionOf(game, p.island)]?.ring === "inner" &&
            !game.domains.some((d) => d.island === p.island),
        );
        if (!port) throw Error("no independent inner port");
        anchorBy(game, islandById(game.world, port.island));
        game.region = regionOf(game, port.island);
      }
      game.people = ROLE_IDS.map((role) => ({
        name: `The ${role}`,
        role,
        trait: "swift",
        owed: 0,
      }));
      game.ship.hands = ROLE_IDS.length + 1;
      game.rng = seedRng(`${what} ${i}`);
      if (what === "assault") attack(game);
      fallen += ofType(playOn(game, 25), "person-lost").length;
    }
    expect(fallen).toBeGreaterThan(0);
  });

  it("holds whatever happens to the islands while nobody is near", () => {
    const { game } = held({ stage: "raids", stability: 30, garrison: 3 });
    for (const i of islandsIn(game, regionOf(game, game.holdings[0]?.island ?? -1)).slice(1, 6))
      hold(game, i, { stage: "unrest", stability: 15, garrison: 2 });
    const copy = parseSave(writeSave(game));
    const run = (g: Game) =>
      Array.from({ length: 2400 }, () => {
        g.tick += TICKS_PER_SECOND / 2;
        return passRaids(g, TICKS_PER_SECOND / 2 / ticksIn(1));
      }).flat();
    const events = run(game);
    expect(raids(events).length).toBeGreaterThan(3);
    expect(run(copy)).toEqual(events);
    expect(copy).toEqual(game);
  });
});

it.each(["Theirs", "Blot", "Crape", "Offence", "Dry", "Qarit"])(
  "protects a written claim at %s even from a raid already on the way",
  (name) => {
    const game = embark("claims");
    const island = game.world.islands.find((i) => i.name === name);
    if (!island) throw Error(name);
    if (name === "Qarit") burnTemple(game, island.id);
    takeIsland(game, island.id, "agreement");
    const h = holdingOn(game, island.id);
    if (!h) throw Error(name);
    h.raid = { lands: game.tick + ticksIn(1), strength: 5 };
    const loaded = parseSave(writeSave(game));
    expect(passRaids(loaded, 0)).toEqual([]);
    expect.soft(holdingOn(loaded, island.id)?.raid).toBeNull();
    h.raid = null;
    expect.soft(raidChance(game, h)).toBe(0);
    expect.soft(passRaids(game, 1000)).toEqual([]);
    h.raid = null;
    atWar(game, "bureau");
    expect(launchAt(game, "bureau", h, 6)).toEqual([]);
  },
);
