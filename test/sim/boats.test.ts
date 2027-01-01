import { deepStrictEqual } from "node:assert/strict";
import { describe, expect, it } from "vitest";
import { BOAT_NAMES, BOATS, type BoatClass, type BoatKind, TRAFFIC } from "../../src/content/boats";
import { FITTINGS, GADGETS } from "../../src/content/fittings";
import type { Gear } from "../../src/content/goods";
import { HULL_IDS, HULLS, SLOTS } from "../../src/content/hulls";
import { PERKS, type PerkId } from "../../src/content/perks";
import { TRADE_IDS, TRADES, type Trade, type TradeId } from "../../src/content/trades";
import { DISC } from "../../src/content/tuning";
import { accost, boatInReach, boatsInSight, fitOut, match, scatter } from "../../src/sim/boats";
import { noGoods, roomIn, weightOf } from "../../src/sim/cargo";
import { canReach } from "../../src/sim/depths";
import { windAt } from "../../src/sim/fields";
import { barToFit, freeSlots, mostHands } from "../../src/sim/fittings";
import { type Game, newGame, step } from "../../src/sim/game";
import { dist, polar, type Vec } from "../../src/sim/geometry";
import { type BandOrHub, bandOrHub } from "../../src/sim/regions";
import { seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import { type Boat, ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { atCoast, coastRadius, islandById, regionAt } from "../../src/sim/world";
import { addBoat, joinBattle } from "../helpers/fight";
import {
  anchorHome,
  calmWind,
  freshGame,
  gameAt,
  noPowers,
  ofType,
  openSea,
  run,
} from "../helpers/game";

const RINGS = ["easy", "middling", "hard"] as const;

/** Something that can sail there, so that there is a way to it from all round. */
const FIT = { hub: "sloop", easy: "sloop", middling: "sloop", hard: "frigate" } as const;

/** A game with the player at anchor in open water, in the middle of some region of this ring. */
function moored(ring: BandOrHub, seed = "test", make = freshGame): Game {
  const game = make(seed);
  noPowers(game);
  game.boats = [];
  const region = game.world.regions.find(
    (r) => r.ring === "rim" && r.difficulty > 0 && bandOrHub(r) === ring,
  );
  if (!region) throw new Error("no region");
  for (let i = 0; i < 200; i++) {
    const off = polar(i * 2.4, i * 12);
    const at = { x: region.x + off.x, y: region.y + off.y };
    if (game.world.islands.some((l) => dist(l, at) < l.reach + 250)) continue;
    const kind = FIT[ring];
    Object.assign(game.ship, { ...at, kind, hands: HULLS[kind].minHands, anchored: true });
    game.ship.hold.provisions = 40;
    game.region = region.id;
    return game;
  }
  throw new Error("no open water");
}

/** Nobody new turns up: the sea is full of boats too far off and too sleepy to matter. */
function alone(game: Game): Game {
  game.boats = Array.from({ length: 9 }, (_, i) => {
    const off = polar(i / 9, 6000);
    const at = { x: game.ship.x + off.x, y: game.ship.y + off.y };
    return makeBoat(game, "trader", at, { anchored: true });
  });
  return game;
}

function makeBoat(game: Game, kind: BoatKind, at: Vec, ship: Partial<Ship> = {}): Boat {
  const own: Ship = { ...game.ship, hold: noGoods(), gear: [], anchored: false, sail: 2 };
  return {
    id: game.nextBoat++,
    kind,
    name: "Test",
    ship: { ...own, x: at.x, y: at.y, ...ship },
    coin: 20,
    bound: { x: 0, y: 0, island: null },
    mood: "sailing",
    shy: 0,
  };
}

/** Empty sea in the easy band, no islands but home, with one boat this far east of the player. */
function meetingOf(kind: BoatKind, away: number, ship: Partial<Ship> = {}) {
  const game = alone(calmWind(openSea(gameAt({ x: 4000, y: 0 }))));
  game.ship.anchored = true;
  game.ship.gear = ["muskets"];
  game.ship.hold.provisions = 40;
  game.region = regionAt(game.world, game.ship).id;
  setBand(game, "easy");
  const boat = makeBoat(game, kind, { x: 4000 + away, y: 0 }, { gear: ["muskets"], ...ship });
  game.boats.push(boat);
  step(game, []);
  return { game, boat };
}

const setBand = (game: Game, ring: BandOrHub) => {
  const region = game.world.regions[game.region];
  if (region) {
    region.ring = ring === "hub" ? "hub" : "rim";
    region.difficulty = { hub: 9, easy: 1, middling: 3, hard: 5 }[ring];
  }
};

describe("who is afloat", () => {
  it("is the same for the same planet", () => {
    const [a, b] = [moored("middling", "test", newGame), moored("middling", "test", newGame)];
    run(a, 5000);
    run(b, 5000);
    expect(a.boats.length).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });

  it("is still the same after saving and loading half way", () => {
    const whole = moored("middling");
    run(whole, 1500);
    const loaded = JSON.parse(JSON.stringify(whole)) as Game;
    expect(loaded).toEqual(whole);
    run(whole, 1500);
    run(loaded, 1500);
    expect(loaded).toEqual(whole);
  });

  it("always makes a sound save, with somebody alongside or not", () => {
    let talking = 0;
    for (const [i, ring] of [...RINGS, "middling" as const].entries()) {
      const game = moored(ring, `save-${i}`);
      game.ship.gear = ["muskets"];
      for (let t = 0; t < 24; t++) {
        run(game, 60);
        deepStrictEqual(parseSave(writeSave(game)), game);
        if (!game.meeting) {
          const near = game.boats.find((b) => b.shy <= game.tick);
          // Bring somebody alongside now and then, to be talked to, robbed and traded with.
          if (t % 4 !== 0 || !near) continue;
          Object.assign(near.ship, { x: game.ship.x + 100, y: game.ship.y });
          step(game, [{ type: "hail", boat: near.id }]);
          deepStrictEqual(parseSave(writeSave(game)), game);
        }
        talking++;
        step(game, [
          { type: "talk" },
          { type: "barter", way: "buy", good: "provisions", amount: 1 },
          { type: "barter", way: "sell", good: "provisions", amount: 2 },
          { type: "demand" },
        ]);
        deepStrictEqual(parseSave(writeSave(game)), game);
        if (game.meeting) step(game, [{ type: game.meeting.toll === null ? "part" : "pay-toll" }]);
        expect(game.meeting).toBeNull();
      }
    }
    expect(talking).toBeGreaterThan(12);
  });

  it.each(["hub", ...RINGS] as const)("is as many as the %s should have", (ring) => {
    const game = moored(ring === "hub" ? "easy" : ring);
    setBand(game, ring);
    run(game, TRAFFIC.think);
    expect(game.boats).toHaveLength(TRAFFIC.boats[ring]);
  });

  it("is a mix of traders and pirates, except at the hub", () => {
    const kindsIn = (ring: BandOrHub) =>
      Array.from({ length: 12 }, (_, i) => {
        const game = moored("easy", `mix-${i}`);
        setBand(game, ring);
        run(game, TRAFFIC.think);
        return game.boats.map((b) => b.kind);
      }).flat();
    const share = (kinds: BoatKind[]) => kinds.filter((k) => k === "pirate").length / kinds.length;
    expect(share(kindsIn("hub"))).toBe(0);
    const inner = share(kindsIn("easy"));
    expect(inner).toBeCloseTo(TRAFFIC.pirates.easy, 0.7);
    expect(share(kindsIn("hard"))).toBeGreaterThan(inner);
  });

  it("never has more than its share of pirates, however long they stay", () => {
    const game = moored("middling");
    for (let i = 0; i < 40; i++) {
      // Whoever isn't a pirate sails off and is replaced.
      game.boats = game.boats.filter((b) => b.kind === "pirate");
      run(game, TRAFFIC.think);
      game.meeting = null;
    }
    const most = Math.ceil(TRAFFIC.pirates.middling * TRAFFIC.boats.middling);
    expect(game.boats.filter((b) => b.kind === "pirate")).toHaveLength(most);
  });

  it("appear out of sight, in open water, away from the rim", () => {
    for (const ring of RINGS)
      for (let i = 0; i < 6; i++) {
        const game = moored(ring, `appear-${i}`);
        // The best eyes there are: these two make islands and boats visible three times as far off.
        if (i % 2 === 1)
          game.trades = [
            { id: "log", until: 1e6, to: null },
            { id: "gull", until: 1e6, to: null },
          ];
        run(game, TRAFFIC.think);
        expect(game.boats.length).toBeGreaterThan(0);
        expect(boatsInSight(game)).toEqual([]);
        for (const { ship } of game.boats) {
          expect(dist(ship, game.ship)).toBeGreaterThan(TRAFFIC.appear[0] - 10);
          expect(dist(ship, game.ship)).toBeLessThan(TRAFFIC.gone);
          expect(Math.hypot(ship.x, ship.y)).toBeLessThan(DISC.radius - TRAFFIC.safe + 10);
          for (const l of game.world.islands) expect(dist(ship, l)).toBeGreaterThan(l.reach);
        }
      }
  });

  it("forgets the ones left far behind, and replaces them", () => {
    const game = moored("easy");
    run(game, TRAFFIC.think);
    const [far, near] = game.boats as [Boat, Boat];
    Object.assign(far.ship, { x: game.ship.x + TRAFFIC.gone + 100, anchored: true });
    run(game, TRAFFIC.think);
    expect(game.boats).not.toContain(far);
    expect(game.boats).toContain(near);
    expect(game.boats).toHaveLength(TRAFFIC.boats.easy);
  });

  it("forgets one that is done with the player sooner, once it is out of sight", () => {
    const game = moored("easy");
    game.quiet = Number.POSITIVE_INFINITY;
    const at = (off: number, rest: Partial<Boat> = {}) =>
      addBoat(game, "trader", { x: game.ship.x + off, y: game.ship.y, anchored: true }, rest);
    const shy = game.tick + ticksIn(1);
    const seen = at(TRAFFIC.sight - 200, { shy });
    const gone = at(TRAFFIC.shunned + 100, { shy });
    const open = at(TRAFFIC.shunned + 100);
    run(game, TRAFFIC.think);
    expect(game.boats).toContain(seen);
    expect(game.boats).toContain(open);
    expect(game.boats).not.toContain(gone);
  });

  it("drops a boat that strays toward the edge", () => {
    const game = moored("hard");
    run(game, TRAFFIC.think);
    const boat = game.boats[0] as Boat;
    // Out of the player's sight.
    const out = Math.atan2(game.ship.y, game.ship.x) + 0.25;
    Object.assign(boat.ship, polar(out, DISC.radius - TRAFFIC.lost + 50));
    run(game, TRAFFIC.think);
    expect(game.boats).not.toContain(boat);
  });

  it("but not while the player is looking at it, unless it is about to go over", () => {
    const { game, boat } = meetingOf("trader", 300, { anchored: true });
    const out = (share: number) => {
      game.ship.x = DISC.radius * share - 300;
      boat.ship.x = DISC.radius * share;
      run(game, TRAFFIC.think);
      return game.boats.includes(boat);
    };
    expect(out(1 - (TRAFFIC.lost - 336) / DISC.radius)).toBe(true);
    expect(out(1 - TRAFFIC.over / 2 / DISC.radius)).toBe(false);
  });

  it("aren't called what a ship of the player's is, wherever that is kept", () => {
    const game = moored("easy");
    const names = BOAT_NAMES.first.flatMap((a) => BOAT_NAMES.last.map((b) => `${a} ${b}`));
    const [free, called, ...kept] = names as [string, string, ...string[]];
    Object.assign(game, { called, boats: [] });
    const ship = structuredClone(game.ship);
    game.laidUp = kept.map((name) => ({
      called: name,
      ship,
      island: game.home,
      ready: 0,
      how: "kept",
    }));
    const build = { kind: "skiff", hands: 2, hull: 100, rig: 100, gear: [] } as const;
    const at = { x: ship.x + 900, y: ship.y };
    const boat = fitOut(game, seedRng("name"), "trader", "easy", { ...build, gear: [] }, at);
    expect(boat.name).toBe(free);
  });

  it("are kept as far as the player can see, with the eyes of whoever is aboard", () => {
    const { game, boat } = meetingOf("trader", 300, { anchored: true });
    game.ship.x = DISC.radius - TRAFFIC.lost + 336 - TRAFFIC.sight * 1.2;
    game.ship.y = 0;
    Object.assign(boat.ship, { x: DISC.radius - TRAFFIC.lost + 336, y: 0 });
    const kept = (trades: Game["trades"]) => {
      const copy = structuredClone({ ...game, trades });
      run(copy, TRAFFIC.think);
      return copy.boats.some((b) => b.id === boat.id);
    };
    const sharp = TRADE_IDS.filter((id) => ((TRADES[id] as Trade).effects.sight ?? 1) >= 1.5);
    expect(kept([])).toBe(false);
    expect(kept([{ id: sharp[0] as TradeId, until: null, to: null }])).toBe(true);
  });

  it("nobody hails somebody who is in a fight", () => {
    const { game, boat } = meetingOf("pirate", 100, {});
    joinBattle(game, addBoat(game, "pirate"));
    expect(accost(game, boat)).toEqual([]);
    expect(game.meeting).toBeNull();
  });

  it("have different names, enough hands, some coin, and holds that aren't too full", () => {
    for (const ring of RINGS)
      for (let i = 0; i < 8; i++) {
        const game = moored(ring, `crew-${i}`);
        run(game, TRAFFIC.think);
        expect(new Set(game.boats.map((b) => b.name)).size).toBe(game.boats.length);
        for (const { ship, coin, kind } of game.boats) {
          const hull = HULLS[ship.kind];
          expect(ship.hands).toBeGreaterThanOrEqual(hull.minHands);
          expect(ship.hands).toBeLessThanOrEqual(mostHands(ship));
          expect(weightOf(ship.hold)).toBeLessThanOrEqual(roomIn(ship));
          expect(Object.values(ship.hold).every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
          expect(weightOf(ship.hold)).toBeGreaterThan(0);
          const [least, most] = BOATS[kind].coin;
          const size = hull.hold / HULLS.skiff.hold;
          expect(coin).toBeGreaterThanOrEqual(Math.floor(least * size));
          expect(coin).toBeLessThanOrEqual(Math.ceil(most * size));
        }
      }
  });
});

/** Every kind there is but those that keep the machine, which are met nowhere else, and matched otherwise. */
const AT_SEA = Object.values<BoatClass>(BOATS).filter((cls) => !cls.built);

describe("how strong they are", () => {
  const skiff = { kind: "skiff", hull: 100, rig: 100 } as const;
  const cutter = { kind: "cutter", hull: 100, rig: 100 } as const;
  const players = {
    "three with nothing": strengthOf({ ...skiff, hands: 3, gear: [] }),
    "three with muskets": strengthOf({ ...skiff, hands: 3, gear: ["muskets"] }),
    "a full skiff": strengthOf({ ...skiff, hands: 5, gear: ["muskets"] }),
    "a full cutter": strengthOf({ ...cutter, hands: 10, gear: ["muskets"] }),
  };

  describe.each(RINGS)("in the %s band", (ring) => {
    it.each(Object.entries(players))("suits %s", (_, mine) => {
      const rng = seedRng(ring);
      const [least, most] = TRAFFIC.match[ring];
      for (const cls of AT_SEA)
        for (let i = 0; i < 200; i++) {
          const boat = match(rng, cls, ring, TRAFFIC.match[ring], mine);
          const ratio = strengthOf(boat) / mine;
          expect(ratio).toBeGreaterThan(least - 1e-9);
          expect(ratio).toBeLessThan(most + 1e-9);
          expect(boat.hands).toBeGreaterThanOrEqual(HULLS[boat.kind].minHands);
          for (const part of [boat.hull, boat.rig]) {
            expect(part).toBeGreaterThan(TRAFFIC.worn - 1e-6);
            expect(part).toBeLessThanOrEqual(100);
          }
        }
    });
  });

  /** Everything that fits, for as many hands as there are berths. */
  const bristling = (kind: Ship["kind"]) => {
    const gear: Gear[] = [];
    for (const id of ["muskets", ...Array(5).fill("guns"), "strakes", "strakes", "bunks"] as Gear[])
      if (barToFit({ kind, gear }, id) === null) gear.push(id);
    return { kind, gear, hands: mostHands({ kind, gear }), hull: 100, rig: 100 };
  };

  it.each(HULL_IDS)("gives a player in a %s somebody to face, wherever they are", (kind) => {
    const { minHands, maxHands } = HULLS[kind];
    const plain = { kind, gear: ["muskets"] as Gear[], hull: 100, rig: 100 };
    const rng = seedRng(kind);
    for (const ship of [
      { ...plain, hands: minHands },
      { ...plain, hands: maxHands },
      bristling(kind),
    ])
      for (const ring of RINGS)
        for (const cls of [BOATS.trader, BOATS.pirate])
          for (let i = 0; i < 25; i++) {
            const mine = strengthOf(ship);
            const [least, most] = TRAFFIC.match[ring];
            const boat = match(rng, cls, ring, [least, most], mine);
            const ratio = strengthOf(boat) / mine;
            expect(ratio).toBeLessThan(most + 1e-9);
            // There is nothing bigger, and near the middle, nothing as big.
            const top = kind === "leviathan";
            expect(ratio).toBeGreaterThan(top ? least * 0.65 : least - 1e-9);
            expect(boat.kind === "leviathan" && ring !== "hard").toBe(false);
            for (const slot of SLOTS) expect(freeSlots(boat, slot)).toBeGreaterThanOrEqual(0);
            expect(boat.hands).toBeLessThanOrEqual(mostHands(boat));
          }
  });

  it("finds the nearest there is when nothing will do", () => {
    const strongest = match(seedRng("top"), BOATS.pirate, "middling", [0.9, 1.1], 5000);
    expect(strongest).toMatchObject({ kind: "frigate", hull: 100, rig: 100 });
    expect(strongest.hands).toBeGreaterThanOrEqual(HULLS.frigate.maxHands);
  });

  it("puts guns only on hulls that take them, and leaves skiffs plain", () => {
    const rng = seedRng("fitting out");
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const mine = 1 + (i % 60);
      const { kind, gear } = match(rng, BOATS.pirate, "hard", TRAFFIC.match.hard, mine, 0);
      if (kind === "skiff") expect(gear).toEqual(["muskets"]);
      for (const id of gear) seen.add(id);
    }
    for (const id of ["guns", "chaser", "grapnels", "strakes", "netting"])
      expect(seen).toContain(id);
    // Traders are mostly as unarmed as they were.
    const armed = Array.from(
      { length: 600 },
      () => match(rng, BOATS.trader, "middling", TRAFFIC.match.middling, 8, 0).gear,
    ).filter((gear) => gear.some((id) => FITTINGS[id].slot === "arms"));
    expect(armed.length / 600).toBeGreaterThan(0.25);
    expect(armed.length / 600).toBeLessThan(0.65);
  });

  it("puts a gadget aboard as often as it should", () => {
    const rng = seedRng("gadgets");
    const odd = (chance?: number) =>
      Array.from({ length: 700 }, () =>
        match(rng, BOATS.pirate, "hard", TRAFFIC.match.hard, 8, chance),
      ).filter(({ gear }) => gear.some((id) => FITTINGS[id].slot === "gadget")).length / 700;
    expect(odd(0)).toBe(0);
    expect(Math.abs(odd() - GADGETS.boat.hard)).toBeLessThan(0.05);
  });

  it("keeps the big hulls for the outer rings, and the biggest for the rim", () => {
    for (const { hulls } of AT_SEA) {
      expect(Object.keys(hulls.easy).toSorted()).not.toContain("sloop");
      expect(hulls.easy.brig ?? hulls.easy.frigate ?? hulls.easy.leviathan).toBeUndefined();
      expect(hulls.middling.leviathan).toBeUndefined();
      // The Gatherers hunt in one easy sea and always come in skiffs.
      if (hulls === BOATS.gatherer.hulls)
        expect(hulls).toEqual({ easy: { skiff: 1 }, middling: { skiff: 1 }, hard: { skiff: 1 } });
      else expect(hulls.middling.sloop).toBeGreaterThan(0);
      expect(hulls.middling.frigate ?? 0).toBeLessThan(0.2);
      expect(hulls.hard.leviathan ?? 0).toBeLessThan(0.05);
    }
  });

  it("uses the whole of the range", () => {
    const rng = seedRng("range");
    const mine = players["three with muskets"];
    const ratios = Array.from(
      { length: 400 },
      () => strengthOf(match(rng, BOATS.pirate, "middling", TRAFFIC.match.middling, mine)) / mine,
    );
    expect(Math.min(...ratios)).toBeLessThan(TRAFFIC.match.middling[0] + 0.1);
    expect(Math.max(...ratios)).toBeGreaterThan(TRAFFIC.match.middling[1] - 0.1);
  });

  it("settles for the least there is when the player is weaker than anybody", () => {
    const boat = match(seedRng("weak"), BOATS.pirate, "easy", TRAFFIC.match.easy, 0.2);
    expect(boat).toMatchObject({ kind: "skiff", hands: 1, hull: TRAFFIC.worn, rig: TRAFFIC.worn });
  });

  it("is what the boats that turn up have", () => {
    for (const ring of RINGS) {
      const game = moored(ring);
      game.ship.gear = ["muskets"];
      run(game, TRAFFIC.think);
      const [least, most] = TRAFFIC.match[ring];
      expect(game.boats.length).toBeGreaterThan(0);
      for (const { ship } of game.boats) {
        const ratio = strengthOf(ship) / strengthOf(game.ship);
        expect(ratio).toBeGreaterThan(least - 1e-9);
        expect(ratio).toBeLessThan(most + 1e-9);
      }
    }
  });
});

describe("getting about", () => {
  it.each(RINGS)("keeps out of the land and off the rim: %s", (ring) => {
    const game = moored(ring, `long-${ring}`);
    const moves = new Map<number, number>();
    for (let i = 0; i < 200; i++) {
      const was = new Map(game.boats.map((b) => [b.id, { x: b.ship.x, y: b.ship.y }]));
      run(game, 60);
      if (game.meeting) step(game, [{ type: "pay-toll" }]);
      for (const { id, ship } of game.boats) {
        moves.set(id, (moves.get(id) ?? 0) + dist(ship, was.get(id) ?? ship));
        expect(Math.hypot(ship.x, ship.y)).toBeLessThan(DISC.radius - TRAFFIC.lost + 300);
        for (const l of game.world.islands) {
          const d = dist(ship, l);
          if (d > l.reach) continue;
          expect(d).toBeGreaterThan(coastRadius(l, Math.atan2(ship.y - l.y, ship.x - l.x)) - 1);
        }
      }
    }
    // A boat that goes nowhere passes every check above.
    const total = [...moves.values()].reduce((a, b) => a + b, 0);
    expect(total / moves.size).toBeGreaterThan(1500);
  });

  it("takes a trader to a port, where it stays a while and then leaves for another", () => {
    const game = moored("easy", "ports");
    const [here, there] = game.world.islands.filter((i) => i.region === game.region);
    if (!here || !there) throw new Error("no islands");
    game.world.ports = [here, there].map((i) => ({
      island: i.id,
      makes: [],
      lacks: [],
      stock: noGoods(),
      usual: noGoods(),
      goodwill: 0,
    }));
    const at = { x: here.x + here.reach + 600, y: here.y };
    const boat = makeBoat(game, "trader", at);
    boat.bound = { x: here.x + (here.coast[0] as number) + 90, y: here.y, island: here.id };
    game.boats = [boat];
    const calls: number[] = [];
    let stay = 0;
    game.nextEvent = 1e6;
    for (let i = 0; i < 20_000 && calls.length < 2; i++) {
      step(game, []);
      game.meeting = null;
      if (!boat.ship.anchored) continue;
      const port = game.world.islands.find((l) => atCoast(l, boat.ship))?.id ?? -1;
      if (!calls.includes(port)) calls.push(port);
      if (port === here.id) stay++;
    }
    expect(calls).toEqual([here.id, there.id]);
    expect(stay).toBeGreaterThan(60);
  });

  it("sends every trader to a real port, and some get there", () => {
    let called = 0;
    for (const ring of RINGS) {
      const game = moored(ring, `trade-${ring}`);
      const ports = game.world.ports.map((p) => p.island);
      for (let i = 0; i < 60; i++) {
        run(game, 60);
        if (game.meeting) step(game, [{ type: "pay-toll" }]);
        for (const { kind, bound, ship } of game.boats) {
          if (kind !== "trader") continue;
          // One in a small ship keeps to the shallows, where there may be no port but the one it left.
          if (bound?.island === null) {
            const { draft } = HULLS[ship.kind];
            const open = ports.map((id) => islandById(game.world, id));
            expect(open.filter((p) => canReach(game.world, ship, p, draft)).length).toBeLessThan(2);
            continue;
          }
          expect(ports).toContain(bound?.island);
          if (!ship.anchored) continue;
          called++;
          expect(atCoast(islandById(game.world, bound?.island as number), ship)).toBe(true);
        }
      }
    }
    expect(called).toBeGreaterThan(0);
  });

  it("gives traders somewhere to go before there are any ports", () => {
    const game = moored("easy");
    game.world.ports = [];
    run(game, TRAFFIC.think);
    const bounds = game.boats.filter((b) => b.kind === "trader").map((b) => b.bound?.island);
    expect(bounds.length).toBeGreaterThan(0);
    for (const id of bounds) expect(typeof id).toBe("number");
  });

  it("keeps pirates in the player's region, between places at sea", () => {
    const game = moored("hard");
    run(game, TRAFFIC.think);
    const pirates = game.boats.filter((b) => b.kind === "pirate");
    expect(pirates.length).toBeGreaterThan(0);
    const centre = game.world.regions[game.region] as Vec;
    for (const { bound } of pirates) {
      expect(bound?.island).toBeNull();
      expect(dist(bound as Vec, centre)).toBeLessThanOrEqual(TRAFFIC.prowl);
    }
  });
});

describe("a pirate that likes its chances", () => {
  /** How many ticks until it hails, or null if it hasn't within these many seconds. */
  function hailedIn(game: Game, seconds = 40): number | null {
    for (let i = 0; i < seconds * 30; i++)
      if (ofType(step(game, []), "hailed").length > 0) return i;
    return null;
  }

  it("chases, comes alongside, and asks for a share of the player's coin", () => {
    const { game, boat } = meetingOf("pirate", TRAFFIC.chase - 100);
    game.coin = 100;
    run(game, TRAFFIC.think);
    expect(boat.mood).toBe("chasing");
    const events = run(game, 40 * 30);
    expect(ofType(events, "hailed")).toEqual([{ type: "hailed", boat: boat.id, toll: 40 }]);
    expect(game.meeting).toEqual({
      boat: boat.id,
      by: "them",
      toll: 40,
      talked: false,
      demanded: false,
    });
    expect(dist(boat.ship, game.ship)).toBeLessThanOrEqual(TRAFFIC.hail);
  });

  it("asks for a little even from the poor", () => {
    const { game } = meetingOf("pirate", 200);
    game.coin = 3;
    hailedIn(game);
    expect(game.meeting?.toll).toBe(8);
  });

  it("stops time, and is still plain data", () => {
    const { game } = meetingOf("pirate", 200);
    expect(hailedIn(game)).not.toBeNull();
    const { tick } = game;
    run(game, 10);
    expect(game.tick).toBe(tick);
    expect(JSON.parse(JSON.stringify(game))).toEqual(game);
  });

  it("doesn't notice anyone farther off than that", () => {
    const { game, boat } = meetingOf("pirate", TRAFFIC.chase + 300, { anchored: true });
    run(game, 60);
    expect(boat.mood).toBe("sailing");
  });

  it("gives chase from nearer to a ship with a quiet wake, and gives up sooner", () => {
    const { pirates } = PERKS.quiet.effects;
    const moodAt = (far: number, mood: Boat["mood"], ...perks: PerkId[]) => {
      const { game, boat } = meetingOf("pirate", far, { anchored: true });
      Object.assign(game, { perks });
      boat.mood = mood;
      run(game, TRAFFIC.think);
      return boat.mood;
    };
    for (const [from, mood] of [
      [TRAFFIC.chase, "sailing"],
      [TRAFFIC.shake, "chasing"],
    ] as const) {
      const [near, between] = [from * pirates - 100, from * pirates + 100];
      expect(moodAt(between, mood)).toBe("chasing");
      expect(moodAt(between, mood, "quiet")).toBe("sailing");
      expect(moodAt(near, mood, "quiet")).toBe("chasing");
    }
  });

  it("keeps up the chase for longer than it takes to start one, then gives up", () => {
    const { game, boat } = meetingOf("pirate", TRAFFIC.chase - 100);
    run(game, TRAFFIC.think);
    boat.ship.x = game.ship.x + TRAFFIC.shake - 200;
    run(game, TRAFFIC.think);
    expect(boat.mood).toBe("chasing");
    boat.ship.x = game.ship.x + TRAFFIC.shake + 100;
    run(game, TRAFFIC.think);
    expect(boat.mood).toBe("sailing");
  });

  it("leaves anyone much stronger alone", () => {
    const { game } = meetingOf("pirate", 200, { hands: 1 });
    expect(hailedIn(game, 5)).toBeNull();
  });

  it.each([
    ["easy", false],
    ["hub", false],
    ["middling", true],
    ["hard", true],
  ] as const)("in the %s band, robs the unarmed: %s", (ring, robs) => {
    const { game } = meetingOf("pirate", 200);
    setBand(game, ring);
    game.ship.gear = [];
    expect(hailedIn(game, 5) !== null).toBe(robs);
    // Guns are arms too.
    const { game: gunner } = meetingOf("pirate", 200);
    setBand(gunner, ring);
    Object.assign(gunner.ship, { kind: "cutter", gear: ["guns"], hands: 2 });
    expect(hailedIn(gunner, 5)).not.toBeNull();
  });

  it("is put off by who is aboard, not only by how many", () => {
    const { game, boat } = meetingOf("pirate", 200);
    boat.ship.hands = game.ship.hands;
    boat.ship.rig = 70;
    expect(strengthOf(boat.ship) / strengthOf(game.ship)).toBeGreaterThan(TRAFFIC.bold);
    game.people = [{ name: "Ada Pell", role: "surgeon", trait: "brave", owed: 0 }];
    expect(hailedIn(game, 5)).toBeNull();
  });

  it("doesn't follow anyone out toward the rim", () => {
    const { game, boat } = meetingOf("pirate", 200);
    for (const it of [game.ship, boat.ship]) it.x += DISC.radius - TRAFFIC.safe - 3900;
    run(game, TRAFFIC.think);
    expect(boat.mood).toBe("sailing");
  });

  it("hails nobody at anchor in a port", () => {
    const { game, boat } = meetingOf("pirate", 200);
    const home = islandById(game.world, game.home);
    Object.assign(home, { x: game.ship.x, y: game.ship.y });
    anchorHome(game);
    boat.ship.x = game.ship.x + 200;
    boat.ship.y = game.ship.y;
    expect(hailedIn(game, 5)).toBeNull();
    // A foot off the bottom and it is fair game.
    game.ship.anchored = false;
    expect(hailedIn(game, 5)).not.toBeNull();
  });

  it("is only ever one of them at a time", () => {
    const { game, boat } = meetingOf("pirate", 200);
    game.boats.push({ ...structuredClone(boat), id: boat.id + TRAFFIC.think });
    const events = run(game, 60);
    expect(ofType(events, "hailed")).toHaveLength(1);
  });

  it("keeps away afterwards, and so do the others, for less long", () => {
    const { game, boat } = meetingOf("pirate", 200);
    hailedIn(game);
    const other = makeBoat(game, "pirate", { x: 4200, y: 50 }, { gear: ["muskets"] });
    game.boats.push(other);
    step(game, [{ type: "pay-toll" }]);
    expect(hailedIn(game, 20)).toBeNull();
    expect(boat.shy - game.tick).toBeGreaterThan(ticksIn(TRAFFIC.shy) - 700);
    expect(TRAFFIC.quiet).toBeGreaterThanOrEqual(0.5);
    Object.assign(other.ship, { x: 4200, y: 0 });
    Object.assign(boat.ship, { x: 4200, y: 0 });
    game.tick += ticksIn(TRAFFIC.quiet);
    hailedIn(game);
    expect(game.meeting?.boat).toBe(other.id);
  });

  it("holds off while the last one is still being talked about, and not a moment longer", () => {
    const { game, boat } = meetingOf("pirate", 600, { hands: 5 });
    boat.mood = "sailing";
    game.quiet = game.tick + TRAFFIC.think * 4;
    run(game, TRAFFIC.think * 3);
    expect(boat.mood).toBe("sailing");
    run(game, TRAFFIC.think * 3);
    expect(boat.mood).toBe("chasing");
  });
});

describe("a trader", () => {
  it("minds its own business", () => {
    const { game, boat } = meetingOf("trader", 200);
    run(game, 60);
    expect(game.meeting).toBeNull();
    expect(boat.mood).toBe("sailing");
  });

  it("flees from a player it has seen rob someone, and gets over it", () => {
    const { game, boat } = meetingOf("trader", 600);
    const far = makeBoat(game, "trader", { x: 4000, y: TRAFFIC.sight + 200 });
    game.boats.push(far);
    boat.bound = { x: 0, y: 0, island: null };
    scatter(game);
    expect(far.mood).toBe("sailing");
    run(game, 10 * 30);
    expect(boat.mood).toBe("fleeing");
    expect(dist(boat.ship, game.ship)).toBeGreaterThan(900);
    game.tick += ticksIn(TRAFFIC.shy);
    run(game, TRAFFIC.think);
    expect(boat.mood).toBe("sailing");
  });

  it("doesn't flee off the planet", () => {
    const { game, boat } = meetingOf("trader", 0);
    const edge = DISC.radius - TRAFFIC.safe;
    Object.assign(game.ship, { x: edge - 600, y: 0 });
    game.boats = [boat];
    calmWind(game);
    game.world.wind.heading -= windAt(game.world.wind, game.ship, 0).to;
    Object.assign(boat.ship, { x: edge - 200, y: 0 });
    // Keep the fleeing trader in sight so only straying past the edge can remove it.
    scatter(game);
    for (let i = 0; i < 40; i++) {
      game.ship.y = boat.ship.y;
      run(game, 30);
      // It takes some room to turn, but nowhere near enough to be dropped for straying.
      const far = DISC.radius - (TRAFFIC.safe + TRAFFIC.lost) / 2;
      expect(Math.hypot(boat.ship.x, boat.ship.y)).toBeLessThan(far);
    }
    expect(game.boats).toContain(boat);
  });
});

describe("who can be seen and spoken to", () => {
  it("sees as far as it should, and farther with help", () => {
    const { game, boat } = meetingOf("trader", TRAFFIC.sight - 50, { anchored: true });
    expect(boatsInSight(game)).toEqual([boat]);
    boat.ship.x = game.ship.x + TRAFFIC.sight + 50;
    expect(boatsInSight(game)).toEqual([]);
    game.trades = [{ id: "gull", until: 1e6, to: null }];
    expect(boatsInSight(game)).toEqual([boat]);
  });

  it("reaches the nearest that is willing", () => {
    const { game, boat } = meetingOf("trader", 200, { anchored: true });
    const near = makeBoat(game, "trader", { x: 4100, y: 0 });
    game.boats.push(near);
    expect(boatInReach(game)).toBe(near);
    near.shy = game.tick + 1;
    expect(boatInReach(game)).toBe(boat);
    boat.ship.x = game.ship.x + TRAFFIC.hail + 10;
    expect(boatInReach(game)).toBeNull();
  });

  it("reaches nobody from a berth", () => {
    const { game, boat } = meetingOf("trader", 200, { anchored: true });
    anchorHome(game);
    Object.assign(boat.ship, { x: game.ship.x + 50, y: game.ship.y });
    expect(boatInReach(game)).toBeNull();
    game.ship.anchored = false;
    expect(boatInReach(game)).toBe(boat);
  });
});
