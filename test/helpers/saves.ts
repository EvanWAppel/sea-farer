import { type Game, newGame } from "../../src/sim/game";
import { regionOf } from "../../src/sim/regions";
import {
  type Battle,
  type Boat,
  type Domain,
  type Fighter,
  type Holding,
  ticksIn,
} from "../../src/sim/state";
import { anchorAt, siteOf } from "./game";
import { setHome } from "./harbour";
import { emptyIslands, hold } from "./holdings";

/** Somebody else's boat, near the player. */
function boat(game: Game, id: number, kind: Boat["kind"]): Boat {
  const ship = structuredClone(game.ship);
  Object.assign(ship, { x: ship.x + 200 * id, kind: "cutter", hands: 7, rig: 55, anchored: false });
  ship.hold.canvas = 12;
  const bound = { x: 900, y: -400, island: game.world.ports[id]?.island ?? null };
  return { id, kind, name: "Late Heron", ship, coin: 21, bound, mood: "chasing", shy: 40 };
}

/** A game with something in every part of it but a meeting or a battle. */
export function richGame(): Game {
  const game = newGame("rich");
  anchorAt(game, siteOf(game, "timber"));
  Object.assign(game, { tick: 9000, coin: 340, losses: 2, nextBoat: 9 });
  Object.assign(game.ship, { kind: "cutter", rig: 41.5, hull: 77.25, hands: 9 });
  Object.assign(game.ship.hold, { ore: 9, glow: 3 });
  game.ship.gear = ["muskets", "sails"];
  game.stores.planks = 6;
  // Home's queue: metal in hand, and a sloop and the next level waiting behind it.
  game.jobs = [
    { recipe: "metal", ticks: 2000 },
    { hull: "sloop", called: "Next One", ticks: ticksIn(3) },
  ];
  game.xp = 1234.5;
  game.started = "steam";
  // A harbour, halfway to a port, with a market somebody has been at.
  setHome(game, 3);
  game.jobs.push({ level: 4, ticks: ticksIn(3.5) });
  Object.assign(game.harbour.market ?? {}, { timber: 3, metal: 19 });
  game.work = { site: siteOf(game, "timber").id, progress: 0.4 };
  game.trades = [
    { id: "gull", until: 20_000, to: null },
    { id: "debt", until: null, to: null },
    { id: "passenger", until: null, to: game.world.islands.at(-1)?.id ?? null },
  ];
  const [port] = game.world.ports;
  if (!port) throw new Error("no ports");
  port.stock.ore += 7;
  port.goodwill = 62.75;
  game.wary = [{ island: game.world.ports[1]?.island ?? -1, until: 9000 + ticksIn(2) }];
  const [first] = emptyIslands(game).slice(-1);
  const busy = hold(game, first?.id ?? -1, {
    since: 2000,
    visited: 7000,
    stability: 31.5,
    stage: "raids",
    warned: 6000,
    saidHungry: true,
    quiet: 9000 + ticksIn(1),
    garrison: 4,
    buildings: ["workshop", "fort"],
    building: { id: "hall", ready: 12_000 },
    jobs: [
      { recipe: "planks", ticks: 0, left: 2 },
      { recipe: "canvas", ticks: 150 },
    ],
    meal: 0.4,
    making: 0.75,
    raid: { lands: 15_000, strength: 6.5 },
    rested: 9500,
  });
  Object.assign(busy.stores, { provisions: 11, planks: 30 });
  hold(game, port.island, { how: "agreement", since: 8000 });
  game.called = "Second Opinion";
  game.locker = ["guns", "hold", "hold"];
  const kept = { ...structuredClone(game.ship), kind: "brig" as const, hands: 2, gear: [] };
  kept.gear = ["guns", "guns", "hold", "bunks", "engine"] as never[];
  game.laidUp = [
    { called: "Plain Kettle", ship: kept, island: game.home, ready: 3000, how: "kept" },
    {
      called: "Late Again",
      ship: { ...kept, hands: 3, drive: "solar", charge: 0.35 },
      island: game.home,
      ready: 9900,
      how: "coming",
    },
  ];
  game.people = [
    { name: "Ada Pell", role: "cook", trait: "hums", owed: 0 },
    { name: "Bram Wick", role: "gunner", trait: "noble", owed: 6.5 },
  ];
  port.berth = {
    person: { name: "Kit Vane", role: "pilot", trait: "tidy", owed: 0 },
    until: 10_000,
  };
  game.boats = [boat(game, 3, "pirate"), { ...boat(game, 5, "trader"), bound: null }];
  // One at home and one at work, which may not be the same.
  (game.holdings[1] as Holding).buildings = ["office"];
  game.offices = { home: 7000, open: [regionOf(game, port.island)] };
  addPowers(game, port.island);
  addCaptains(game, busy.island);
  addEdge(game);
  Object.assign(game, {
    told: { bottle: { at: 4000, as: "answered" }, rain: { at: 3000 } },
    nextEvent: 9000 + ticksIn(1),
    taught: ["sail"],
  });
  Object.assign(game.sky, {
    systems: [
      {
        id: 1,
        kind: "cloud",
        strength: 1,
        x: 400,
        y: -900,
        reach: 900,
        since: 0,
        until: 20_000,
        told: false,
        ridden: 0,
      },
      {
        id: 4,
        kind: "storm",
        strength: 3,
        x: -7e3,
        y: 60,
        reach: 1500,
        since: 8000,
        until: 9001,
        told: true,
        ridden: 140,
      },
    ],
    next: 5,
    brews: 9100,
    took: { rig: 12.5, hull: 0 },
  });
  addStanding(game);
  return game;
}

/** Two choices made of the five there are at its level, the later one first, and crews that have been somewhere. */
function addStanding(game: Game): void {
  game.perks = ["packing", "hands"];
  game.ship.xp = 312.5;
  for (const { ship } of game.laidUp.slice(1)) ship.xp = 40;
  for (const { ship } of game.captains.slice(0, 1)) ship.xp = 805.25;
}

/** A hub that has been tried once, and one of everything there is at the edge. */
function addEdge(game: Game): void {
  const { tick, world } = game;
  const region = world.regions.length - 1;
  const { x, y } = world.regions[region] ?? { x: 0, y: 0 };
  const land = emptyIslands(game).at(-2);
  if (!land) throw new Error("no empty islands");
  world.landmarks = [{ id: "stairs", island: land.id, told: false }];
  world.hazards = [
    {
      id: 0,
      kind: "light",
      region,
      x,
      y,
      reach: 600,
      phase: 0.25,
      known: true,
      met: true,
      held: 2.5,
    },
    {
      id: 1,
      kind: "wave",
      region,
      x: x + 900,
      y,
      reach: 300,
      phase: 0,
      known: false,
      met: false,
      held: null,
    },
  ];
  world.relics = [
    {
      id: 0,
      kind: "stiller",
      region,
      x,
      y: y + 700,
      until: tick + ticksIn(2),
      known: true,
      toward: 0,
    },
    { id: 1, kind: "ear", region, x, y: y - 700, until: null, known: false, toward: 0 },
  ];
  const site = world.sites.length;
  const ore = siteOf(game, "ore");
  world.sites.push({ ...ore, id: site, region, island: null, x, y, stock: 90, max: 90 });
  const until = tick + ticksIn(0.4);
  const wild = { next: tick, had: 0, site: null };
  game.beasts = [
    { id: 1, kind: "hush", x: 900, y: 900, heading: 1.5, until, known: true, ...wild },
    { id: 2, kind: "visitor", x, y, heading: 0, until, known: false, ...wild, site },
  ];
  game.nextBeast = 3;
  game.hub = { ...game.hub, stage: "open", ready: tick + ticksIn(4), cleared: true, tries: 1 };
}

/** One captain on the way with supplies, unhappy and with an offer, and one with nothing to do. */
function addCaptains(game: Game, island: number): void {
  const { tick, home } = game;
  const ship = { ...structuredClone(game.ship), kind: "cutter" as const, hands: 5, gear: [] };
  Object.assign(ship, { drive: "steam", fire: 0.6 });
  ship.hold.coal = 7;
  const usual = { ship, owed: 0, leg: null, ready: tick, order: null, offer: null };
  game.captains = [
    {
      ...usual,
      id: 1,
      name: "Tamsin Orr",
      habit: "duels",
      loyalty: 15.5,
      owed: 9.25,
      called: "Fair Copy",
      island,
      leg: { from: home, left: tick - 400, lands: tick + 3000 },
      order: { kind: "supply", from: home, to: island },
      offer: { by: "bureau", coin: 120, until: tick + ticksIn(1) },
    },
    {
      ...usual,
      id: 3,
      name: "Hob Lyle",
      habit: "packs",
      loyalty: 60,
      called: "Kettle",
      island: home,
    },
  ];
  // One by one, or they would both have the same ship.
  game.captains = game.captains.map((captain) => structuredClone(captain));
  game.nextCaptain = 4;
  const until = tick + ticksIn(4);
  const [, port] = game.world.ports;
  if (port) port.bridge = { captain: { name: "Ines Marl", habit: "lamps" }, until };
}

/** Two powers at war, one of them with the player, and one of each errand at sea. */
function addPowers(game: Game, island: number): void {
  const { powers, domains, tick } = game;
  const [bureau, salvage, unmoored, attendants] = powers;
  if (!bureau || !salvage || !unmoored || !attendants) throw new Error("no powers");
  bureau.terms.kind = "neutral";
  bureau.wars = ["unmoored"];
  unmoored.wars = ["bureau"];
  Object.assign(unmoored, { view: -80, terms: { kind: "war", until: null, tribute: null } });
  salvage.terms = {
    kind: "truce",
    until: tick + ticksIn(3),
    tribute: { by: "you", coin: 6, until: tick + ticksIn(8) },
  };
  attendants.terms.kind = "neutral";
  attendants.wants = { what: "pact", coin: 0, until: tick + ticksIn(1) };
  attendants.hears = tick + 100;
  const lands = tick + ticksIn(2);
  const seat = (domains.find((d) => d.by === "unmoored") as Domain).island;
  const sent = { from: seat, left: 8000, lands };
  game.fleets = [
    { ...sent, id: 1, by: "unmoored", why: "attack", strength: 9.5, to: island },
    { ...sent, id: 2, by: "salvage", why: "trade", strength: 3, to: game.home },
    { ...sent, id: 4, by: "bureau", why: "patrol", strength: 6, to: seat },
  ];
  game.nextFleet = 5;
  (game.holdings.find((h) => h.island === island) as Holding).raid = {
    lands,
    strength: 9.5,
    by: "unmoored",
  };
  Object.assign(game.boats[1] ?? {}, { flag: "salvage", fleet: 2 });
  const news = { what: "blight", good: "provisions", times: 2, until: tick + ticksIn(2) } as const;
  Object.assign(game.world.ports[0] ?? {}, { news });
}

export function meetingGame(): Game {
  const game = richGame();
  game.meeting = { boat: 3, by: "them", toll: 30, talked: true, demanded: false };
  return game;
}

/** In the middle of a fight over the first island held, with a note of every kind in the log. */
export function battleGame(): Game {
  const game = richGame();
  const fighter = (side: Fighter["side"], id: number | null, q: number): Fighter => ({
    side,
    boat: id,
    at: { q, r: 1 },
    facing: 3,
    moves: 2,
    most: 4,
    acted: false,
    target: "ship",
    braced: true,
    began: 8,
    out: null,
  });
  const from = { q: 0, r: 0 };
  const to = { q: 1, r: 0 };
  const log: Battle["log"] = [
    { what: "round", round: 2 },
    { what: "moved", who: 0, from, to, facing: 2 },
    { what: "turned", who: 1, facing: 5 },
    { what: "drifted", who: 0, from, to },
    { what: "fired", who: 0, at: 1, aim: "rig", shots: 4, hits: 2, lost: 8.75 },
    { what: "braced", who: 1 },
    { what: "mended", who: 1, part: "hull", by: 5.5 },
    { what: "boarded", who: 0, at: 1, won: false, lost: 2, felled: 1 },
    { what: "struck", who: 1 },
    { what: "fled", who: 1 },
    {
      what: "fired",
      who: 1,
      at: 0,
      by: "guns",
      aim: "hull",
      shots: 2,
      hits: 1,
      lost: 12,
      felled: 1,
    },
    { what: "sank", who: 1 },
  ];
  game.battle = {
    land: [
      { q: 3, r: -6 },
      { q: -2, r: 0 },
    ],
    wind: { to: 4, strength: 0.8 },
    drift: { to: 1, every: 3 },
    fighters: [fighter("you", null, -3), fighter("them", 3, 2), fighter("them", 5, 4)],
    turn: 0,
    round: 2,
    stage: "fight",
    log,
  };
  Object.assign(game.boats[0] ?? {}, { kind: "raider" });
  game.stake = { island: game.holdings[0]?.island ?? -1, what: "raid" };
  return game;
}
