import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FIELD } from "../../src/content/battle";
import { CAPTAINS, HABITS, LOYALTY } from "../../src/content/captains";
import { ROLE_IDS, TRAITS } from "../../src/content/crew";
import { FITTINGS } from "../../src/content/fittings";
import { GOOD_IDS, GOODS, RECIPES } from "../../src/content/goods";
import { HARBOUR_LEVELS, HARBOUR_MARKET } from "../../src/content/harbour";
import { CLAIM, RAIDS } from "../../src/content/holdings";
import { CONTEST } from "../../src/content/hub";
import { HULLS } from "../../src/content/hulls";
import { LEVELS } from "../../src/content/levels";
import { PERKS } from "../../src/content/perks";
import { PORTS } from "../../src/content/ports";
import { POWER_IDS, REALM, TREATY } from "../../src/content/powers";
import { PLACED } from "../../src/content/tales";
import { TRADES } from "../../src/content/trades";
import {
  DISC,
  HULL,
  OLD_SITES,
  RIG,
  SITES,
  START,
  TICKS_PER_SECOND,
} from "../../src/content/tuning";
import { VERSION } from "../../src/content/version";
import { SKY } from "../../src/content/weather";
import { mostCaptains } from "../../src/sim/captains";
import { noGoods } from "../../src/sim/cargo";
import { standingOf } from "../../src/sim/crews";
import { tooDeepAt } from "../../src/sim/deeps";
import { canReach, depthAt, draftOf } from "../../src/sim/depths";
import { levelOf, xpFor } from "../../src/sim/experience";
import { findFault } from "../../src/sim/faults";
import { roomIn } from "../../src/sim/fittings";
import { type Game, newGame, obey, step } from "../../src/sim/game";
import { dist, polar } from "../../src/sim/geometry";
import { learntBefore } from "../../src/sim/lessons";
import { bringOil } from "../../src/sim/market";
import { choicesFor } from "../../src/sim/perks";
import { sailToward } from "../../src/sim/pilot";
import { portHere } from "../../src/sim/port";
import { roomOn, specOf, takenOn } from "../../src/sim/queue";
import { controlled } from "../../src/sim/regions";
import { next, pick, seedRng } from "../../src/sim/rng";
import { parseSave, SAVE_VERSION, SaveError, writeSave } from "../../src/sim/save";
import { sitesFor } from "../../src/sim/sites";
import { clearSky } from "../../src/sim/sky";
import { appetiteOf, madeOn } from "../../src/sim/stability";
import { type Holding, ticksIn } from "../../src/sim/state";
import { generateWorld, islandById } from "../../src/sim/world";
import { anchorBy, anchorHome, clearTheSky, noPowers, ofType, run } from "../helpers/game";
import { levelAt, raiseHome, usualStock } from "../helpers/harbour";
import { below } from "../helpers/hub";
import { battleGame, meetingGame, richGame } from "../helpers/saves";

// biome-ignore lint/suspicious/noExplicitAny: the point is to put anything anywhere.
type Loose = any;

const fixture = (name: string) =>
  readFileSync(new URL(`../fixtures/${name}.json`, import.meta.url), "utf8");

/** A game without what versions 8 and 9 added, for comparing with the older one it was. */
function withoutEdge(game: Game, before: Loose): Loose {
  const { hub, beasts, nextBeast, tale, world, offices, told, nextEvent, taught, ...rest } = game;
  expect([told, nextEvent, taught]).toEqual([{}, before.tick, learntBefore(game)]);
  expect(offices).toEqual({ home: null, open: [] });
  expect([hub.stage, beasts, nextBeast, tale]).toEqual(["sealed", [], 1, null]);
  const { slack, landmarks, hazards, relics, ...land } = world;
  expect(slack).toBe(1);
  expect(landmarks).toHaveLength(PLACED.landmarks);
  // Landmarks have names of their own. Nothing else about the land changes.
  const islands = structuredClone(land.islands);
  for (const { island } of landmarks)
    Object.assign(islands[island] as object, { name: before.world.islands[island].name });
  return { ...rest, world: { ...land, islands } };
}

/** A game opened from before version 10, without what that version added: themes, the crew's names, the sites past the ones it came with, and the harbour's level. */
function before10(game: Loose, sites: number): Loose {
  const old = structuredClone(game) as Loose;
  for (const region of old.world.regions) for (const key of ["theme", "nick"]) delete region[key];
  for (const island of old.world.islands) delete island.nick;
  old.world.sites = old.world.sites.slice(0, sites);
  for (const site of old.world.sites) delete site.home;
  delete old.harbour;
  return old;
}

/** What version 11 makes of what a place had in hand: each on the queue with the work it had left, the soonest first. */
function queueFrom(before: Loose, island: number, job: Loose, more: Loose[] = []): Loose[] {
  const left = (ready: number, least = 0) => Math.max(least, ready - before.tick);
  const slip = (before.laidUp ?? []).filter(
    (l: Loose) => l.how === "building" && l.island === island,
  );
  const made = job ? [{ ...job, ready: undefined, ticks: left(job.ready) }] : [];
  const hulls = slip.map((l: Loose) => ({
    hull: l.ship.kind,
    called: l.called,
    // A hull always has a tick of work left, or it would never be launched.
    ticks: left(l.ready, 1),
  }));
  return JSON.parse(JSON.stringify([...made, ...hulls, ...more])).toSorted(
    (a: Loose, b: Loose) => a.ticks - b.ticks,
  );
}

/** Every ship there is in a game, whoever has it. */
const shipsIn = (g: Loose): Loose[] => [
  g.ship,
  ...[g.laidUp, g.captains, g.boats].flatMap((some) => (some ?? []).map((s: Loose) => s.ship)),
];

/**
 * A game opened from before version 14, without what that version added: choices, all of them still
 * to make, and crews that have learnt nothing.
 */
function before14(game: Loose): Loose {
  const {
    visitedMarkets,
    player,
    flotilla,
    claimedSkiffs,
    firstDrive,
    industry,
    wrecks,
    perks,
    testing,
    ...old
  } = structuredClone(game) as Loose;
  expect(player).toBeNull();
  // Reconstruct the old unsigned peace for the exact comparison with the original save.
  for (const { terms } of old.powers) {
    if (terms.kind === "neutral") terms.kind = "peace";
  }
  const called = new Set([old, ...old.captains, ...old.laidUp].map((s) => s.ship.logbook.port));
  for (const h of old.holdings) called.add(h.island);
  expect(visitedMarkets).toEqual(
    old.world.ports.map((p: Loose) => p.island).filter((id: number) => called.has(id)),
  );
  expect(claimedSkiffs).toEqual(old.holdings.map((h: Loose) => h.island));
  expect(flotilla).toMatchObject({ name: expect.any(String), xp: 0, captain: { xp: 0 } });
  for (const captain of old.captains) {
    expect(captain.xp).toBe(0);
    expect(captain.origin).toBe(captain.leg?.from ?? captain.island);
    delete captain.xp;
    delete captain.origin;
  }
  for (const { ship } of [old, ...old.captains, ...old.laidUp]) {
    expect(ship.logbook.xp).toBe(0);
    expect(ship.logbook.crew).toHaveLength(ship.hands);
    delete ship.logbook;
  }
  expect({ firstDrive, industry, wrecks }).toEqual({ firstDrive: false, industry: [], wrecks: [] });
  expect(perks).toEqual([]);
  // The sea was all one depth, and still is.
  expect(old.world.depths).toBe(false);
  delete old.world.depths;
  // Nor is any of the fixtures a test game, which version 12 began to mark.
  expect(testing).toBe(false);
  for (const ship of shipsIn(old)) {
    expect(ship.xp).toBe(0);
    delete ship.xp;
  }
  for (const system of old.sky.systems) {
    expect(system.ridden).toBe(0);
    delete system.ridden;
  }
  return old;
}

/**
 * A game opened from before version 13, without what that version added: a sky, and a clear one, and
 * something to drive every ship, which is the wind, with no fuel anywhere but in the markets.
 */
function before13(game: Loose): Loose {
  const { sky, started, ...old } = before14(game);
  expect(sky).toEqual(clearSky(old.seed));
  expect(started).toBe("sail");
  const unfuel = (goods: Loose, coal: number, oil: number) => {
    expect([goods.coal, goods.oil]).toEqual([coal, oil]);
    delete goods.coal;
    delete goods.oil;
  };
  const others = [old.laidUp, old.captains, old.boats].flatMap((l) => l.map((o: Loose) => o.ship));
  for (const ship of [old.ship, ...others]) {
    expect([ship.drive, ship.fire, ship.charge]).toEqual(["sail", 0, 0]);
    for (const key of ["drive", "fire", "charge"]) delete ship[key];
    unfuel(ship.hold, 0, 0);
  }
  for (const stores of [old.stores, ...old.holdings.map((h: Loose) => h.stores)])
    unfuel(stores, 0, 0);
  // Some ports deal in oil, by the ring they are in on that planet, and every one of them in coal.
  const dry = old.world.ports.map(({ island }: Loose) => ({ island, usual: {}, stock: {} }));
  bringOil(old.seed, old.world, dry);
  for (const [i, port] of old.world.ports.entries()) {
    const oil = dry[i].usual.oil ?? 0;
    unfuel(port.stock, PORTS.keeps.coal, oil);
    unfuel(port.usual, PORTS.keeps.coal, oil);
  }
  const { market } = old.harbour;
  if (market) {
    expect([market.coal, market.oil]).toEqual([PORTS.keeps.coal, undefined]);
    delete market.coal;
  }
  return old;
}

/**
 * A game opened from before version 11, without what that version did: the one queue of each place
 * is its workshop's one job again, hulls on the slip are among the ships laid up, and nobody has
 * any experience. What it did is checked on the way.
 */
function before11(game: Loose, before: Loose): Loose {
  const old = before13(game);
  const home = before.home ?? old.home;
  const step = before.harbour?.ready
    ? [{ level: before.harbour.level + 1, ticks: Math.max(1, before.harbour.ready - before.tick) }]
    : [];
  expect(old.jobs).toEqual(queueFrom(before, home, before.job, step));
  expect(old.xp).toBeGreaterThanOrEqual(0);
  delete old.jobs;
  delete old.xp;
  old.job = before.job;
  for (const [i, holding] of (before.holdings ?? []).entries()) {
    expect(old.holdings[i].jobs).toEqual(queueFrom(before, holding.island, holding.job));
    delete old.holdings[i].jobs;
    old.holdings[i].job = holding.job;
  }
  if (before.laidUp) {
    expect(old.laidUp).toEqual(before.laidUp.filter((l: Loose) => l.how !== "building"));
    old.laidUp = before.laidUp;
  }
  return old;
}

/** A game from before version 8 as it was then, with none of what has been added since. */
const asItWas = (game: Game, before: Loose): Loose =>
  before10(before11(withoutEdge(game, before), before), before.world.sites.length);

/** Every save there is from an older version. All of them are from before there was deep water. */
const FIXTURES = readdirSync(new URL("../fixtures/", import.meta.url)).flatMap((file) =>
  file.endsWith(".json") ? [file.slice(0, -5)] : [],
);

describe("the sea an older game was begun on", () => {
  it.each(FIXTURES)("is still all one depth, and any ship gets about on it: %s", (name) => {
    const game = parseSave(fixture(name));
    const { world, ship, home, holdings } = game;
    expect(world.depths).toBe(false);
    expect(parseSave(writeSave(game)).world.depths).toBe(false);
    ship.kind = "skiff";
    for (const island of [home, ...holdings.map((h) => h.island)])
      expect(canReach(world, ship, islandById(world, island), "shallow")).toBe(true);
    for (let i = 0; i < 400; i++) {
      const at = polar(i * 2.4, DISC.radius * Math.sqrt(i / 400));
      expect(depthAt(world, at)).toBe("shallow");
      expect(tooDeepAt(game, at)).toBe(0);
    }
  });

  it.each(FIXTURES)(
    "lets its ship sail home from wherever it was, and come to no harm: %s",
    (name) => {
      const game = parseSave(fixture(name));
      const { world, losses } = game;
      noPowers(clearTheSky(game));
      Object.assign(world, { hazards: [], relics: [] });
      Object.assign(game, { tale: null, meeting: null, battle: null, stake: null, beasts: [] });
      Object.assign(game.ship, { hull: HULL.max, rig: RIG.max });
      const home = islandById(world, game.home);
      const isThere = () => dist(game.ship, home) < home.reach + 200;
      const said: string[] = [];
      for (let i = 0; i < 1200 * TICKS_PER_SECOND && !isThere(); i++) {
        game.boats = [];
        game.nextEvent = game.tick + 1000;
        said.push(...step(game, i % 10 === 0 ? sailToward(game, home) : []).map((e) => e.type));
      }
      expect(isThere()).toBe(true);
      expect(said.filter((type) => /deep|sunk|founder/.test(type))).toEqual([]);
      expect(game.losses).toBe(losses);
      expect(game.ship.hull).toBe(HULL.max);
    },
  );

  it("has nothing to do with a new one, which has depths, and says so", () => {
    const { world, home, ship } = parseSave(writeSave(newGame("rich")));
    expect(world.depths).toBe(true);
    const away = world.regions.find((r) => r.ring === "rim") as (typeof world.regions)[number];
    expect(canReach(world, islandById(world, home), away, draftOf(ship))).toBe(false);
  });
});

describe("saves from older versions", () => {
  it("version 21 keeps agreements, wars and progress, and treats unsigned peace as neutral", () => {
    const file = JSON.parse(writeSave(newGame("treaty")));
    file.version = 21;
    const [one, two, three, four] = file.game.powers;
    one.terms.kind = "peace";
    one.view = 45;
    two.terms.kind = "peace";
    two.terms.tribute = { by: "you", coin: 2, until: ticksIn(1) };
    three.terms.kind = "pact";
    four.terms.kind = "war";
    const after = parseSave(JSON.stringify(file));
    one.terms.kind = "neutral";
    expect(after).toEqual(file.game);
    expect(parseSave(writeSave(after))).toEqual(after);
  });
  it.each(["save-v1", "save-v2"])("%s opens, plays on, and is saved again", (name) => {
    const game = parseSave(fixture(name));
    expect(game).toMatchObject({ coin: START.coin, boats: [], meeting: null, battle: null });
    expect(game.ship).toMatchObject({ kind: "skiff", rig: RIG.max });
    expect(game.world.ports.length).toBeGreaterThan(5);
    expect(parseSave(fixture(name))).toEqual(game);

    run(game, 1500, [{ type: "sail", set: 2 }]);
    const [port] = game.world.ports;
    if (!port) throw new Error("no ports");
    anchorBy(game, islandById(game.world, port.island));
    expect(obey(game, { type: "sell", good: "provisions", amount: 1 })).toHaveLength(1);
    const text = writeSave(game);
    expect(JSON.parse(text).version).toBe(SAVE_VERSION);
    expect(parseSave(text)).toEqual(game);
  });

  it("version 2 keeps everything it had", () => {
    const before = JSON.parse(fixture("save-v2")).game;
    const after = asItWas(parseSave(fixture("save-v2")), before);
    // The save this was made from has something in each of these.
    expect(before.ship.gear).toHaveLength(2);
    expect(before.trades).toHaveLength(3);
    expect(before.job && before.work && before.ship.hold.salvage > 0).toBeTruthy();
    const { ports, ...world } = after.world;
    const { kind, rig, ...ship } = after.ship;
    const { coin, boats, nextBoat, quiet, meeting, battle, stake, holdings, ...others } = after;
    const { called, laidUp, locker, people, wary, ...more } = others;
    const { powers, domains, fleets, nextFleet, captains, nextCaptain, ...rest } = more;
    expect({ ...rest, ship, world }).toEqual(before);
  });

  it("version 4 keeps everything it had, in the middle of a raid", () => {
    const { version, game: before } = JSON.parse(fixture("save-v4"));
    expect(version).toBe(4);
    // The save this was made from has something in each of these.
    expect(before.holdings).toHaveLength(2);
    expect(before.stake).toMatchObject({ what: "raid" });
    expect(before.battle.log.length).toBeGreaterThan(5);
    const after = parseSave(fixture("save-v4"));
    const { called, laidUp, locker, people, ...more } = asItWas(after, before);
    const { powers, domains, fleets, nextFleet, captains, nextCaptain, ...rest } = more;
    expect(rest).toEqual(before);
    expect([laidUp, locker, people]).toEqual([[], [], []]);
    expect(called).toMatch(/\w+ \w+/);
    expect(parseSave(fixture("save-v4")).called).toBe(called);
  });

  it("version 5 keeps everything it had, and the powers keep off it", () => {
    const { version, game: before } = JSON.parse(fixture("save-v5"));
    expect(version).toBe(5);
    // The save this was made from has something in each of these.
    for (const some of [before.holdings, before.laidUp, before.locker, before.people])
      expect(some.length).toBeGreaterThan(1);
    const after = parseSave(fixture("save-v5"));
    const { powers, domains, fleets, nextFleet, captains, nextCaptain, ...rest } = asItWas(
      after,
      before,
    );
    expect(rest).toEqual(before);
    expect([powers.length, fleets, nextFleet]).toEqual([POWER_IDS.length, [], 1]);
    const mine = [after.home, ...after.holdings.map((h) => h.island)];
    expect(after.domains.some((d) => mine.includes(d.island))).toBe(false);
    expect(parseSave(fixture("save-v5"))).toEqual(after);
  });

  it("version 6 keeps everything it had, and has no captains yet", () => {
    const { version, game: before } = JSON.parse(fixture("save-v6"));
    expect(version).toBe(6);
    // The save this was made from has something in each of these.
    for (const some of [before.fleets, before.domains, before.laidUp, before.boats])
      expect(some.length).toBeGreaterThan(1);
    const after = parseSave(fixture("save-v6"));
    expect(asItWas(after, before)).toEqual({ ...before, captains: [], nextCaptain: 1 });
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 7 keeps everything it had, sites and all", () => {
    const { version, game: before } = JSON.parse(fixture("save-v7"));
    expect(version).toBe(7);
    // The save this was made from has something in each of these.
    const touched = (s: Loose) => s.stock < s.max || s.unease > 0 || s.shutUntil !== null;
    expect(before.world.sites.filter(touched)).toHaveLength(3);
    expect(before.world.sites.some((s: Loose) => s.shutUntil !== null)).toBe(true);
    expect(before.work).toMatchObject({ progress: 0.4 });
    expect(before.captains).toHaveLength(2);
    const after = parseSave(fixture("save-v7"));
    expect(asItWas(after, before)).toEqual(before);
    // The site being worked is still the one it was, by number.
    expect(after.world.sites[after.work?.site ?? -1]).toMatchObject({
      kind: "timber",
      unease: 0.45,
    });
  });

  it.each(["save-v1", "save-v4", "save-v7"])(
    "%s has a landing for a home, and can build on it",
    (name) => {
      const game = parseSave(fixture(name));
      expect(game.harbour).toEqual({ level: 1, market: null });
      if (game.battle || game.meeting) return;
      expect(ofType(raiseHome(game, 3), "improved")).toEqual([
        { type: "improved", level: 2 },
        { type: "improved", level: 3 },
      ]);
      expect(game.harbour.market).toEqual(usualStock());
      expect(() => parseSave(writeSave(game))).not.toThrow();
    },
  );

  it("version 7 with a harbour already, which it can't have had, is given a landing all the same", () => {
    const file = JSON.parse(fixture("save-v7"));
    file.game.harbour = { level: 9, ready: "soon", market: 4 };
    expect(parseSave(JSON.stringify(file)).harbour).toEqual({ level: 1, market: null });
  });

  it("version 7 is given what a new planet of the same name has", () => {
    const { game: before } = JSON.parse(fixture("save-v7"));
    const { world, home } = parseSave(fixture("save-v7"));
    const fresh = generateWorld(before.seed);
    expect(world.regions.map((r) => [r.theme, r.nick])).toEqual(
      fresh.regions.map((r) => [r.theme, r.nick]),
    );
    // They come off one list in order. A new planet's islands are not the same ones, or as many.
    const nicks = [world, fresh].map((w) => w.islands.map((i) => i.nick));
    const both = Math.min(...nicks.map((n) => n.length));
    expect(both).toBeGreaterThan(200);
    expect(nicks[0]?.slice(0, both)).toEqual(nicks[1]?.slice(0, both));

    const had = before.world.sites.length;
    const added = world.sites.slice(had);
    expect(added.length).toBeGreaterThan(100);
    expect(world.sites.map((s) => s.id)).toEqual(world.sites.map((_, i) => i));
    // Home's five, last, and nothing new out at sea.
    const own = added.filter((s) => s.home);
    expect(added.slice(-own.length)).toEqual(own);
    expect(own.map((s) => s.kind)).toEqual([...SITES.homeLand, SITES.homeSea]);
    expect(own.every((s) => s.known && s.stock === s.max)).toBe(true);
    expect(added.filter((s) => s.island === null)).toEqual(own.slice(-1));
    expect(world.sites.slice(0, had).some((s) => s.home || s.island === home)).toBe(false);

    // Every island is brought up to what its size calls for, or as near as there is room for,
    let short = 0;
    for (const island of world.islands) {
      const mine = world.sites.filter((s) => s.island === island.id);
      const hub = world.regions[island.region]?.ring === "hub";
      const most = hub ? 0 : island.id === home ? SITES.homeLand.length : sitesFor(island);
      expect(mine.length).toBeLessThanOrEqual(most);
      expect(mine.length).toBeGreaterThanOrEqual(Math.min(most, 1));
      if (mine.length < most) short++;
    }
    expect(short).toBeLessThan(world.islands.length / 10);
    // and nothing new is close enough to anything to leave a ship beside two.
    for (const site of added)
      for (const other of world.sites)
        if (other.id < site.id && Math.hypot(site.x - other.x, site.y - other.y) < SITES.apart)
          throw new Error(`sites ${site.id} and ${other.id} are too close`);
    for (const site of added.filter((s) => !s.home))
      expect(site).toMatchObject({ known: false, unease: 0, shutUntil: null, stock: site.max });
  });

  it("version 7 comes out the same every time it is opened, and plays on", () => {
    const after = parseSave(fixture("save-v7"));
    expect(parseSave(fixture("save-v7"))).toEqual(after);
    // Saved as it is now, it is opened as it is: nothing is added a second time.
    expect(parseSave(writeSave(after))).toEqual(after);
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 7 keeps everything it had, and the hub is shut", () => {
    const { version, game: before } = JSON.parse(fixture("save-v7"));
    expect(version).toBe(7);
    // The save this was made from has something in each of these.
    for (const some of [before.captains, before.fleets, before.holdings, before.people])
      expect(some.length).toBeGreaterThan(1);
    const after = parseSave(fixture("save-v7"));
    expect(asItWas(after, before)).toEqual(before);
    expect(parseSave(fixture("save-v7"))).toEqual(after);
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 7 leaves an island of the player's with the sites it had, so it grows what it grew", () => {
    const file = JSON.parse(fixture("save-v7"));
    const before = file.game;
    const had: number = before.world.sites.length;
    const on = (sites: Loose[], island: number) =>
      sites.filter((s) => s.island === island).map((s) => [s.id, s.kind]);
    // A second outpost, quiet and fed, on an island big enough for four sites that has only a garden.
    const garden = 1;
    expect(on(before.world.sites, garden)).toEqual([[expect.any(Number), "garden"]]);
    const quiet = { stability: 80, stage: "calm", raid: null, building: null, job: null };
    before.holdings.push({ ...before.holdings[0], ...quiet, island: garden, buildings: [] });

    const after = parseSave(JSON.stringify(file));
    expect(sitesFor(islandById(after.world, garden))).toBe(4);
    expect(after.holdings.map((h) => h.island)).toEqual([218, 2, garden]);
    for (const { island } of after.holdings) {
      expect(on(after.world.sites, island)).toEqual(on(before.world.sites, island));
      expect(madeOn(after, island)).toHaveLength(1);
    }
    // All of it is garden still, so it feeds itself as it did.
    const outpost = after.holdings.at(-1) as Holding;
    const asItWas = { ...after, world: { ...after.world, sites: after.world.sites.slice(0, had) } };
    expect(appetiteOf(after, outpost)).toEqual(appetiteOf(asItWas, outpost));
    expect(appetiteOf(after, outpost).grows).toBeGreaterThan(0);

    // An island nobody holds is given its sites all the same, and so is one of a power's.
    const gained = (island: number) => on(after.world.sites, island).length > 1;
    expect(on(before.world.sites, 31)).toHaveLength(1);
    expect(gained(31)).toBe(true);
    expect(after.domains.filter((d) => gained(d.island)).length).toBeGreaterThan(5);
    // Without the outpost, its island would have been too.
    const unheld = parseSave(fixture("save-v7"));
    expect(on(unheld.world.sites, garden)).toHaveLength(4);
    // The same every time, with a holding as without.
    expect(parseSave(JSON.stringify(file))).toEqual(after);
  });

  it("version 1 still gets the sites of its day: some in every sea, the basics nearest home", () => {
    const { world, home } = parseSave(fixture("save-v1"));
    const old = world.sites.filter((s) => !s.home && s.island === null);
    for (const region of world.regions) {
      const here = old.filter((s) => s.region === region.id);
      if (region.ring === "hub") expect(here).toEqual([]);
      else expect(here.length, region.name).toBeGreaterThanOrEqual(OLD_SITES.atSea[0]);
    }
    // Nothing since has put a site out at sea on an older planet, but home's shoal.
    const shoal = world.sites.filter((s) => s.home && s.island === null);
    expect(shoal.map((s) => s.kind)).toEqual([SITES.homeSea]);
    expect(world.sites.filter((s) => s.island === null)).toEqual([...old, ...shoal]);
    // The four islands nearest home had the basics, one each, before home had its own.
    const from = islandById(world, home);
    const far = (i: { x: number; y: number }) => Math.hypot(i.x - from.x, i.y - from.y);
    const handy = world.islands
      .filter((i) => i.id !== home && world.regions[i.region]?.ring !== "hub")
      .sort((a, b) => {
        const own = Number(b.region === from.region) - Number(a.region === from.region);
        return own || far(a) - far(b);
      });
    const oldest = handy.slice(0, 4).map((i) => world.sites.find((s) => s.island === i.id));
    expect(oldest.map((s) => s?.kind)).toEqual([...OLD_SITES.starters]);
  });

  it("version 7 with sites that make no sense is refused, not tripped over", () => {
    const cases: [(g: Loose) => void, RegExp][] = [
      [(g) => Object.assign(g.world, { sites: null }), /damaged \(sites\)/],
      [(g) => Object.assign(g.world, { sites: [null, 4] }), /damaged \(sites\)/],
      [(g) => Object.assign(g.world.sites[3], { x: "east", island: {} }), /damaged \(sites\)/],
      [(g) => Object.assign(g.world.sites[3], { kind: 9, home: true }), /damaged \(sites\)/],
      [(g) => Object.assign(g, { seed: null }), /damaged \(header\)/],
      [(g) => Object.assign(g, { seed: "planet#2:xyz" }), /damaged \(a planet there isn't\)/],
      [(g) => Object.assign(g, { seed: "planet#1" }), /damaged \(a planet there isn't\)/],
      [(g) => Object.assign(g.world, { regions: [] }), /damaged \(world size\)/],
    ];
    for (const [change, why] of cases) {
      const file = JSON.parse(fixture("save-v7"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), String(change)).toThrow(why);
    }
  });

  it("version 8 keeps everything it had, and whoever got that far isn't taught to sail", () => {
    const { version, game: before } = JSON.parse(fixture("save-v8"));
    expect(version).toBe(8);
    // The save this was made from has something in each of these.
    for (const some of [before.beasts, before.world.hazards, before.world.relics])
      expect(some.length).toBeGreaterThan(1);
    const after = parseSave(fixture("save-v8"));
    const { told, nextEvent, taught, ...rest } = after;
    // The island that is only there for the day was the last site, and still is, after the new ones.
    const last = before.world.sites.length - 1;
    expect(before.beasts.map((b: Loose) => b.site)).toContain(last);
    const passing = after.world.sites.at(-1);
    expect(after.beasts.map((b) => b.site)).toContain(passing?.id);
    expect(passing).toEqual({
      ...before.world.sites[last],
      id: after.world.sites.length - 1,
      home: false,
    });
    const had = before10(before11(rest, before), last);
    had.world.sites.push(before.world.sites[last]);
    had.beasts = before.beasts;
    expect(had).toEqual(before);
    expect([told, nextEvent, taught]).toEqual([{}, before.tick, learntBefore(after)]);
    // This one has been about, but nobody has shown it the machine.
    expect(taught).toEqual(expect.arrayContaining(["sail", "hazards", "claim"]));
    expect(taught).not.toContain("machine");
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 9 keeps everything it had, and the crew goes on working an island that is there for the day", () => {
    const { version, game: before } = JSON.parse(fixture("save-v9"));
    expect(version).toBe(9);
    // The save this was made from is at work on the last site, which is a visitor's.
    const last = before.world.sites.length - 1;
    expect(before.work.site).toBe(last);
    expect(before.beasts.map((b: Loose) => b.site)).toContain(last);
    const after = parseSave(fixture("save-v9"));
    expect(findFault(after)).toBeNull();
    // It is still the last, after the new ones, and the work and the visitor have followed it.
    const passing = after.world.sites.at(-1);
    expect(after.world.sites.length).toBeGreaterThan(before.world.sites.length);
    expect(passing).toEqual({ ...before.world.sites[last], id: passing?.id, home: false });
    expect(after.work).toEqual({ ...before.work, site: passing?.id });
    expect(after.beasts.map((b) => b.site)).toContain(passing?.id);
    // What version 9 added is as it was, and not made again as for an older save.
    expect([after.told, after.nextEvent, after.taught]).toEqual([
      before.told,
      before.nextEvent,
      before.taught,
    ]);
    const had = before10(before11(after, before), last);
    had.world.sites.push(before.world.sites[last]);
    Object.assign(had, { beasts: before.beasts, work: before.work });
    expect(had).toEqual(before);
    expect(parseSave(fixture("save-v9"))).toEqual(after);
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 10 keeps everything it had, with what was in hand on the queue of its place", () => {
    const { version, game: before } = JSON.parse(fixture("save-v10"));
    expect(version).toBe(10);
    // The save this was made from has a job in hand, a hull on the slip and home going up, at home.
    expect(before.job).toEqual({ recipe: "metal", ready: 11_000 });
    expect(before.harbour).toMatchObject({ level: 3, ready: 34_200 });
    expect(before.laidUp.map((l: Loose) => l.how)).toEqual(["kept", "building"]);
    expect(before.holdings.map((h: Loose) => h.job)).toEqual([
      { recipe: "planks", ready: 8000, left: 2 },
      null,
    ]);
    const after = parseSave(fixture("save-v10"));
    expect(findFault(after)).toBeNull();
    // The soonest is first, so it is the one in hand: the others wait their turn (D-078).
    expect(after.jobs).toEqual([
      { hull: "brig", called: before.laidUp[1].called, ticks: 900 },
      { recipe: "metal", ticks: 2000 },
      { level: 4, ticks: 34_200 - 9000 },
    ]);
    expect(after.holdings.map((h) => h.jobs)).toEqual([
      [{ recipe: "planks", ticks: 0, left: 2 }],
      [],
    ]);
    expect(after.laidUp).toMatchObject([before.laidUp[0]]);
    expect(after.harbour).toMatchObject({ level: 3, market: before.harbour.market });
    // Nothing else is touched.
    const had = before11(after, before);
    had.harbour.ready = before.harbour.ready;
    expect(had).toEqual(before);
    // The same every time.
    expect(parseSave(fixture("save-v10"))).toEqual(after);
    expect(parseSave(writeSave(after))).toEqual(after);
    // And it plays on: the hull is launched first, as it would have been.
    const events = run(after, 900);
    expect(ofType(events, "launched")).toEqual([
      { type: "launched", called: before.laidUp[1].called, hull: "brig", island: after.home },
    ]);
    expect(after.laidUp.map((l) => l.how)).toEqual(["kept", "kept"]);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 10 is given the experience for what it has: its hulls, home, and what is in hand", () => {
    const { game: before } = JSON.parse(fixture("save-v10"));
    const open = (change: (g: Loose) => void): Game => {
      const file = JSON.parse(fixture("save-v10"));
      change(file.game);
      return parseSave(JSON.stringify(file));
    };
    // The step up to a port needs more of the player than anything else in this save.
    expect(levelAt(4).level).toBeGreaterThan(HULLS.brig.level);
    expect(open(() => {}).xp).toBe(xpFor(levelAt(4).level));
    const noStep = (g: Loose) => (g.harbour.ready = null);
    // Then home as it stands, then the brigs: one laid up, one on the slip.
    expect(levelAt(3).level).toBeLessThan(HULLS.brig.level);
    expect(open(noStep).xp).toBe(xpFor(HULLS.brig.level));
    const noBrigs = (g: Loose) => {
      noStep(g);
      g.laidUp = [];
    };
    expect(open(noBrigs).xp).toBe(xpFor(levelAt(3).level));
    // The one being sailed counts,
    const frigate = (g: Loose) => {
      noBrigs(g);
      Object.assign(g.ship, { kind: "frigate", hands: 30 });
    };
    expect(open(frigate).xp).toBe(xpFor(HULLS.frigate.level));
    // and so does a captain's, and one that is laid up.
    const lent = (g: Loose) => {
      noBrigs(g);
      Object.assign(g.captains[1].ship, { kind: "leviathan", hands: 30 });
    };
    expect(open(lent).xp).toBe(xpFor(HULLS.leviathan.level));
    const kept = (g: Loose) => {
      noBrigs(g);
      g.laidUp = [
        { ...before.laidUp[0], ship: { ...before.laidUp[0].ship, kind: "frigate", gear: [] } },
      ];
    };
    expect(open(kept).xp).toBe(xpFor(HULLS.frigate.level));
    // Every level it needs, it has.
    const all = [
      open(() => {}),
      open(noStep),
      open(noBrigs),
      open(frigate),
      open(lent),
      open(kept),
    ];
    for (const game of all) {
      const level = levelOf(game);
      expect(HULLS[game.ship.kind].level).toBeLessThanOrEqual(level);
      for (const { ship } of [...game.laidUp, ...game.captains])
        expect(HULLS[ship.kind].level).toBeLessThanOrEqual(level);
      for (const job of game.jobs) expect(specOf(job).level).toBeLessThanOrEqual(level);
      expect(levelAt(game.harbour.level).level).toBeLessThanOrEqual(level);
    }
  });

  it.each([12, 13])(
    "version %i is the kind of game it says it is, or a real one if it doesn't say",
    (version) => {
      const { game } = JSON.parse(fixture(version === 12 ? "save-v11" : "save-v13"));
      const at = (mark: Loose) =>
        JSON.stringify({ app: "sea-farer", version, game: { ...game, ...mark } });
      expect(parseSave(at({ testing: true }), true).testing).toBe(true);
      expect(() => parseSave(at({ testing: true }))).toThrow(/test game/);
      expect(parseSave(at({ testing: false })).testing).toBe(false);
      if (version === 13) expect(parseSave(at({})).testing).toBe(false);
      expect(() => parseSave(at({ testing: "yes" }))).toThrow(SaveError);
    },
  );

  /** Version 10 with nothing that needs a level: a skiff, a landing, nothing laid up, fitted or in hand, nobody hired. */
  function plainV10(): Loose {
    const file = JSON.parse(fixture("save-v10"));
    const g = file.game;
    Object.assign(g.ship, { kind: "skiff", hands: 3, gear: [] });
    Object.assign(g, { laidUp: [], captains: [], job: null, people: [], locker: [] });
    g.ship.hold = noGoods();
    g.harbour = { level: 1, ready: null, market: null };
    for (const site of g.world.sites.filter((s: Loose) => s.home))
      Object.assign(site, { max: mostAt(1), stock: 0 });
    return file;
  }

  it("version 10 is given the level its fittings took to make: aboard, laid up, a captain's or in the locker", () => {
    const { game: before } = JSON.parse(fixture("save-v10"));
    const open = (change: (g: Loose) => void): Game => {
      const file = plainV10();
      change(file.game);
      return parseSave(JSON.stringify(file));
    };
    // Its two islands are worth less than the second level.
    const plain = open(() => {}).xp;
    expect(plain).toBeLessThan(xpFor(2));
    const levels = (["storm", "copper", "keel"] as const).map((id) => RECIPES[id].level);
    expect(levels).toEqual([3, 4, 4]);
    expect(HULLS.cutter.level).toBeLessThan(4);
    expect(open((g) => (g.ship.gear = ["storm"])).xp).toBe(xpFor(3));
    expect(open((g) => (g.locker = ["hold", "copper", "guns"])).xp).toBe(xpFor(4));
    const cutter = (ship: Loose) => ({
      ...ship,
      kind: "cutter",
      hands: 0,
      gear: ["sails", "keel"],
    });
    const berthed = (g: Loose) =>
      (g.laidUp = [{ ...before.laidUp[0], ship: cutter(before.laidUp[0].ship) }]);
    expect(open(berthed).xp).toBe(xpFor(4));
    const lent = (g: Loose) =>
      (g.captains = [
        { ...before.captains[1], ship: { ...cutter(before.captains[1].ship), hands: 5 } },
      ]);
    expect(open(lent).xp).toBe(xpFor(4));
    // What is there from the start asks for nothing, and neither does what nobody makes.
    for (const id of ["muskets", "hold", "sails"] as const) expect(RECIPES[id].level).toBe(1);
    expect(FITTINGS.compass.found).toBe(true);
    const least = (g: Loose) => {
      g.ship.gear = ["muskets", "sails", "hold", "compass"];
      g.locker = ["engine", "bunks"];
    };
    expect(open(least).xp).toBe(plain);
    for (const game of [open(berthed), open(lent), open(least)]) {
      expect(findFault(game)).toBeNull();
      expect(parseSave(writeSave(game))).toEqual(game);
    }
  });

  it("version 10 has no less experience than its islands and regions would have earned", () => {
    const file = plainV10();
    const g = file.game;
    const { claimed, region } = LEVELS.earns;
    const plain = parseSave(JSON.stringify(file));
    const regions = controlled(plain).filter(Boolean).length;
    expect(plain.holdings.length).toBeGreaterThan(1);
    expect(plain.xp).toBe(plain.holdings.length * claimed + regions * region);
    // With a region held, that counts too.
    const { world, home } = plain;
    const near = world.islands.filter(
      (i) => i.region === islandById(world, home).region && i.id !== home,
    );
    const spare = near.filter((i) => !world.ports.some((p) => p.island === i.id));
    expect(spare.length).toBeGreaterThanOrEqual(2);
    const [first] = g.holdings;
    const quiet = { stability: 80, stage: "calm", raid: null, building: null, job: null };
    for (const island of spare.slice(0, 2))
      g.holdings.push({ ...first, ...quiet, island: island.id, buildings: [] });
    g.domains = g.domains.filter((d: Loose) => !spare.some((i) => i.id === d.island));
    const landed = parseSave(JSON.stringify(file));
    const held = controlled(landed).filter(Boolean).length;
    expect(held).toBe(regions + 1);
    expect(landed.xp).toBe(landed.holdings.length * claimed + held * region);
    expect(parseSave(JSON.stringify(file))).toEqual(landed);
    // An island in unrest is held, and counts as one, but not towards its region.
    const count = landed.holdings.length;
    const last = g.holdings.at(-1);
    last.stage = "unrest";
    const uneasy = parseSave(JSON.stringify(file));
    expect(controlled(uneasy).filter(Boolean)).toHaveLength(regions);
    expect(uneasy.xp).toBe(count * claimed + regions * region);
    expect(uneasy.xp).toBe(landed.xp - region);
    // A region one island short of being held earned nothing yet, however calm the rest of it is.
    last.stage = "calm";
    g.holdings.pop();
    const short = parseSave(JSON.stringify(file));
    expect(controlled(short).filter(Boolean)).toHaveLength(regions);
    expect(short.xp).toBe((count - 1) * claimed + regions * region);
  });

  // Version 10 finished a hull or a level of home's only on its slow ticks, and counted their days
  // from the tick of the order. So a save it wrote itself may hold one whose day has passed.
  it("version 10 saved with a level of home's past its day reaches it as soon as it is played", () => {
    const { version, game: before } = JSON.parse(fixture("save-v10-level-overdue"));
    expect(version).toBe(10);
    expect(before.harbour).toEqual({ level: 1, ready: before.tick - 2, market: null });
    const game = parseSave(fixture("save-v10-level-overdue"));
    expect(findFault(game)).toBeNull();
    expect(game.jobs).toEqual([{ level: 2, ticks: 1 }]);
    expect(parseSave(fixture("save-v10-level-overdue"))).toEqual(game);
    expect(parseSave(writeSave(game))).toEqual(game);
    expect(ofType(run(game, 1), "improved")).toEqual([{ type: "improved", level: 2 }]);
    expect(game.harbour.level).toBe(2);
    expect(game.jobs).toEqual([]);
    // And home can be taken further, which it couldn't with a level stuck on its queue.
    run(game, ticksIn(1) - 1);
    expect(game.harbour.level).toBe(2);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("version 10 saved with a hull past its day launches it as soon as it is played", () => {
    const { version, game: before } = JSON.parse(fixture("save-v10-hull-overdue"));
    expect(version).toBe(10);
    const [slip] = before.laidUp;
    expect(before.laidUp).toHaveLength(1);
    expect(slip).toMatchObject({ how: "building", ready: before.tick - 2, island: before.home });
    const left = before.harbour.ready - before.tick;
    expect(left).toBeLessThan(ticksIn(1));
    const game = parseSave(fixture("save-v10-hull-overdue"));
    expect(findFault(game)).toBeNull();
    expect(game.laidUp).toEqual([]);
    expect(game.jobs).toEqual([
      { hull: "skiff", called: slip.called, ticks: 1 },
      { level: 2, ticks: left },
    ]);
    expect(parseSave(fixture("save-v10-hull-overdue"))).toEqual(game);
    expect(ofType(run(game, 1), "launched")).toEqual([
      { type: "launched", called: slip.called, hull: "skiff", island: game.home },
    ]);
    expect(game.laidUp).toMatchObject([{ called: slip.called, how: "kept", island: game.home }]);
    expect(game.jobs).toEqual([{ level: 2, ticks: left }]);
    // The level behind it, which had less than a day to go, is reached within the day.
    expect(ofType(run(game, ticksIn(1) - 1), "improved")).toEqual([{ type: "improved", level: 2 }]);
    expect(game.harbour.level).toBe(2);
    expect(game.jobs).toEqual([]);
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("version 10 with a hull or a level past its day has a tick of work left, and a recipe none", () => {
    const file = JSON.parse(fixture("save-v10"));
    const g = file.game;
    const past = g.tick - 40;
    g.job.ready = past;
    g.harbour.ready = past;
    g.laidUp[1].ready = past;
    const game = parseSave(JSON.stringify(file));
    // What a recipe made waits for the ship, as it did. The other two are next to be finished.
    expect(game.jobs).toEqual([
      { recipe: "metal", ticks: 0 },
      { hull: "brig", called: g.laidUp[1].called, ticks: 1 },
      { level: 4, ticks: 1 },
    ]);
    expect(findFault(game)).toBeNull();
    const events = run(game, 2);
    expect(ofType(events, "launched")).toHaveLength(1);
    expect(ofType(events, "improved")).toEqual([{ type: "improved", level: 4 }]);
    expect(game.jobs.filter((job) => !("recipe" in job))).toEqual([]);
  });

  it("version 10 may open with more on a queue than there is room for, and takes no more until some is done", () => {
    // Three things could be in hand at once at home, each as big as it liked. A queue's room goes
    // by the player's level, which is only as high as the biggest of them needs (D-078, D-079).
    const { game: before } = JSON.parse(fixture("save-v10"));
    const file = plainV10();
    const g = file.game;
    g.job = { recipe: "guns", ready: g.tick + 100 };
    g.harbour.ready = g.tick + 5000;
    const [, slip] = before.laidUp;
    g.laidUp = [{ ...slip, ready: g.tick + 200, ship: { ...slip.ship, kind: "sloop", gear: [] } }];
    const game = parseSave(JSON.stringify(file));
    expect(game.jobs).toEqual([
      { recipe: "guns", ticks: 100 },
      { hull: "sloop", called: slip.called, ticks: 200 },
      { level: 2, ticks: 5000 },
    ]);
    expect(levelOf(game)).toBe(HULLS.sloop.level);
    expect(takenOn(game.jobs)).toBe(RECIPES.guns.spaces + HULLS.sloop.spaces + levelAt(2).spaces);
    expect(takenOn(game.jobs)).toBeGreaterThan(roomOn(game));
    // It is let in as it is, and nothing on it is lost.
    expect(findFault(game)).toBeNull();
    expect(parseSave(writeSave(game))).toEqual(game);
    // Nothing more can be put on it, however small,
    anchorHome(game);
    game.work = null;
    for (const good of GOOD_IDS) game.stores[good] = 100;
    const full = structuredClone(game);
    expect(obey(game, { type: "craft", recipe: "planks" })).toEqual([
      { type: "refused", why: "queue-full" },
    ]);
    expect(game).toEqual(full);
    // until enough of it is done and gone. Then it is a queue like any other.
    run(game, 100);
    expect(game.jobs.map((job) => "recipe" in job)).toEqual([false, false]);
    expect(takenOn(game.jobs)).toBeLessThan(roomOn(game));
    expect(obey(game, { type: "craft", recipe: "planks" })).toEqual([]);
    expect(takenOn(game.jobs)).toBeLessThanOrEqual(roomOn(game));
    expect(findFault(game)).toBeNull();
  });

  it("version 10 with nonsense in it is refused as damaged, and is nobody's crash", () => {
    const cases: ((g: Loose) => void)[] = [
      (g) => (g.job = 7),
      (g) => (g.job = { recipe: "planks", ready: "soon" }),
      (g) => (g.job = { recipe: "cheese", ready: 9100 }),
      (g) => (g.laidUp = "none"),
      (g) => (g.laidUp[1].ship = null),
      (g) => (g.laidUp[1].island = 99_999),
      (g) => (g.harbour = null),
      (g) => (g.harbour.level = "big"),
      (g) => delete g.harbour.ready,
      (g) => (g.harbour.ready = "soon"),
      (g) => (g.holdings = [3]),
      (g) => (g.holdings[0].job = "planks"),
      (g) => (g.tick = "now"),
      (g) => (g.world = null),
      (g) => (g.ship = null),
      (g) => (g.captains = 4),
    ];
    for (const change of cases) {
      const file = JSON.parse(fixture("save-v10"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), String(change)).toThrow(SaveError);
    }
    expect(() => parseSave(JSON.stringify({ version: 10, game: null }))).toThrow(SaveError);
  });

  it("version 11 keeps everything it had, under a clear sky and under sail, and is no test game", () => {
    const { version, game: before } = JSON.parse(fixture("save-v11"));
    expect(version).toBe(11);
    const after = parseSave(fixture("save-v11"));
    expect(findFault(after)).toBeNull();
    expect(before13(after)).toEqual(before);
    expect(parseSave(writeSave(after))).toEqual(after);
    // The save this was made from has somebody else's boat and a captain's ship in it.
    expect(before.boats.length * before.captains.length * before.laidUp.length).toBeGreaterThan(0);
    // Some ports deal in oil and some don't, and never an inner one.
    const { ports, islands, regions } = after.world;
    const dealers = ports.filter((p) => p.usual.oil > 0);
    expect(dealers.length).toBeGreaterThan(0);
    expect(dealers.length).toBeLessThan(ports.length);
    for (const { island } of dealers)
      expect(regions[islands[island]?.region ?? 0]?.ring).toMatch(/middle|rim/);
  });

  it("version 11 with nonsense where there would be fuel is refused, and is nobody's crash", () => {
    const cases: ((g: Loose) => void)[] = [
      (g) => (g.ship.hold = null),
      (g) => (g.stores = 4),
      (g) => (g.laidUp = [null]),
      (g) => (g.laidUp = "none"),
      (g) => (g.captains = [7]),
      (g) => (g.boats = {}),
      (g) => (g.boats = [{ ship: 3 }]),
      (g) => (g.holdings = [null]),
      (g) => (g.harbour.market = []),
      (g) => (g.world.ports = [null]),
      (g) => (g.world.ports = 9),
      (g) => (g.world.ports[0].usual = null),
      (g) => (g.world = null),
      (g) => (g.seed = null),
    ];
    for (const change of cases) {
      const file = JSON.parse(fixture("save-v11"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), String(change)).toThrow(SaveError);
    }
  });

  it("version 13 keeps everything it had, with its choices to make and every crew green", () => {
    const { version, game: before } = JSON.parse(fixture("save-v13"));
    expect(version).toBe(13);
    // The save this was made from has a ship of every kind of owner in it, and weather.
    for (const some of [before.boats, before.captains, before.laidUp, before.sky.systems])
      expect(some.length).toBeGreaterThan(1);
    const after = parseSave(fixture("save-v13"));
    expect(findFault(after)).toBeNull();
    expect(before14(after)).toEqual(before);
    // It opens at level 6, and has the five choices that brings.
    expect(levelOf(after)).toBe(6);
    expect(choicesFor(after).map((pair) => pair.level)).toEqual([2, 3, 4, 5, 6]);
    expect(standingOf(after.ship).name).toBe("Green");
    expect(parseSave(fixture("save-v13"))).toEqual(after);
    expect(parseSave(writeSave(after))).toEqual(after);
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("version 13 ties a refit on any queue to the ship the player has", () => {
    const file = JSON.parse(fixture("save-v13"));
    const { game: before } = file;
    before.jobs.push({ drive: "steam", ticks: 0 });
    before.holdings[1].jobs.push({ drive: "solar", ticks: 7 });
    const after = parseSave(JSON.stringify(file));
    const { called } = before;
    expect(after.jobs.at(-1)).toEqual({ drive: "steam", for: called, ticks: 0 });
    expect(after.holdings[1]?.jobs).toEqual([{ drive: "solar", for: called, ticks: 7 }]);
    // Nothing else on a queue is any ship's.
    expect(after.jobs.slice(0, -1)).toEqual(before.jobs.slice(0, -1));
  });

  it("version 13 keeps more captains than its level would let it hire", () => {
    const file = JSON.parse(fixture("save-v13"));
    const [captain] = file.game.captains.slice(1);
    file.game.captains = Array.from({ length: CAPTAINS.most }, (_, i) => ({
      ...captain,
      id: i + 1,
    }));
    Object.assign(file.game, { nextCaptain: 99, xp: 0, boats: [] });
    const game = parseSave(JSON.stringify(file));
    expect(mostCaptains(game)).toBe(2);
    expect(game.captains).toHaveLength(CAPTAINS.most);
  });

  it("version 13 with nonsense where a ship or the weather would be is refused, and is nobody's crash", () => {
    const cases: ((g: Loose) => void)[] = [
      (g) => (g.ship = null),
      (g) => (g.laidUp = "none"),
      (g) => (g.laidUp = [null]),
      (g) => (g.captains = [7]),
      (g) => (g.boats = {}),
      (g) => (g.boats = [{ ship: 3 }]),
      (g) => (g.sky = 4),
      (g) => (g.sky.systems = "rain"),
      (g) => (g.sky.systems = [null]),
      (g) => (g.xp = "lots"),
    ];
    for (const change of cases) {
      const file = JSON.parse(fixture("save-v13"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), String(change)).toThrow(SaveError);
    }
    expect(() => parseSave(JSON.stringify({ app: "sea-farer", version: 13, game: null }))).toThrow(
      SaveError,
    );
  });

  it("version 7 gets landmarks only where nobody lives, whatever the planet", () => {
    const file = JSON.parse(fixture("save-v7"));
    for (let i = 0; i < 12; i++) {
      file.game.seed = `lived in ${i}`;
      const { world, home, holdings, domains } = parseSave(JSON.stringify(file));
      const held = [home, ...[...holdings, ...domains].map((h) => h.island)];
      expect(world.landmarks).toHaveLength(PLACED.landmarks);
      expect(world.landmarks.filter((l) => held.includes(l.island))).toEqual([]);
    }
  });

  it("version 3 keeps everything it had, and is sailed on", () => {
    const { version, game: before } = JSON.parse(fixture("save-v3"));
    expect(version).toBe(3);
    // The save this was made from has something in each of these.
    expect(before).toMatchObject({ coin: 65, ship: { kind: "cutter", rig: 63.5 } });
    expect(before.boats).toHaveLength(2);
    expect(before.job).not.toBeNull();
    // biome-ignore format: one line says it.
    expect(before.world.ports.some((p: Loose) => GOOD_IDS.some((g) => p.stock[g] !== p.usual[g]))).toBe(true);

    const after = parseSave(fixture("save-v3"));
    expect(parseSave(fixture("save-v3"))).toEqual(after);
    expect(after.world.ports.every((p) => p.goodwill === CLAIM.starts)).toBe(true);
    const { stake, holdings, wary, called, laidUp, locker, people, ...more } = structuredClone(
      asItWas(after, before),
    );
    const { powers, domains, fleets, nextFleet, captains, nextCaptain, ...rest } = more;
    expect([stake, holdings, wary]).toEqual([null, [], []]);
    for (const p of rest.world.ports as Loose[]) delete p.goodwill;
    expect(rest).toEqual(before);

    // It was saved in a port, so there is something to do there at once.
    expect(obey(after, { type: "sell", good: "timber", amount: 2 })).toHaveLength(1);
    expect(portHere(after)?.goodwill).not.toBe(CLAIM.starts);
    run(after, 300);
    expect(parseSave(writeSave(after))).toEqual(after);
  });

  it("are refused with a reason when the planet or the ship is damaged", () => {
    const cases: [(g: Loose) => void, RegExp][] = [
      [(g) => Object.assign(g, { world: null }), /damaged \(world\)/],
      [(g) => Object.assign(g, { ship: 4 }), /damaged \(ship\)/],
      [(g) => Object.assign(g, { home: 9999 }), /damaged \(home\)/],
      [(g) => Object.assign(g.world, { islands: [null, 7] }), /damaged \(islands\)/],
      [(g) => Object.assign(g.world, { regions: [{}] }), /damaged \(regions\)/],
      [(g) => Object.assign(g.world, { wind: 3 }), /damaged \(wind\)/],
    ];
    const places: typeof cases = [
      [(g) => Object.assign(g.world, { sites: [null] }), /damaged \(sites\)/],
      [(g) => Object.assign(g.world, { ports: [null] }), /damaged \(ports\)/],
    ];
    for (const [change, why] of places) {
      const file = JSON.parse(fixture("save-v7"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file))).toThrow(why);
    }
    for (const name of ["save-v1", "save-v2", "save-v3"])
      for (const [change, why] of cases) {
        const file = JSON.parse(fixture(name));
        change(file.game);
        expect(() => parseSave(JSON.stringify(file)), `${name} ${change}`).toThrow(why);
      }
    for (const [change, why] of [
      [(g) => Object.assign(g.world, { ports: 3 }), /damaged \(ports\)/],
      [(g) => Object.assign(g.world, { ports: [null] }), /damaged \(ports\)/],
      [(g) => Object.assign(g.world, { sites: [null] }), /damaged \(sites\)/],
      [(g) => Object.assign(g, { holdings: [null] }), /damaged \(holdings\)/],
    ] as [(g: Loose) => void, RegExp][]) {
      const file = JSON.parse(fixture("save-v7"));
      change(file.game);
      expect(() => parseSave(JSON.stringify(file)), `${change}`).toThrow(why);
    }
  });
});

describe("a rich game", () => {
  it.each([
    ["at sea", richGame],
    ["in a meeting", meetingGame],
    ["in a battle", battleGame],
  ])("comes back exactly as it was: %s", (_, make) => {
    const game = make();
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("may be fighting for a port that isn't held, or about nothing in particular", () => {
    const game = battleGame();
    const free = game.world.ports.find((p) => !game.holdings.some((h) => h.island === p.island));
    const [boat] = game.boats;
    if (!boat) throw new Error("nobody to fight");
    boat.kind = "militia";
    game.stake = { island: free?.island ?? -1, what: "assault" };
    expect(parseSave(writeSave(game))).toEqual(game);
    boat.kind = "pirate";
    game.stake = null;
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("may hold an island whose stage is behind its stability, or that is at nothing", () => {
    const game = richGame();
    const [held] = game.holdings;
    for (const some of [
      { stability: 0, stage: "raids" },
      { stability: 90, stage: "unrest" },
    ] as const) {
      Object.assign(held ?? {}, some);
      expect(parseSave(writeSave(game))).toEqual(game);
    }
  });

  it("may have a home at any level, building or not, with whatever its market has", () => {
    const game = richGame();
    const market = game.harbour.market;
    const rest = game.jobs.filter((job) => !("level" in job));
    const days = (level: number) => ticksIn(levelAt(level).days);
    for (const [level, ticks] of [
      [1, null],
      [1, days(2)],
      // The least a level can have left: at none it would have been reached.
      [2, 1],
      [3, null],
      [4, days(5)],
      [5, null],
    ] as const) {
      game.harbour = { level, market: level < 3 ? null : market };
      // The step up is on home's queue, anywhere on it, or it isn't.
      game.jobs = ticks === null ? rest : [...rest, { level: level + 1, ticks }];
      expect(parseSave(writeSave(game))).toEqual(game);
      game.jobs = game.jobs.toReversed();
      expect(parseSave(writeSave(game))).toEqual(game);
    }
  });

  it("may have a market at home with anything in it but salvage, glow and oil, which it never has", () => {
    const game = richGame();
    expect(Object.keys(game.harbour.market ?? {}).sort()).toEqual(
      GOOD_IDS.filter((good) => !HARBOUR_MARKET.without.includes(good as never)).sort(),
    );
    expect(HARBOUR_MARKET.without).toEqual(["salvage", "glow", "oil"]);
    Object.assign(game.harbour.market ?? {}, { timber: 0, metal: 900 });
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("may have home's sites as big as its level makes them, anywhere on its coast", () => {
    const game = richGame();
    const home = islandById(game.world, game.home);
    const own = game.world.sites.filter((s) => s.home);
    HARBOUR_LEVELS.forEach(({ market }, i) => {
      game.harbour = { level: i + 1, market: market ? usualStock() : null };
      game.jobs = game.jobs.filter((job) => !("level" in job));
      for (const site of own) Object.assign(site, { max: mostAt(i + 1), stock: mostAt(i + 1) });
      expect(parseSave(writeSave(game))).toEqual(game);
    });
    // The far end of the island, and as far out as a shoal lies.
    const [land] = own;
    const shoal = own.at(-1);
    Object.assign(land ?? {}, { x: home.x - home.reach, y: home.y });
    Object.assign(shoal ?? {}, { x: home.x, y: home.y + home.reach + SITES.homeOff });
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("carries on exactly as it would have", () => {
    const a = richGame();
    a.boats = [];
    const b = parseSave(writeSave(a));
    expect(run(a, 1500)).toEqual(run(b, 1500));
    expect(b).toEqual(a);
  });

  it("may have won its fight, or be left holding more than its room", () => {
    const won = battleGame();
    for (const f of won.battle?.fighters.slice(1) ?? []) f.out = "struck";
    Object.assign(won.battle ?? {}, { stage: "spoils" });
    // They can lose every hand; the player can't.
    Object.assign(won.boats[0]?.ship ?? {}, { hands: 0, rig: 0 });
    expect(parseSave(writeSave(won))).toEqual(won);

    const laden = richGame();
    for (const good of GOOD_IDS) laden.ship.hold[good] = 0;
    laden.ship.hold.fibre = roomIn({ kind: "cutter", gear: ["hold"] });
    expect(() => parseSave(writeSave(laden))).not.toThrow();
  });

  it("may have as much aboard as a trade, a perk and tidy people make room for, and no more", () => {
    const game = newGame("laden");
    for (const good of GOOD_IDS) game.ship.hold[good] = 0;
    const packed = roomIn({ kind: "skiff", gear: ["hold"] }) * HABITS.packs.hold;
    const odd =
      TRADES.debt.effects.hold +
      PERKS.packing.effects.hold +
      TRAITS.tidy.effects.hold * ROLE_IDS.length;
    game.ship.hold.fibre = Math.floor((packed + odd) / GOODS.fibre.weight);
    expect(findFault(game)).toBeNull();
    game.ship.hold.fibre++;
    expect(findFault(game)).toBe("cargo");
  });
});

type Damage = [string, (g: Loose) => void];

const DAY = ticksIn(1);
const hubOf = (g: Loose) => g.world.islands.find((i: Loose) => i.region === 0).id;
const [WARNING] = RAIDS.warning.slice(-1) as [number];

/** One for each rule: what to break, and the reason given. */
/** Home's own sites, which are the last five. */
const ownOf = (g: Loose) => g.world.sites.filter((s: Loose) => s.home);
/** A region that isn't home's or the hub. */
const awayFrom = (g: Loose) =>
  g.world.regions.find((r: Loose) => r.ring !== "hub" && r.id !== ownOf(g)[0].region).id;

const homeOf = (g: Loose) => g.world.islands.find((i: Loose) => i.id === g.home);
/** The most one of home's sites can hold at a level: the top of what they start with, times the level's number. */
const mostAt = (level: number) => Math.round(SITES.homeStock[1] * levelAt(level).sites);
/** A site as big as this, and full. */
const sized = (site: Loose, max: number) => Object.assign(site, { max, stock: max });

const AT_SEA: Damage[] = [
  // It is at level 6, and has "packing" and "hands".
  ["perks", (g) => delete g.perks],
  ["perks", (g) => (g.perks = {})],
  ["perks", (g) => g.perks.push("wings")],
  ["perks", (g) => g.perks.push("toString")],
  ["perks", (g) => g.perks.push("hands")],
  ["perks", (g) => g.perks.push("rations")],
  ["perks", (g) => g.perks.push("helm")],
  ["perks", (g) => (g.xp = xpFor(4) - 1)],
  ["crew's standing", (g) => delete g.ship.xp],
  ["crew's standing", (g) => (g.ship.xp = -1)],
  ["crew's standing", (g) => (g.ship.xp = "many")],
  ["crew's standing", (g) => (g.ship.xp = 1e300)],
  ["a laid up ship's crew's standing", (g) => delete g.laidUp[0].ship.xp],
  ["a captain's crew's standing", (g) => (g.captains[0].ship.xp = null)],
  ["another boat's crew's standing", (g) => delete g.boats[0].ship.xp],
  ["another boat's crew's standing", (g) => (g.boats[0].ship.xp = 5)],
  ["weather", (g) => delete g.sky.systems[1].ridden],
  ["weather", (g) => (g.sky.systems[1].ridden = -1)],
  ["weather", (g) => (g.sky.systems[1].ridden = 1001)],
  ["weather", (g) => (g.sky.systems[0].ridden = 1)],
  ["weather", (g) => (g.sky.systems[0].ridden = null)],
  ["test mark", (g) => delete g.testing],
  ["test mark", (g) => (g.testing = "yes")],
  ["test mark", (g) => (g.testing = 1)],
  ["test mark", (g) => (g.testing = null)],
  ["themes", (g) => (g.world.regions[1].theme = null)],
  ["themes", (g) => (g.world.regions[0].theme = "ruins")],
  ["themes", (g) => (g.world.regions[2].theme = "swamp")],
  ["themes", (g) => (g.world.regions[2].theme = "toString")],
  ["themes", (g) => delete g.world.regions[3].theme],
  ["nicknames", (g) => (g.world.islands[4].nick = "")],
  ["nicknames", (g) => (g.world.islands[4].nick = 7)],
  ["nicknames", (g) => (g.world.islands[4].nick = "x".repeat(201))],
  ["nicknames", (g) => delete g.world.regions[1].nick],
  ["nicknames", (g) => delete g.world.islands[0].nick],
  ["nicknames", (g) => (g.world.islands[5].nick = g.world.islands[6].nick)],
  ["nicknames", (g) => (g.world.regions[2].nick = g.world.regions[1].nick)],
  ["nicknames", (g) => (g.world.regions[2].nick = g.world.islands[9].nick)],
  // Nor is one what the chart calls a place, its own or any other.
  ["nicknames", (g) => (g.world.islands[5].nick = g.world.islands[6].name)],
  ["nicknames", (g) => (g.world.islands[5].nick = g.world.islands[5].name)],
  ["nicknames", (g) => (g.world.islands[5].nick = g.world.regions[2].name)],
  ["nicknames", (g) => (g.world.regions[2].nick = g.world.islands[9].name)],
  ["nicknames", (g) => (g.world.regions[2].nick = g.world.regions[0].name)],
  ["sites", (g) => delete g.world.sites[3].home],
  ["sites", (g) => (g.world.sites[3].home = 1)],
  ["sites", (g) => delete ownOf(g)[0].home],
  ["home's sites", (g) => (g.world.sites[3].home = true)],
  ["home's sites", (g) => (g.world.sites[3].island = g.home)],
  ["home's sites", (g) => (ownOf(g)[0].home = false)],
  ["home's sites", (g) => (ownOf(g)[0].unease = 0.3)],
  ["home's sites", (g) => (ownOf(g)[1].shutUntil = g.tick + 5)],
  ["home's sites", (g) => (ownOf(g)[2].known = false)],
  ["home's sites", (g) => (ownOf(g)[0].kind = ownOf(g)[1].kind)],
  ["home's sites", (g) => (ownOf(g)[0].kind = "wreck")],
  ["home's sites", (g) => (ownOf(g)[0].kind = "fish")],
  ["home's sites", (g) => (ownOf(g)[4].island = g.home)],
  ["home's sites", (g) => (ownOf(g)[0].island = null)],
  ["home's sites", (g) => (ownOf(g)[0].island = g.world.ports[0].island)],
  ["home's sites", (g) => (ownOf(g)[3].region = awayFrom(g))],
  // On home's island, or as far off it as a shoal lies, and no farther.
  ["home's sites", (g) => (ownOf(g)[0].x += 1000)],
  ["home's sites", (g) => (ownOf(g)[4].x += 3000)],
  ["home's sites", (g) => Object.assign(ownOf(g)[1], { x: g.ship.x, y: g.ship.y })],
  [
    "home's sites",
    (g) => Object.assign(ownOf(g)[2], { x: homeOf(g).x + homeOf(g).reach + 2, y: homeOf(g).y }),
  ],
  [
    "home's sites",
    (g) =>
      Object.assign(ownOf(g)[4], {
        x: homeOf(g).x,
        y: homeOf(g).y - homeOf(g).reach - SITES.homeOff - 2,
      }),
  ],
  // No bigger than a harbour makes them, which is what home is here, and never fuller than that.
  ["home's sites", (g) => sized(ownOf(g)[0], mostAt(3) + 1)],
  ["home's sites", (g) => sized(ownOf(g)[4], mostAt(3) + 1)],
  ["home's sites", (g) => (ownOf(g)[3].max = 1000)],
  ["home's sites", (g) => outgrown(g, 2)],
  ["home's sites", (g) => outgrown(g, 1)],
  ["home's sites", (g) => outgrown(g, 5)],
  ["sites", (g) => (ownOf(g)[0].stock = ownOf(g)[0].max + 1)],
  ["harbour", (g) => delete g.harbour],
  ["harbour", (g) => (g.harbour = null)],
  ["harbour", (g) => (g.harbour = [3, null, null])],
  ["harbour", (g) => (g.harbour.level = 0)],
  ["harbour", (g) => (g.harbour = { level: 0, ready: null, market: null })],
  ["harbour", (g) => (g.harbour = { level: -1, ready: null, market: null })],
  ["harbour", (g) => (g.harbour.level = 6)],
  // With nothing else wrong with it: nothing under way, and no market or one.
  ["harbour", (g) => (g.harbour = { level: 6, ready: null, market: null })],
  ["harbour", (g) => (g.harbour = { level: 6, ready: null, market: g.harbour.market })],
  ["harbour", (g) => (g.harbour.level = 3.5)],
  ["harbour", (g) => (g.harbour.level = "3")],
  ["harbour", (g) => delete g.harbour.level],
  // No market below a harbour, and always one from there up.
  ["harbour", (g) => (g.harbour.level = 2)],
  ["harbour", (g) => Object.assign(g.harbour, { level: 1, ready: null })],
  ["harbour", (g) => (g.harbour.market = null)],
  ["harbour", (g) => delete g.harbour.market],
  ["harbour", (g) => delete g.harbour.market.planks],
  // It deals in neither salvage nor glow, so it has none of either, not even a count of none.
  ["harbour", (g) => (g.harbour.market.glow = 8)],
  ["harbour", (g) => (g.harbour.market.salvage = 0)],
  ["harbour", (g) => (g.harbour.market = noGoods(PORTS.keeps))],
  ["harbour", (g) => (g.harbour.market.ore = -1)],
  ["harbour", (g) => (g.harbour.market.ore = 2.5)],
  ["harbour", (g) => (g.harbour.market.ore = 1e9)],
  ["harbour", (g) => (g.harbour.market.gold = 1)],
  // What is on home's queue: nothing takes longer than its own days, home goes up one level at a
  // time and never past the top, and no ship has no name.
  ["workshop", (g) => (stepOf(g).ticks = ticksIn(levelAt(4).days) + 1)],
  ["workshop", (g) => (stepOf(g).ticks = -1)],
  ["workshop", (g) => (stepOf(g).ticks = 90.5)],
  ["workshop", (g) => (stepOf(g).ticks = "soon")],
  ["workshop", (g) => delete stepOf(g).ticks],
  ["workshop", (g) => (stepOf(g).level = 5)],
  ["workshop", (g) => (stepOf(g).level = 3)],
  ["workshop", (g) => g.jobs.push({ ...stepOf(g) })],
  ["workshop", (g) => Object.assign(g.harbour, { level: 5 })],
  ["workshop", (g) => (g.jobs[1].hull = "raft")],
  ["workshop", (g) => (g.jobs[1].called = 4)],
  ["workshop", (g) => (g.jobs[1].ticks = ticksIn(HULLS.sloop.days) + 1)],
  ["workshop", (g) => (g.jobs = null)],
  ["workshop", (g) => delete g.jobs],
  ["workshop", (g) => (g.jobs = Array.from({ length: 99 }, () => g.jobs[0]))],
  ["workshop", (g) => (g.jobs[0] = "planks")],
  // A hull is launched and a level reached by the last tick of work on it. With none left, neither
  // would ever be: only what a recipe made rests on a queue, waiting for the ship.
  ["workshop", (g) => (stepOf(g).ticks = 0)],
  ["workshop", (g) => (g.jobs[1].ticks = 0)],
  // An item is one kind of thing: a recipe, a hull or a level, with nothing of another's.
  ["workshop", (g) => (g.jobs[1].recipe = "planks")],
  ["workshop", (g) => (g.jobs[1].recipe = "cheese")],
  ["workshop", (g) => (g.jobs[1].level = 4)],
  ["workshop", (g) => (stepOf(g).recipe = "planks")],
  ["workshop", (g) => (stepOf(g).recipe = "cheese")],
  ["workshop", (g) => Object.assign(stepOf(g), { recipe: "planks", ticks: 5 })],
  ["workshop", (g) => Object.assign(stepOf(g), { hull: "skiff", called: "Both" })],
  ["workshop", (g) => Object.assign(stepOf(g), { drive: "steam" })],
  ["workshop", (g) => g.jobs.push({ drive: "oars", for: "Her", ticks: 5 })],
  ["workshop", (g) => g.jobs.push({ drive: "steam", for: "Her", ticks: 9e5 })],
  ["workshop", (g) => g.jobs.push({ drive: "steam", for: "Her", ticks: 0, left: 1 })],
  ["workshop", (g) => g.jobs.push(refit("steam"), refit("solar"))],
  ["workshop", (g) => g.jobs.push({ drive: "steam", ticks: 5 })],
  ["workshop", (g) => g.jobs.push({ ...refit("steam"), for: "" })],
  ["workshop", (g) => g.jobs.push({ ...refit("steam"), called: "Her" })],
  ["workshop", (g) => (g.jobs[0].for = "Her")],
  ["workshop", (g) => (stepOf(g).called = "Home")],
  ["workshop", (g) => (g.jobs[0].called = "Metal")],
  ["workshop", (g) => Object.assign(g.jobs[0], { hull: "skiff", called: "Both" })],
  // Only a recipe makes goods that can be waiting for room.
  ["workshop", (g) => (g.jobs[1].left = 1)],
  ["workshop", (g) => (stepOf(g).left = 1)],
  ["experience", (g) => (g.xp = -1)],
  ["experience", (g) => (g.xp = "plenty")],
  ["experience", (g) => (g.xp = 1e15)],
  ["experience", (g) => delete g.xp],
  ["coin", (g) => (g.coin = -1)],
  ["coin", (g) => (g.coin = 2.5)],
  ["coin", (g) => (g.coin = 1e12)],
  ["coin", (g) => delete g.coin],
  ["stores", (g) => (g.stores.ore = 1e9)],
  ["ship kind", (g) => (g.ship.kind = "constructor")],
  ["ship kind", (g) => (g.ship.kind = "raft")],
  ["ship kind", (g) => delete g.ship.kind],
  ["rig", (g) => (g.ship.rig = -1)],
  ["rig", (g) => (g.ship.rig = 101)],
  ["rig", (g) => delete g.ship.rig],
  ["start", (g) => delete g.started],
  ["start", (g) => (g.started = "diesel")],
  ["drive", (g) => delete g.ship.drive],
  ["drive", (g) => (g.ship.drive = "oars")],
  ["drive", (g) => (g.ship.drive = "constructor")],
  ["fuel", (g) => (g.ship.fire = -0.1)],
  ["fuel", (g) => (g.ship.fire = 1.1)],
  ["fuel", (g) => delete g.ship.fire],
  ["fuel", (g) => (g.ship.charge = 2)],
  ["fuel", (g) => (g.ship.charge = null)],
  // It has sails fitted, which are no use to an engine.
  ["gear", (g) => (g.ship.drive = "steam")],
  ["cargo", (g) => delete g.ship.hold.coal],
  ["stores", (g) => delete g.stores.oil],
  ["a laid up ship's drive", (g) => delete g.laidUp[0].ship.drive],
  ["a captain's fuel", (g) => (g.captains[0].ship.fire = 9)],
  ["another boat's drive", (g) => (g.boats[0].ship.drive = 4)],
  ["ports", (g) => (g.world.ports[0].usual.coal = 0)],
  [
    "ports",
    (g) =>
      (Object.assign(g.world.ports[0], {
        usual: { ...g.world.ports[0].usual, oil: 0 },
      }).stock.oil = 1),
  ],
  ["crew", (g) => (g.ship.hands = 11)],
  ["crew", (g) => (g.ship.hands = 0)],
  // Nine hands fit in a cutter and not in a skiff.
  ["ship's name", (g) => (g.called = 4)],
  ["locker", (g) => (g.locker = ["anchor"])],
  ["locker", (g) => (g.locker = null)],
  ["fleet", (g) => (g.laidUp[0].island = -4)],
  ["fleet", (g) => (g.laidUp[0].how = "lost")],
  // A hull being built is on a queue. It is no ship yet, and nothing laid up is still building.
  ["fleet", (g) => (g.laidUp[0].how = "building")],
  ["fleet", (g) => Object.assign(g.laidUp[1], { how: "building", ready: g.tick + DAY })],
  ["fleet", (g) => (g.laidUp[1].ready = 1e11)],
  ["a laid up ship's gear", (g) => g.laidUp[0].ship.gear.push("muskets", "chaser")],
  ["a laid up ship's crew", (g) => (g.laidUp[0].ship.hands = 90)],
  ["people", (g) => (g.people[0].role = "king")],
  ["people", (g) => (g.people[0].trait = "none")],
  ["people", (g) => (g.people[1].role = "cook")],
  ["people", (g) => (g.people[1].owed = -1)],
  ["ports", (g) => (g.world.ports[0].berth.until = 1e11)],
  ["ports", (g) => (g.world.ports[0].berth.person.role = 3)],
  ["crew", (g) => (g.ship.kind = "skiff")],
  ["cargo", (g) => (g.ship.hold.fibre = 200)],
  ["cargo", (g) => (Object.assign(g.ship, { kind: "skiff", hands: 3 }).hold.fibre = 120)],
  ["ports", (g) => delete g.world.ports],
  ["ports", (g) => (g.world.ports[0] = null)],
  ["ports", (g) => (g.world.ports[0].island = 99_999)],
  ["ports", (g) => (g.world.ports[0].island = g.home)],
  ["ports", (g) => (g.world.ports[1].island = g.world.ports[0].island)],
  ["ports", (g) => (g.world.ports[0].stock.ore = -1)],
  ["ports", (g) => (g.world.ports[0].stock.ore = 1.5)],
  ["ports", (g) => (g.world.ports[0].stock.ore = 1e9)],
  ["ports", (g) => delete g.world.ports[0].stock.ore],
  ["ports", (g) => (g.world.ports[0].usual.ore = 0)],
  ["ports", (g) => (g.world.ports[0].usual.ore = "some")],
  ["ports", (g) => (g.world.ports[0].makes = ["cheese"])],
  ["ports", (g) => (g.world.ports[0].makes = ["ore", "ore"])],
  ["ports", (g) => (g.world.ports[0].lacks = "ore")],
  ["ports", (g) => Object.assign(g.world.ports[0], { makes: ["ore"], lacks: ["ore"] })],
  ["boats", (g) => (g.boats = {})],
  ["boats", (g) => (g.boats = Array(201).fill(g.boats[0]))],
  ["boats", (g) => (g.boats[1].id = g.boats[0].id)],
  ["boats", (g) => (g.nextBoat = 5)],
  ["boats", (g) => (g.quiet = 1e9)],
  ["boats", (g) => (g.nextBoat = null)],
  ["boats", (g) => (g.boats[0].id = -1)],
  ["boats", (g) => (g.boats[0].kind = "toString")],
  ["boats", (g) => (g.boats[0].name = 7)],
  ["boats", (g) => (g.boats[0].coin = -3)],
  ["boats", (g) => (g.boats[0].bound = {})],
  ["boats", (g) => (g.boats[0].bound.x = 16_800)],
  ["boats", (g) => (g.boats[0].bound.island = 99_999)],
  ["boats", (g) => (g.boats[0].mood = "cross")],
  ["boats", (g) => (g.boats[0].shy = null)],
  ["another boat's ship", (g) => (g.boats[0].ship.x = 1e6)],
  ["another boat's ship", (g) => (g.boats[0].ship = null)],
  ["another boat's ship kind", (g) => (g.boats[0].ship.kind = "hasOwnProperty")],
  ["another boat's crew", (g) => (g.boats[1].ship.hands = 11)],
  ["another boat's rig", (g) => (g.boats[1].ship.rig = 1e4)],
  ["another boat's cargo", (g) => (g.boats[1].ship.hold.ore = 90)],
  ["ports", (g) => delete g.world.ports[0].goodwill],
  ["ports", (g) => (g.world.ports[0].goodwill = -100.5)],
  ["ports", (g) => (g.world.ports[0].goodwill = 100.5)],
  ["wary", (g) => delete g.wary],
  ["wary", (g) => (g.wary[0].until = null)],
  ["wary", (g) => (g.wary[0].island = g.home)],
  ["wary", (g) => g.wary.push({ ...g.wary[0] })],
  ["wary", (g) => (g.wary[0].until = g.tick + (CLAIM.wary + 0.1) * DAY)],
  ["holdings", (g) => delete g.holdings],
  ["holdings", (g) => (g.holdings[0] = null)],
  ["holdings", (g) => (g.holdings[0].island = 99_999)],
  ["holdings", (g) => (g.holdings[0].island = g.home)],
  ["holdings", (g) => (g.holdings[0].island = hubOf(g))],
  ["holdings", (g) => (g.holdings[1].island = g.holdings[0].island)],
  ["offices", (g) => delete g.offices],
  ["offices", (g) => (g.offices.home = -1)],
  ["offices", (g) => (g.offices.home = g.tick + 4 * DAY)],
  ["offices", (g) => (g.offices.home = 1.5)],
  ["offices", (g) => delete g.offices.home],
  ["offices", (g) => (g.offices.open = null)],
  ["offices", (g) => (g.offices.open = [0])],
  ["offices", (g) => (g.offices.open = [99])],
  ["offices", (g) => g.offices.open.push(g.offices.open[0])],
  // Two in one region, one of them only begun.
  [
    "offices",
    (g) => {
      const { region } = g.world.islands.find((i: Loose) => i.id === g.holdings[1].island);
      const held = g.holdings.map((h: Loose) => h.island);
      const spare = g.world.islands.find((i: Loose) => i.region === region && !held.includes(i.id));
      const building = { id: "office", ready: g.tick + 1 };
      const begun = { island: spare.id, building, buildings: [], raid: null };
      g.holdings.push({ ...structuredClone(g.holdings[1]), ...begun });
    },
  ],
  ["a holding's origins", (g) => (g.holdings[0].how = "inherited")],
  ["a holding's dates", (g) => (g.holdings[0].since = g.tick + 1)],
  ["a holding's dates", (g) => (g.holdings[0].since = -1)],
  ["a holding's dates", (g) => (g.holdings[0].visited = g.tick + 1)],
  ["a holding's dates", (g) => delete g.holdings[0].visited],
  ["a holding's dates", (g) => delete g.holdings[0].warned],
  ["a holding's dates", (g) => (g.holdings[0].warned = g.tick + 1)],
  ["a holding's dates", (g) => delete g.holdings[0].quiet],
  ["a holding's dates", (g) => (g.holdings[0].quiet = g.tick + 2 * DAY + 1)],
  ["a holding's supplies", (g) => delete g.holdings[0].saidHungry],
  ["a holding's supplies", (g) => (g.holdings[0].saidHungry = 1)],
  ["a holding's dates", (g) => (g.holdings[0].rested = null)],
  ["a holding's dates", (g) => (g.holdings[0].rested = g.tick + 30 * DAY)],
  ["a holding's stores", (g) => delete g.holdings[0].stores],
  ["a holding's stores", (g) => (g.holdings[0].stores.ore = -1)],
  ["a holding's stores", (g) => (g.holdings[0].stores.ore = 0.5)],
  ["a holding's stores", (g) => (g.holdings[0].stores.cheese = 1)],
  ["a holding's stability", (g) => (g.holdings[0].stability = -0.1)],
  ["a holding's stability", (g) => (g.holdings[0].stability = 100.5)],
  ["a holding's stability", (g) => (g.holdings[0].stability = null)],
  ["a holding's stability", (g) => (g.holdings[0].stage = "sulking")],
  ["a holding's garrison", (g) => (g.holdings[0].garrison = -1)],
  ["a holding's garrison", (g) => (g.holdings[0].garrison = 1.5)],
  ["a holding's garrison", (g) => (g.holdings[0].garrison = 1e9)],
  ["a holding's supplies", (g) => (g.holdings[0].meal = 1.5)],
  ["a holding's supplies", (g) => (g.holdings[0].making = -0.5)],
  ["a holding's buildings", (g) => (g.holdings[0].buildings = "fort")],
  ["a holding's buildings", (g) => (g.holdings[0].buildings = ["workshop", "constructor"])],
  ["a holding's buildings", (g) => (g.holdings[0].buildings = ["workshop", "fort", "fort"])],
  ["a holding's buildings", (g) => delete g.holdings[0].building],
  ["a holding's buildings", (g) => (g.holdings[0].building.id = "moat")],
  ["a holding's buildings", (g) => (g.holdings[0].building.id = "fort")],
  ["a holding's buildings", (g) => (g.holdings[0].building.ready = g.tick + 3 * DAY)],
  ["a holding's buildings", (g) => (g.holdings[0].building.ready = null)],
  ["a holding's workshop", (g) => (g.holdings[0].buildings = ["fort"])],
  ["a holding's workshop", (g) => (g.holdings[0].jobs[0].recipe = "cheese")],
  ["a holding's workshop", (g) => (g.holdings[0].jobs[1].ticks = DAY)],
  ["a holding's workshop", (g) => (g.holdings[0].jobs[0].left = 0)],
  ["a holding's workshop", (g) => (g.holdings[0].jobs[0].left = 5)],
  ["a holding's workshop", (g) => (g.holdings[0].jobs[0].left = null)],
  // Only what is made can be waiting for room.
  ["a holding's workshop", (g) => (g.holdings[0].jobs[1].left = 1)],
  ["a holding's workshop", (g) => delete g.holdings[0].jobs],
  // Home is improved at home.
  ["a holding's workshop", (g) => g.holdings[0].jobs.push({ level: 4, ticks: 5 })],
  // Gear is all or nothing.
  ["a holding's workshop", (g) => (g.holdings[0].jobs[0].recipe = "sails")],
  ["workshop", (g) => (g.jobs[0].left = 9)],
  [
    "a holding's workshop",
    (g) => Object.assign(g.holdings[0].jobs[1], { hull: "skiff", called: "Both" }),
  ],
  [
    "a holding's workshop",
    (g) => g.holdings[0].jobs.push({ hull: "skiff", called: "Stuck", ticks: 0 }),
  ],
  ["a holding's raid", (g) => delete g.holdings[0].raid],
  ["a holding's raid", (g) => (g.holdings[0].raid.lands = g.tick + (WARNING + 0.1) * DAY)],
  ["a holding's raid", (g) => (g.holdings[0].raid.lands = null)],
  ["a holding's raid", (g) => (g.holdings[0].raid.strength = -1)],
  ["a holding's raid", (g) => (g.holdings[0].raid.strength = 1e6)],
  ["a holding's raid", (g) => (g.holdings[0].raid.strength = 0)],
  // Raiders and militia are only about during the fight they came for.
  ["stake", (g) => (g.boats[0].kind = "raider")],
  ["stake", (g) => (g.boats[1].kind = "militia")],
  // There is no fight for it to be about.
  ["stake", (g) => (g.stake = { island: g.holdings[0].island, what: "raid" })],
  ["stake", (g) => delete g.stake],
  ["a holding's raid", (g) => (g.holdings[1].raid.by = "the sea")],
  ["ports", (g) => (g.world.ports[0].news.what = "cheese")],
  ["ports", (g) => (g.world.ports[0].news.good = "ore")],
  ["ports", (g) => (g.world.ports[0].news.times = 50)],
  ["ports", (g) => (g.world.ports[0].news.until = g.tick + 6 * DAY)],
  ["boats", (g) => (g.boats[1].flag = "nobody")],
  ["boats", (g) => (g.boats[1].flag = "bureau")],
  ["boats", (g) => (g.boats[1].fleet = 3)],
  ["boats", (g) => Object.assign(g.boats[0], { flag: "salvage", fleet: 2 })],
  ["powers", (g) => delete g.powers],
  ["powers", (g) => g.powers.pop()],
  ["powers", (g) => g.powers.reverse()],
  ["powers", (g) => (g.powers[0].coin = -1)],
  ["powers", (g) => (g.powers[0].coin = 0.5)],
  ["powers", (g) => (g.powers[0].seat = g.home)],
  ["powers", (g) => (g.powers[0].view = 101)],
  ["powers", (g) => delete g.powers[0].toward.salvage],
  ["powers", (g) => (g.powers[0].toward.salvage = -101)],
  ["powers", (g) => (g.powers[0].wars = [])],
  ["powers", (g) => (g.powers[0].wars = ["unmoored", "bureau"])],
  ["powers", (g) => (g.powers[0].terms.kind = "grudge")],
  ["powers", (g) => (g.powers[0].terms.until = g.tick + 5)],
  ["powers", (g) => (g.powers[1].terms.until = null)],
  ["powers", (g) => (g.powers[1].terms.until = g.tick + (TREATY.truce + 0.1) * DAY)],
  ["powers", (g) => (g.powers[1].terms.tribute.coin = 0)],
  ["powers", (g) => (g.powers[1].terms.tribute.coin = TREATY.most + 1)],
  ["powers", (g) => (g.powers[1].terms.tribute.by = "salvage")],
  ["powers", (g) => (g.powers[1].terms.tribute.until = null)],
  ["powers", (g) => (g.powers[2].terms.tribute = g.powers[1].terms.tribute)],
  ["powers", (g) => (g.powers[3].wants.what = "cheese")],
  ["powers", (g) => (g.powers[3].wants.coin = 5)],
  ["powers", (g) => (g.powers[3].wants.what = "tribute")],
  ["powers", (g) => (g.powers[3].wants.until = g.tick + 2 * DAY)],
  ["powers", (g) => delete g.powers[3].wants],
  ["powers", (g) => (g.powers[0].thinks = g.tick + 2 * DAY)],
  ["powers", (g) => (g.powers[0].hears = g.tick + (TREATY.sore + 0.1) * DAY)],
  ["domains", (g) => delete g.domains],
  ["domains", (g) => (g.domains[0].by = "nobody")],
  ["domains", (g) => (g.domains[0].strength = -1)],
  ["domains", (g) => (g.domains[0].since = g.tick + 1)],
  ["domains", (g) => (g.domains[0].island = g.home)],
  ["domains", (g) => (g.domains[0].island = hubOf(g))],
  ["domains", (g) => (g.domains[0].island = g.holdings[0].island)],
  ["domains", (g) => (g.domains[0].island = g.domains[1].island)],
  ["fleets", (g) => (g.nextFleet = 4)],
  ["fleets", (g) => (g.fleets[2].id = 1)],
  ["fleets", (g) => (g.fleets[2].by = "nobody")],
  ["fleets", (g) => (g.fleets[2].why = "fun")],
  ["fleets", (g) => (g.fleets[2].strength = 0)],
  ["fleets", (g) => (g.fleets[2].from = 99_999)],
  ["fleets", (g) => (g.fleets[2].to = hubOf(g))],
  ["fleets", (g) => Object.assign(g.fleets[2], { why: "attack", to: g.home })],
  ["fleets", (g) => (g.fleets[2].left = g.tick + 1)],
  ["fleets", (g) => (g.fleets[2].lands = g.tick + (REALM.voyage + 0.1) * DAY)],
  // A raid by a power is one of its fleets, and the other way round.
  ["fleets", (g) => (g.holdings[1].raid = null)],
  ["fleets", (g) => (g.holdings[1].raid.lands += 1)],
  ["fleets", (g) => g.fleets.shift()],
  ["captains", (g) => delete g.captains],
  ["captains", (g) => (g.captains = Array(CAPTAINS.most + 1).fill(g.captains[1]))],
  ["captains", (g) => (g.captains[1].id = 1)],
  ["captains", (g) => (g.captains[1].id = g.nextCaptain)],
  ["captains", (g) => delete g.nextCaptain],
  ["captains", (g) => (g.captains[0].name = 7)],
  ["captains", (g) => (g.captains[0].habit = "constructor")],
  ["captains", (g) => (g.captains[0].called = null)],
  ["captains", (g) => (g.captains[0].loyalty = 100.5)],
  ["captains", (g) => (g.captains[0].owed = -1)],
  ["captains", (g) => (g.captains[0].island = -1)],
  ["captains", (g) => (g.captains[0].ready = 1e9)],
  ["captains", (g) => (g.captains[0].leg.from = -1)],
  ["captains", (g) => (g.captains[0].leg.left = g.tick + 1)],
  ["captains", (g) => (g.captains[0].leg.lands = g.tick + (REALM.voyage + 0.1) * DAY)],
  ["captains", (g) => (g.captains[0].leg.lands = g.captains[0].leg.left - 1)],
  ["captains", (g) => (g.captains[0].order = "supply")],
  ["captains", (g) => (g.captains[0].order.kind = "sulk")],
  ["captains", (g) => (g.captains[0].order.to = g.home)],
  ["captains", (g) => (g.captains[0].order.from = -1)],
  ["captains", (g) => (g.captains[0].order = { kind: "patrol", region: 999 })],
  ["captains", (g) => (g.captains[0].order = { kind: "raid", on: "nobody" })],
  ["captains", (g) => (g.captains[0].offer.by = "nobody")],
  ["captains", (g) => (g.captains[0].offer.coin = -5)],
  ["captains", (g) => (g.captains[0].offer.until = g.tick + (LOYALTY.notice + 0.1) * DAY)],
  ["a captain's crew", (g) => (g.captains[1].ship.hands = 0)],
  ["ports", (g) => (g.world.ports[1].bridge.captain.habit = "none")],
  ["ports", (g) => (g.world.ports[1].bridge.until = g.tick + (CAPTAINS.stays * 2 + 0.1) * DAY)],
  ["boats", (g) => (g.boats[0].captain = 2)],
  ["boats", (g) => (g.boats[1].captain = 1)],
  ["boats", (g) => Object.assign(g.boats[1], { flag: undefined, captain: 1 })],
  ["meeting", (g) => delete g.meeting],
  ["battle", (g) => delete g.battle],
  ["current", (g) => (g.world.slack = 1.5)],
  ["depths", (g) => delete g.world.depths],
  ["depths", (g) => (g.world.depths = "some")],
  ["landmarks", (g) => (g.world.landmarks[0].id = "constructor")],
  ["landmarks", (g) => (g.world.landmarks[0].island = 99_999)],
  ["landmarks", (g) => (g.world.landmarks[0].told = 1)],
  ["landmarks", (g) => g.world.landmarks.push(g.world.landmarks[0])],
  ["hazards", (g) => (g.world.hazards[1].id = 0)],
  ["hazards", (g) => (g.world.hazards[1].kind = "weather")],
  ["hazards", (g) => (g.world.hazards[1].x = 1e5)],
  ["hazards", (g) => (g.world.hazards[1].reach = -1)],
  ["hazards", (g) => (g.world.hazards[1].phase = 2)],
  ["hazards", (g) => (g.world.hazards[0].held = -1)],
  ["hazards", (g) => delete g.world.hazards[0].met],
  ["hazards", (g) => (g.world.hazards[1].met = true)],
  ["hazards", (g) => delete g.world.hazards[1].held],
  ["relics", (g) => (g.world.relics[0].toward = null)],
  ["beasts", (g) => (g.beasts[0].next = 1e11)],
  ["beasts", (g) => (g.beasts[0].had = 0.5)],
  // A hush with a site, an island without one, one that is somewhere else, and one not last.
  ["beasts", (g) => (g.beasts[0].site = g.world.sites.length - 1)],
  ["beasts", (g) => (g.beasts[1].site = null)],
  ["beasts", (g) => (g.beasts[1].site = 0)],
  ["beasts", (g) => (g.beasts[1].x += 5)],
  ["beasts", (g) => (g.beasts[1].kind = "hush")],
  ["relics", (g) => (g.world.relics[0].kind = "kettle")],
  ["relics", (g) => (g.world.relics[0].region = 999)],
  ["relics", (g) => (g.world.relics[0].until = g.tick + 101 * DAY)],
  ["relics", (g) => delete g.world.relics],
  ["hub", (g) => delete g.hub],
  ["hub", (g) => (g.hub.stage = "ajar")],
  ["hub", (g) => (g.hub.stage = "settled")],
  ["hub", (g) => (g.hub.ready = g.tick + (CONTEST.reseals + 0.1) * DAY)],
  ["hub", (g) => (g.hub.answer = "keep")],
  ["hub", (g) => (g.hub.fight = "rivals")],
  ["hub", (g) => (g.hub.tries = -1)],
  ["beasts", (g) => (g.beasts[1].id = 1)],
  ["beasts", (g) => (g.beasts[1].id = g.nextBeast)],
  ["beasts", (g) => (g.beasts[0].kind = "gull")],
  ["beasts", (g) => (g.beasts[0].until = 1e9)],
  ["beasts", (g) => (g.beasts[0].y = null)],
  ["tale", (g) => delete g.tale],
  ["tale", (g) => (g.tale = { id: "door" })],
  ["tale", (g) => Object.assign(g, { tale: { id: "stairs" } }).world.landmarks.pop()],
  ["tale", (g) => Object.assign(g, { people: [], tale: { id: "stew" } })],
  ["tale", (g) => Object.assign(g, { captains: [], tale: { id: "letter" } })],
  ["events", (g) => delete g.told],
  ["events", (g) => (g.told = [])],
  ["events", (g) => (g.told.stairs = { at: 1 })],
  ["events", (g) => (g.told.bottle.at = g.tick + 1)],
  ["events", (g) => (g.told.bottle = "lately")],
  ["events", (g) => delete g.told.bottle.at],
  ["events", (g) => (g.told.bottle.as = "bearer")],
  ["events", (g) => (g.told.rain.as = "answered")],
  ["events", (g) => (g.nextEvent = 1e11)],
  ["events", (g) => (g.nextEvent = null)],
  ["lessons", (g) => delete g.taught],
  ["lessons", (g) => (g.taught = ["sail", "sail"])],
  ["lessons", (g) => (g.taught = ["fencing"])],
];

const MEETING: Damage[] = [
  ["meeting", (g) => (g.meeting.boat = 4)],
  ["meeting", (g) => (g.meeting.boat = null)],
  ["meeting", (g) => (g.meeting.by = "nobody")],
  ["meeting", (g) => (g.meeting.toll = -5)],
  ["meeting", (g) => delete g.meeting.toll],
  ["meeting", (g) => (g.meeting.talked = 1)],
  ["meeting", (g) => delete g.meeting.demanded],
  ["meeting", (g) => (g.battle = battleGame().battle)],
];

const BATTLE: Damage[] = [
  ["hub", (g) => (g.battle.works = { at: { q: 0, r: 0 }, done: 0, needs: 5 })],
  ["battle works", (g) => (g.battle.works = { at: { q: 0, r: 0 }, done: 6, needs: 5 })],
  ["tale", (g) => (g.tale = { id: "stairs" })],
  ["stake", (g) => (g.stake = "everything")],
  ["stake", (g) => (g.stake.what = "wager")],
  ["stake", (g) => (g.stake.island = 99_999)],
  // Only what is held is raided, and only a port that isn't is assaulted.
  ["stake", (g) => g.holdings.shift()],
  ["stake", (g) => (g.stake.what = "assault")],
  ["stake", (g) => (g.stake = { island: g.world.ports[0].island, what: "assault" })],
  ["stake", (g) => (g.stake = { island: g.home, what: "assault" })],
  // An island of a power's can be attacked, but not raided, nor with a raider.
  ["stake", (g) => (g.stake = { island: g.domains[0].island, what: "assault" })],
  [
    "stake",
    (g) => {
      g.boats[0].kind = "militia";
      const free = (i: Loose) =>
        ![...g.world.ports, ...g.domains, ...g.holdings].some((p: Loose) => p.island === i.id);
      g.stake = { island: g.world.islands.find(free).id, what: "assault" };
    },
  ],
  ["stake", (g) => (g.stake = null)],
  ["stake", (g) => (g.boats[0].kind = "militia")],
  ["stake", (g) => (g.boats[0].kind = "pirate")],
  ["stake", (g) => (g.boats[1].kind = "raider")],
  ["stake", (g) => g.battle.fighters.splice(1, 1)],
  ["battle", (g) => (g.battle = "ongoing")],
  ["battle land", (g) => (g.battle.land[0] = { q: FIELD.radius, r: 1 })],
  ["battle land", (g) => (g.battle.land[0] = { q: 0.5, r: 1 })],
  ["battle land", (g) => (g.battle.land = null)],
  [
    "battle land",
    (g) => (g.battle.land = Array(3 * FIELD.radius * (FIELD.radius + 1) + 2).fill({ q: 0, r: 0 })),
  ],
  ["battle wind", (g) => (g.battle.wind.to = 6)],
  ["battle wind", (g) => (g.battle.wind.strength = 1.5)],
  ["battle wind", (g) => delete g.battle.wind],
  ["battle drift", (g) => (g.battle.drift.every = 0)],
  ["battle drift", (g) => (g.battle.drift.to = -1)],
  ["battle drift", (g) => delete g.battle.drift],
  ["fighters", (g) => g.battle.fighters.splice(1)],
  ["fighters", (g) => g.battle.fighters.reverse()],
  ["fighters", (g) => (g.battle.fighters[0].side = "them")],
  ["fighters", (g) => (g.battle.fighters[1].boat = null)],
  ["fighters", (g) => (g.battle.fighters[1].boat = 4)],
  ["fighters", (g) => (g.battle.fighters[1].boat = 5)],
  ["fighters", (g) => (g.battle.fighters = Array(9).fill(g.battle.fighters[0]))],
  ["fighters", (g) => (g.battle.fighters[1].side = "us")],
  ["fighters", (g) => (g.battle.fighters[1].at = { q: FIELD.radius, r: 4 })],
  ["fighters", (g) => (g.battle.fighters[1].facing = 1.5)],
  ["fighters", (g) => (g.battle.fighters[1].moves = 5)],
  ["fighters", (g) => (g.battle.fighters[1].moves = -1)],
  ["fighters", (g) => (g.battle.fighters[1].most = 1e9)],
  ["fighters", (g) => (g.battle.fighters[1].acted = null)],
  ["fighters", (g) => delete g.battle.fighters[1].braced],
  ["fighters", (g) => (g.battle.fighters[1].began = 11)],
  ["fighters", (g) => (g.battle.fighters[1].out = "bored")],
  // Afloat with no hull, or sunk with one.
  ["another boat's hull", (g) => (g.boats[0].ship.hull = 0)],
  ["another boat's hull", (g) => (g.battle.fighters[1].out = "sunk")],
  ["battle turn", (g) => (g.battle.turn = 3)],
  ["battle turn", (g) => (g.battle.turn = -1)],
  ["battle round", (g) => (g.battle.round = 1e9)],
  ["battle round", (g) => (g.battle.round = 1.5)],
  ["battle stage", (g) => (g.battle.stage = "parley")],
  ["battle stage", (g) => (g.battle.stage = "spoils")],
  // One struck, one still fighting.
  [
    "battle stage",
    (g) => (Object.assign(g.battle, { stage: "spoils" }).fighters[1].out = "struck"),
  ],
  // Nobody left whose turn it could be.
  ["battle stage", (g) => (g.battle.fighters[0].out = "fled")],
  ["battle stage", (g) => (Object.assign(g.battle, { turn: 1 }).fighters[1].out = "struck")],
  [
    "battle stage",
    (g) => {
      for (const f of g.battle.fighters.slice(1)) f.out = "fled";
    },
  ],
  ["battle log", (g) => (g.battle.log = Array(61).fill({ what: "round", round: 1 }))],
  ["battle log", (g) => (g.battle.log = "a long story")],
  ["battle log", (g) => (g.battle.log.find((n: Loose) => n.by === "guns").by = "teeth")],
  ["battle log", (g) => (g.battle.log.find((n: Loose) => n.by === "guns").felled = "some")],
  ["battle log", (g) => (g.battle.log[0].what = "constructor")],
  ["battle log", (g) => (g.battle.log[0].round = "two")],
  ["battle log", (g) => (g.battle.log[1].to = null)],
  ["battle log", (g) => (g.battle.log[1].facing = 9)],
  ["battle log", (g) => delete g.battle.log[2].facing],
  ["battle log", (g) => (g.battle.log[3].from = { q: 9, r: 9 })],
  ["battle log", (g) => (g.battle.log[4].at = 3)],
  ["battle log", (g) => (g.battle.log[4].aim = "keel")],
  ["battle log", (g) => (g.battle.log[4].lost = -1)],
  ["battle log", (g) => (g.battle.log[5].who = null)],
  ["battle log", (g) => (g.battle.log[6].part = "crew")],
  ["battle log", (g) => (g.battle.log[6].by = "lots")],
  ["battle log", (g) => (g.battle.log[7].won = 0)],
  ["battle log", (g) => (g.battle.log[7].at = 77)],
];

/** Home at this level, with nothing under way, and a market if the level has one. */
function setLevel(g: Loose, level: number): void {
  g.harbour = { level, market: level < 3 ? null : g.harbour.market };
  g.jobs = g.jobs.filter((job: Loose) => !("level" in job));
}

/** The step up at home that is on the rich game's queue. */
const refit = (drive: string): Loose => ({ drive, for: "Her", ticks: 0 });
const stepOf = (g: Loose): Loose => g.jobs.find((job: Loose) => "level" in job);

/** Home at this level, with one of its sites a size bigger than that level makes them. */
function outgrown(g: Loose, level: number): void {
  setLevel(g, level);
  sized(ownOf(g)[1], mostAt(level) + 1);
}

/** What is overhead. */
const OVERHEAD: Damage[] = [
  ["sky", (g) => delete g.sky],
  ["sky", (g) => (g.sky.rng = {})],
  ["sky", (g) => (g.sky.next = 1.5)],
  ["sky", (g) => delete g.sky.brews],
  ["sky", (g) => (g.sky.brews = -1)],
  ["sky", (g) => delete g.sky.took],
  ["sky", (g) => (g.sky.took = { rig: 1 })],
  ["sky", (g) => (g.sky.took.hull = -1)],
  ["sky", (g) => (g.sky.systems = Array(SKY.most + 1).fill(g.sky.systems[0]))],
  ["weather", (g) => (g.sky.systems[0].id = 4)],
  ["weather", (g) => (g.sky.systems[1].id = 5)],
  ["weather", (g) => (g.sky.systems[0].kind = "drizzle")],
  ["weather", (g) => (g.sky.systems[0].strength = 2)],
  ["weather", (g) => (g.sky.systems[1].strength = SKY.strengths + 1)],
  ["weather", (g) => (g.sky.systems[1].strength = 0)],
  ["weather", (g) => (g.sky.systems[0].x = 1e6)],
  ["weather", (g) => (g.sky.systems[0].y = null)],
  ["weather", (g) => (g.sky.systems[0].reach = SKY.widest + 1)],
  ["weather", (g) => (g.sky.systems[0].since = g.tick + 1)],
  ["weather", (g) => (g.sky.systems[0].until = 0)],
  ["weather", (g) => (g.sky.systems[0].until = 1e9)],
  ["weather", (g) => (g.sky.systems[1].told = 1)],
  ["weather", (g) => (g.sky.systems[0].told = true)],
];

/** The machine is only in the fight about it, with every warden there is on one side, and nobody else. */
const MACHINE: Damage[] = [
  ["hub", (g) => delete g.battle.works],
  ["hub", (g) => (g.hub.fight = "rivals")],
  ["hub", (g) => (g.boats[0].kind = "pirate")],
  ["hub", (g) => g.boats.push({ ...g.boats[0], id: g.nextBoat++ })],
  ["hub", (g) => (g.hub.stage = "asking")],
  ["battle works", (g) => (g.battle.works.done = CONTEST.needs[2] + 1)],
  ["battle works", (g) => (g.battle.works.at = null)],
];

describe("damaged saves", () => {
  it.each([
    ["at sea", richGame, AT_SEA],
    ["overhead", richGame, OVERHEAD],
    ["in a meeting", meetingGame, MEETING],
    ["in a battle", battleGame, BATTLE],
    ["at the machine", () => below([{}, {}], [{}, {}]), MACHINE],
  ] as const)("are each refused for the right reason: %s", (_, make, cases) => {
    const good = JSON.parse(writeSave(make()));
    for (const [why, change] of cases) {
      const file = structuredClone(good);
      change(file.game);
      let said = "nothing";
      try {
        parseSave(JSON.stringify(file));
      } catch (e) {
        if (!(e instanceof SaveError)) throw e;
        said = e.message;
      }
      expect(said, String(change)).toBe(`That save is damaged (${why}).`);
    }
  });

  it("anything that is let in can be played", () => {
    const rng = seedRng("vandal");
    const good = JSON.parse(writeSave(richGame()));
    // Only the first few of a long list: the rest are the same.
    const paths: string[][] = [];
    const explore = (v: Loose, path: string[]) => {
      paths.push(path);
      if (typeof v === "object" && v !== null)
        for (const key of Object.keys(v).slice(0, 12)) explore(v[key], [...path, key]);
    };
    for (const key of Object.keys(good.game)) explore(good.game[key], [key]);
    const odd = [null, -1, 0, 0.5, 3, 1e6, 1e300, "ore", "__proto__", true, [], {}];
    let played = 0;
    for (let i = 0; i < 180; i++) {
      const file = structuredClone(good);
      const path = pick(rng, paths);
      let at = file.game;
      for (const key of path.slice(0, -1)) at = at[key];
      if (next(rng) < 0.2) delete at[path.at(-1) as string];
      else at[path.at(-1) as string] = pick(rng, odd);
      let game: Game;
      try {
        game = parseSave(JSON.stringify(file));
      } catch (e) {
        expect(e, path.join(".")).toBeInstanceOf(SaveError);
        continue;
      }
      played++;
      run(game, 40);
      game.work = null;
      const [port] = game.world.ports;
      if (port) anchorBy(game, islandById(game.world, port.island));
      for (const good of GOOD_IDS) {
        obey(game, { type: "sell", good, amount: 5 });
        obey(game, { type: "buy", good, amount: 5 });
      }
      obey(game, { type: "repair" });
      const [holding] = game.holdings;
      if (holding) {
        anchorBy(game, islandById(game.world, holding.island));
        obey(game, { type: "store", good: "timber", amount: 5 });
        obey(game, { type: "craft", recipe: "planks" });
        obey(game, { type: "build", building: "storehouse" });
        obey(game, { type: "station", hands: -1 });
        run(game, 1);
      }
      anchorHome(game);
      for (const good of GOOD_IDS) {
        // No more than a save may say there is, which is what the vandal may have put there.
        game.stores[good] = Math.min(1e6, game.stores[good] + 60);
        obey(game, { type: "sell", good, amount: 5 });
        obey(game, { type: "buy", good, amount: 5 });
      }
      obey(game, { type: "improve" });
      obey(game, { type: "build-ship", hull: "brig" });
      run(game, 1);
      expect(() => parseSave(writeSave(game)), path.join(".")).not.toThrow();
    }
    expect(played).toBeGreaterThan(10);
  });

  it("a planet stripped of home's own sites, as tests strip them, is still let in", () => {
    const game = richGame();
    // The island that is there for the day is the last site of all, and goes with its site.
    game.beasts = game.beasts.filter((b) => b.site === null);
    expect(game.world.sites.pop()).toMatchObject({ home: false, island: null });
    expect(game.world.sites.at(-1)).toMatchObject({ home: true, kind: SITES.homeSea });
    game.world.sites.pop();
    expect(parseSave(writeSave(game))).toEqual(game);
    game.world.sites = game.world.sites.filter((s) => !s.home);
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("a new game is sound, whatever it is called", () => {
    for (const seed of ["", "constructor", "Brim Major", "🐚"]) {
      const game = newGame(seed);
      expect(parseSave(writeSave(game))).toEqual(game);
    }
  });
});

describe("the build that wrote a save", () => {
  it("is written beside the game, not in it, whether or not it says when", () => {
    const game = newGame("stamped");
    for (const text of [writeSave(game), writeSave(game, 1_700_000_000_000)]) {
      const file = JSON.parse(text);
      expect(file.release).toBe(VERSION);
      expect(file.version).toBe(SAVE_VERSION);
      expect(file.game).not.toHaveProperty("release");
      expect(parseSave(text)).toEqual(game);
    }
  });

  it("is missing from every save made before it was written down, and they open", () => {
    const file = JSON.parse(writeSave(richGame()));
    delete file.release;
    expect(parseSave(JSON.stringify(file))).toEqual(richGame());
    expect(JSON.parse(fixture("save-v9"))).not.toHaveProperty("release");
    expect(() => parseSave(fixture("save-v9"))).not.toThrow();
  });

  it.each([
    ["a later build", "99.1.0"],
    ["an earlier one", "0.1.0"],
    ["something that isn't a version", "tuesday"],
    ["a number", 7],
    ["nothing", null],
    ["a list", [{}]],
  ])("is no reason to refuse a save: %s", (_, release) => {
    const game = richGame();
    const file = { ...JSON.parse(writeSave(game)), release };
    expect(parseSave(JSON.stringify(file))).toEqual(game);
  });
});
