import { describe, expect, it } from "vitest";
import { HULLS } from "../../src/content/hulls";
import { BERTH, SITES, START } from "../../src/content/tuning";
import { moor, newShip } from "../../src/sim/berth";
import { noGoods } from "../../src/sim/cargo";
import { windAt } from "../../src/sim/fields";
import { newGame, obey } from "../../src/sim/game";
import { dist, TAU, type Vec, wrap } from "../../src/sim/geometry";
import { loseShip } from "../../src/sim/loss";
import { type Site, siteInReach } from "../../src/sim/sites";
import { secondsOf } from "../../src/sim/state";
import { atCoast, generateWorld, type Island, islandById, type World } from "../../src/sim/world";
import { gameAtYard } from "../helpers/fleet";
import { anchorBy, anchorHome, freshGame, openSea, ordinaryWaters } from "../helpers/game";
import { finishWork } from "../helpers/queue";

const SEEDS = ["Trivet Major", "Gasket Proper", "Ladle Minor", "Colander Again", "Awning Minor"];
const MORE = Array.from({ length: 40 }, (_, i) => `berth-${i}`);

describe("where a new boat waits", () => {
  it("is clear of every place to work, so home is what the player sees first", () => {
    for (const seed of [...SEEDS, ...MORE]) {
      const game = freshGame(seed);
      expect(siteInReach(game), seed).toBeNull();
      for (const site of game.world.sites)
        expect(dist(site, game.ship), seed).toBeGreaterThan(SITES.reach);
    }
  });

  // The ship needs a gap on the fixed coast, whatever the wind.
  it("finds a narrow gap between home's sites: scan-61", () => {
    const game = newGame("scan-61");
    expect(siteInReach(game)).toBeNull();
    for (const site of game.world.sites) expect(dist(site, game.ship)).toBeGreaterThan(SITES.reach);
  });

  // Only gaps lean downwind on these, and farther round there is more open water.
  it.each(["scan-11", "scan-59", "scan-271"])(
    "takes a gap downwind before going round: %s",
    (seed) => {
      const world = generateWorld(seed);
      const home = islandById(world, world.home);
      // Keep the narrow coast but put it under the ordinary wind for this test.
      ordinaryWaters(world);
      // The translated home has the same narrow gap just east of south on every seed.
      // Sweep the wind across it, keeping a wider opening on the other side.
      const downwind = 1.65 + 0.3 * ["scan-11", "scan-59", "scan-271"].indexOf(seed);
      world.wind.heading += downwind - windAt(world.wind, home, 0).to;
      const ship = newShip(world, home, 0, START.provisions);
      const off = wrap(ship.heading - windAt(world.wind, home, 0).to);
      expect(Math.abs(off)).toBeLessThan(BERTH.lean);
      expect(world.sites.some((site) => dist(site, ship) <= SITES.reach)).toBe(false);
    },
  );

  it("is clear on every one of three hundred planets", () => {
    const beside: string[] = [];
    for (let i = 0; i < 300; i++) {
      const world = generateWorld(`scan-${i}`);
      // The boat a new game on this planet begins with.
      const ship = newShip(world, islandById(world, world.home), 0, START.provisions);
      if (world.sites.some((site) => dist(site, ship) <= SITES.reach)) beside.push(`scan-${i}`);
    }
    expect(beside).toEqual([]);
  });

  it("is still off the home island", () => {
    for (const seed of SEEDS) {
      const game = freshGame(seed);
      const home = game.world.islands.find((i) => i.id === game.home);
      if (!home) throw new Error("no home");
      expect(dist(home, game.ship)).toBeLessThan(home.reach + SITES.reach);
    }
  });
});

/** A place to work, where a test wants one. */
const siteAt = (at: Vec, more: Partial<Site> = {}): Site => ({
  id: 0,
  kind: "timber",
  region: 1,
  island: null,
  x: at.x,
  y: at.y,
  stock: 10,
  max: 10,
  unease: 0,
  shutUntil: null,
  known: false,
  home: false,
  ...more,
});

/** Where a boat would wait off this island if there were nothing to work anywhere. */
const unhindered = (world: World, island: Island, time: number, kind: keyof typeof HULLS) =>
  newShip({ ...world, sites: [] }, island, time, 0, kind);

describe("a boat put beside an island that isn't home", () => {
  it.each([
    ["charted", true],
    ["uncharted", false],
  ])("washes up at a port clear of a site there, %s", (_, known) => {
    // One a skiff could get home from.
    const game = newGame("harbour");
    const { ports, home } = game.world;
    const isNear = ({ region }: Island) => region === islandById(game.world, home).region;
    const island = ports.map((p) => islandById(game.world, p.island)).find(isNear) as Island;
    anchorBy(game, island);
    island.seen = true;
    game.tick = 5000;
    // A site exactly where the boat would have been left.
    const spot = unhindered(game.world, island, secondsOf(game), "skiff");
    const site = siteAt(spot, { island: island.id, region: island.region, known });
    game.world.sites = [site];
    loseShip(game, "lost-over-rim");
    expect(atCoast(island, game.ship)).toBe(true);
    expect(game.ship.anchored).toBe(true);
    expect(dist(spot, game.ship)).toBeGreaterThan(SITES.reach);
    expect(siteInReach(game)).toBeNull();
  });

  it.each([
    ["charted", true],
    ["uncharted", false],
  ])("lays a new hull down clear of a site on that island, %s", (_, known) => {
    const { game, island, holding } = gameAtYard();
    game.tick = 7000;
    const spot = unhindered(game.world, island, secondsOf(game), "cutter");
    const site = siteAt(spot, { island: island.id, region: island.region, known });
    game.world.sites = [site];
    holding.stores = noGoods(HULLS.cutter.needs);
    expect(obey(game, { type: "build-ship", hull: "cutter" })).toEqual([]);
    // It is put in the water when it is launched, not when it is ordered.
    expect(game.laidUp).toEqual([]);
    finishWork(game);
    const [laid] = game.laidUp;
    if (!laid) throw new Error("nothing was launched");
    expect(laid).toMatchObject({ island: island.id, how: "kept", ship: { kind: "cutter" } });
    expect(atCoast(island, laid.ship)).toBe(true);
    expect(dist(spot, laid.ship)).toBeGreaterThan(SITES.reach);
  });

  it("is where the wind and the open water put it when nothing is in the way", () => {
    const { game, island } = gameAtYard();
    const spot = unhindered(game.world, island, 0, "skiff");
    game.world.sites = [siteAt({ x: spot.x + 5000, y: spot.y })];
    expect(newShip(game.world, island, 0, 0)).toEqual(spot);
  });
});

describe("looking round the coast for a berth", () => {
  /**
   * A round island alone in the sea, with sites all round it where a boat would moor. They leave
   * one stretch of coast clear, this far round from downwind and this wide, or none at all.
   */
  function walled(gap: { at: number; wide: number } | null) {
    const game = openSea(newGame("berth-0"));
    const home = islandById(game.world, game.home);
    Object.assign(home, { coast: home.coast.map(() => 300), reach: 300 });
    const downwind = windAt(game.world.wind, home, 0).to;
    // How far round the coast one site keeps a boat off, either way.
    const out = dist(home, moor(home, 0));
    const shadow = 2 * Math.asin((SITES.reach + BERTH.clear) / (2 * out));
    const from = gap ? downwind + gap.at + gap.wide / 2 + shadow : downwind;
    const to = gap ? downwind + gap.at - gap.wide / 2 - shadow + TAU : downwind + TAU;
    const angles = [to];
    for (let angle = from; angle < to; angle += shadow) angles.push(angle);
    game.world.sites = angles.map((angle, id) => siteAt(moor(home, angle), { id }));
    const ship = newShip(game.world, home, 0, START.provisions);
    /** How far round from downwind the boat was put. */
    const round = wrap(Math.atan2(ship.y - home.y, ship.x - home.x) - downwind);
    return { game, ship, round, sites: game.world.sites };
  }

  it.each([2.25, -1.95, 0.45, -0.75, 3.1])(
    "finds the one gap a few degrees wide, %f round from downwind",
    (at) => {
      const wide = 0.1;
      const { ship, round, sites } = walled({ at, wide });
      expect(Math.abs(wrap(round - at))).toBeLessThan(wide / 2);
      for (const site of sites) expect(dist(site, ship)).toBeGreaterThan(SITES.reach);
    },
  );

  it("leans downwind when it can, and goes no further round than it must", () => {
    // Half the coast is clear, the half that is downwind.
    const { round } = walled({ at: 0, wide: TAU / 2 });
    expect(Math.abs(round)).toBeLessThanOrEqual(BERTH.lean);
    // Only the far side is: it goes there, and no nearer the wind than the gap begins.
    const far = walled({ at: Math.PI, wide: 1 });
    expect(Math.abs(far.round)).toBeGreaterThan(Math.PI - 0.5);
    for (const site of far.sites) expect(dist(site, far.ship)).toBeGreaterThan(SITES.reach);
  });

  it("takes a berth beside a site only when the whole coast is beside one", () => {
    const { ship, round, sites } = walled(null);
    expect(round).toBeCloseTo(0);
    expect(sites.some((site) => dist(site, ship) <= SITES.reach)).toBe(true);
    expect(ship.anchored).toBe(true);
  });
});

describe("the test helper that anchors at home", () => {
  it("anchors clear of home's sites", () => {
    for (const seed of [...SEEDS, ...MORE.slice(0, 10)]) {
      const game = freshGame(seed);
      anchorHome(game);
      expect(siteInReach(game), seed).toBeNull();
    }
  });
});
