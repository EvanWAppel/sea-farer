import { tick } from "../src/bot/powers";
import { COMPANY } from "../src/content/company";
import { GOOD_IDS, RECIPES } from "../src/content/goods";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import { REGION } from "../src/content/holdings";
import { HULLS, type HullId } from "../src/content/hulls";
import { PERK_PAIRS } from "../src/content/perks";
import type { SiteKind } from "../src/content/sites";
import type { ThemeId } from "../src/content/themes";
import { DISC, TICKS_PER_SECOND } from "../src/content/tuning";
import { homeSpot } from "../src/render/home";
import { battleOf, canBoard, fighterAt, type Reach, reachOf, volleyFor } from "../src/sim/battle";
import { keepCompany } from "../src/sim/boats";
import { depthAt } from "../src/sim/depths";
import { xpFor } from "../src/sim/experience";
import { embark, type Game, obey, step } from "../src/sim/game";
import { dist, polar, type Vec, wrap } from "../src/sim/geometry";
import { windOver } from "../src/sim/handling";
import { hexDistance } from "../src/sim/hex";
import { freshStock } from "../src/sim/market";
import { siteInReach } from "../src/sim/sites";
import { aheadOf } from "../src/sim/sky";
import { type BattleAct, type BattleNote, ticksIn } from "../src/sim/state";
import { coastRadius, type Island, islandById, regionAt } from "../src/sim/world";
import { alongside, command } from "../test/helpers/captains";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { anchorAt, anchorBy, clearTheSky, homeSite } from "../test/helpers/game";
import { control } from "../test/helpers/hub";
import { hold, islandsIn } from "../test/helpers/upkeep";
import { addWeather } from "../test/helpers/weather";
import { CRUDE } from "./clean";

/**
 * What the browser draws where a new game asks it for luck. It makes the ship the Tolerable Bucket:
 * a name that can be shown to anybody, which many a ship's isn't. The planet is everybody's (D-071).
 */
export const LUCK = 7;
/** The same luck, as a game is begun with it: see `newLuck` in src/app/luck.ts. */
const DRAWN = LUCK.toString(16).padStart(8, "0").repeat(2);

/** The game that the trailer is of, from its first moment. */
export const fresh = (): Game => embark(DRAWN);

/** The same, with nothing to say about how to begin. */
function begun(): Game {
  const game = clearTheSky(fresh());
  // With something in the stores, the game no longer explains where to find it.
  game.stores.timber = 1;
  return game;
}

/** Everything on the chart: every island seen, and every place to work known. */
function charted(game: Game): Game {
  for (const island of game.world.islands) island.seen = true;
  for (const site of game.world.sites) site.known = true;
  return game;
}

/** Under way, clear of home, with the whole planet charted. */
export function underWay(): Game {
  const game = charted(begun());
  const { ship } = game;
  const out = polar(ship.heading, 260);
  Object.assign(ship, {
    x: ship.x + out.x,
    y: ship.y + out.y,
    anchored: false,
    sail: 2,
    speed: 60,
  });
  return game;
}

/** An island of a region of this kind, with the most on its coast to look at. Null if there is none. */
export function islandOf(game: Game, theme: ThemeId): Island | null {
  const { regions, islands, sites } = game.world;
  const drawn = (id: number) => sites.filter((s) => s.island === id).length;
  const fit = islands.filter(
    (i) =>
      regions[i.region]?.theme === theme && i.reach > 110 && i.reach < 220 && i.id !== game.home,
  );
  return fit.sort((a, b) => drawn(b.id) - drawn(a.id))[0] ?? null;
}

/** Sailing past an island, to the east of it and far enough off that nothing comes up about it. */
export function passing(island: number): Game {
  const game = charted(begun());
  const land = islandById(game.world, island);
  const off = coastRadius(land, 0) + 230;
  const beside = { x: land.x + off, y: land.y };
  // North or south, whichever the wind is better for.
  const { to } = windOver(game, beside);
  const heading = Math.cos(to - Math.PI / 2) > 0 ? Math.PI / 2 : -Math.PI / 2;
  const back = polar(heading, -90);
  const at = { x: beside.x + back.x, y: beside.y + back.y };
  Object.assign(game.ship, { ...at, heading, anchored: false, aground: null, sail: 2, speed: 60 });
  game.region = regionAt(game.world, at).id;
  return game;
}

/** Stopped beside one of home's own places to work, with the anchor still up. */
export function besideWork(kind: SiteKind): Game {
  const game = begun();
  anchorAt(game, homeSite(game, kind));
  game.ship.anchored = false;
  return game;
}

/** Give the player another ship, sound, with as many hands as it says, or as it needs. */
function aboard(game: Game, kind: HullId, some: Partial<Game["ship"]> = {}): Game {
  Object.assign(game.ship, { kind, hands: HULLS[kind].minHands, ...some });
  return game;
}

/** Give the player the experience that a level begins at, with every choice up to then made. */
function levelled(game: Game, level: number): Game {
  game.xp = xpFor(level);
  game.perks = PERK_PAIRS.filter((p) => p.level <= level).map((p) => p.of[1]);
  return game;
}

/** A course for home's shelf's edge, by how far round home it goes from. */
const OUT = 2.2;

/**
 * Under full sail straight out from home, this far past the edge of its shallows, or short of it, in
 * this ship. It is too deep for a skiff out there, and anything bigger takes the third level.
 */
export function offShelf(kind: HullId, past: number): Game {
  const game = levelled(aboard(begun(), kind), kind === "skiff" ? 1 : 3);
  const { world, ship } = game;
  const home = islandById(world, game.home);
  let far = 0;
  const out = (by: number) => {
    const off = polar(OUT, by);
    return { x: home.x + off.x, y: home.y + off.y };
  };
  while (depthAt(world, out(far)) === "shallow") far += 5;
  Object.assign(ship, { ...out(far + past), heading: OUT, sail: 2, speed: 70, anchored: false });
  return game;
}

/**
 * At anchor along the shore from home's harbour, with home at this level and its stores full. The
 * ship lies where the harbour is drawn `at` this many pixels from the middle of the screen, as near
 * as the coast allows, at this zoom, and where no place to work is in reach to have a card of its own.
 */
export function homeAt(level: number, zoom: number, at: Vec, game = begun()): Game {
  for (const good of GOOD_IDS) game.stores[good] = 60;
  game.coin = 60;
  const market = HARBOUR_LEVELS[level - 1]?.market ? freshStock() : null;
  game.harbour = { level, market };
  const island = islandById(game.world, game.home);
  const spot = homeSpot(island, game.world.sites);
  const shore = polar(spot, coastRadius(island, spot));
  const town = { x: island.x + shore.x, y: island.y + shore.y };
  let best = { angle: spot, off: Number.POSITIVE_INFINITY };
  for (let angle = spot - 1.2; angle <= spot + 1.2; angle += 0.04) {
    anchorBy(game, island, angle);
    if (siteInReach(game)) continue;
    const { x, y } = game.ship;
    const off = Math.hypot((town.x - x) * zoom - at.x, (town.y - y) * zoom - at.y);
    if (off < best.off) best = { angle, off };
  }
  anchorBy(game, island, best.angle);
  return game;
}

/**
 * The same game with the first luck by which this is so, however long the page takes over it: it is
 * asked four times a second for so many seconds of the clock, with nobody doing anything.
 */
function lucky(game: Game, seconds: number, isSo: (game: Game) => boolean): Game {
  const { world, ...rest } = game;
  const copy = (of: Omit<Game, "world">): Game => ({ ...structuredClone(of), world });
  const holds = (s: number): boolean => {
    const { sites, ...land } = world;
    const tried = {
      ...copy({ ...rest, rng: { s } }),
      world: { ...land, sites: structuredClone(sites) },
    };
    for (let ticks = 0; ticks <= seconds * TICKS_PER_SECOND; ticks++) {
      if (ticks % 8 === 0) {
        const { world: _, ...now } = tried;
        if (!isSo(copy(now))) return false;
      }
      step(tried, []);
    }
    return true;
  };
  for (let s = 0; s < 200; s++) if (holds(s)) return { ...game, rng: { s } };
  throw new Error("no luck will do it");
}

/** The same game with the other boats about already, all with names for anybody to see. No more come while they last. */
function peopled(game: Game): Game {
  for (let s = 0; s < 1000; s++) {
    const tried = structuredClone({ ...game, rng: { s } });
    keepCompany(tried);
    if (tried.boats.every(({ name }) => !CRUDE.test(name))) return tried;
  }
  throw new Error("no luck gives them all a name");
}

/**
 * At home with a jetty, a level that allows a sloop, and two things on the queue before it. Whenever
 * the sloop is ordered in the next few seconds, it gets a name for anybody to see.
 */
export function atWorkshop(zoom: number, at: Vec): Game {
  const game = levelled(homeAt(2, zoom, at), 3);
  game.jobs = [
    { recipe: "canvas", ticks: ticksIn(RECIPES.canvas.days * 0.4) },
    { recipe: "planks", ticks: ticksIn(RECIPES.planks.days) },
  ];
  return lucky(game, 5, (then) => {
    obey(then, { type: "build-ship", hull: "sloop" });
    const ordered = then.jobs.at(-1);
    return ordered !== undefined && "called" in ordered && !CRUDE.test(ordered.called);
  });
}

/** In a sloop, with an island in sight that nobody has noticed, which is all it wants for the fourth level. */
export function almostLevelled(): Game {
  const game = offShelf("sloop", 60);
  const { ship, world } = game;
  const off = (island: Island) => dist(island, ship) - island.reach;
  world.islands.reduce((near, i) => (off(i) < off(near) ? i : near)).seen = false;
  game.xp = xpFor(4) - 1;
  return game;
}

/** In a sloop under full sail, with a storm this many seconds or so from being over it. */
export function stormComing(seconds: number): Game {
  const game = levelled(aboard(begun(), "sloop", { hands: 9 }), 4);
  const { ship } = game;
  const coast = farLand(game, (i) => game.world.regions[i.region]?.difficulty === 1);
  Object.assign(ship, clearWater(game, 500, coast));
  game.region = coast.region;
  ship.hold.provisions = 20;
  const { to, pace } = aheadOf(game, ship);
  const [heading, speed] = [to + 2.2, 80];
  Object.assign(ship, { heading, speed, sail: 2, anchored: false });
  // Straight ahead of the ship, by how each of them is going.
  const [x, y] = [
    Math.cos(heading) * speed - Math.cos(to) * pace,
    Math.sin(heading) * speed - Math.sin(to) * pace,
  ];
  const reach = 1000;
  const off = polar(Math.atan2(y, x), reach + seconds * Math.hypot(x, y));
  addWeather(game, { strength: 3, reach, x: ship.x + off.x, y: ship.y + off.y });
  // Nothing else is to come of itself: the page is opened with whatever is on the way.
  game.nextEvent = game.tick + ticksIn(30);
  game.sky.brews = game.tick + ticksIn(30);
  return peopled(game);
}

/** A steam cutter with the wind dead against it, full ahead, with coal enough. */
export function underSteam(): Game {
  const game = levelled(aboard(begun(), "sloop", { drive: "steam", hands: 9 }), 5);
  const { ship } = game;
  // Not where the storm was.
  Object.assign(ship, clearWater(game, 1500));
  const { to } = windOver(game, ship);
  Object.assign(ship, { heading: to + Math.PI, sail: 2, speed: 95, anchored: false });
  Object.assign(ship.hold, { coal: 24, provisions: 12, salvage: 6 });
  return game;
}

/** A fight, and every order that the player gives in it. */
export interface Fought {
  game: Game;
  orders: BattleAct[];
}

/** What the player does with each turn, once the ship is where that is best done from. */
const PLAN: readonly BattleAct[] = [
  { do: "fire", at: 1, aim: "ship" },
  { do: "fire", at: 1, aim: "ship" },
  { do: "board", at: 1 },
];

/**
 * A fight between two brigs with the same guns, from its first round to its last: two volleys,
 * then over the rail. Its luck is the first with which both sides move and hit in every round
 * there is, the player is badly knocked about, and wins all the same.
 */
export function fight(): Fought {
  const game = levelled(begun(), 5);
  const armed = {
    kind: "brig",
    gear: ["muskets", "guns", "guns"] as Game["ship"]["gear"],
  } as const;
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, hands: 22, ...armed });
  const boat = addBoat(game, "pirate", { ...armed, gear: [...armed.gear], hands: 18 });
  // Far enough apart that both have some way to go.
  joinBattle(game, boat, { at: { q: -2, r: 1 } }, { at: { q: 3, r: -3 } });
  const { world, ...rest } = game;
  for (let s = 0; s < 4000; s++) {
    const orders = playOut({ ...structuredClone({ ...rest, rng: { s } }), world });
    if (orders) return { game: { ...game, rng: { s } }, orders };
  }
  throw new Error("no luck makes the fight go that way");
}

/** Play the plan to its end and say what orders that took, or null if it doesn't make a scene. */
function playOut(game: Game): BattleAct[] | null {
  const orders: BattleAct[] = [];
  const notes: BattleNote[] = [];
  const give = (act: BattleAct) => {
    orders.push(act);
    for (const e of obey(game, { type: "battle", act }))
      if (e.type === "battle") notes.push(e.note);
  };
  const began = game.ship.hands;
  for (const [turn, act] of PLAN.entries()) {
    const way = wayTo(game, act);
    if (!way) return null;
    // A step to a key.
    for (const step of way.path) give({ do: "sail", path: [step] });
    const before = notes.length;
    give(act);
    for (const did of notes.slice(before))
      if (did.what === "fired" && did.hits < did.shots * 0.4) return null;
    if (turn === PLAN.length - 1) break;
    give({ do: "end" });
    if (game.battle?.stage !== "fight") return null;
  }
  const hurt = notes.filter((n) => n.what === "fired" && n.who === 1 && n.hits > 0).length;
  const moved = notes.filter((n) => n.what === "moved" && n.who === 1).length;
  const { hull, hands } = game.ship;
  const isMade =
    game.battle?.stage === "spoils" &&
    hurt === 2 * (PLAN.length - 1) &&
    moved >= PLAN.length - 1 &&
    hull < 75 &&
    hands < began * 0.8 &&
    hands >= began * 0.5 &&
    // What the log says of these isn't for a trailer.
    !notes.some((n) => n.what === "boarded" && n.who === 1);
  return isMade ? orders : null;
}

/** The way to the best place there is to do this from, going at least two steps if it can. */
function wayTo(game: Game, act: BattleAct): Reach | null {
  const battle = battleOf(game);
  const worth = (way: Reach): number => {
    if (act.do === "fire")
      return volleyFor(game, 0, act.at, "ship", way).find((s) => s.by === "guns")?.expect ?? 0;
    const them = fighterAt(battle, 1).at;
    return act.do === "board" && canBoard(battle, game.ship, way.at, them) ? 1 : 0;
  };
  const ways = reachOf(game, 0)
    .filter(({ path }) => path.length > 1 && path.length < 5)
    .filter((way) => worth(way) > 0)
    // As near as that can be done from: this is to end over the rail.
    .map((way) => ({ way, away: hexDistance(way.at, fighterAt(battle, 1).at) }))
    .sort((a, b) => a.away - b.away || worth(b.way) - worth(a.way));
  return ways[0]?.way ?? null;
}

/** Somewhere near home, but this far off, with no land and no place to work in reach, so that nothing comes up about either. */
function clearWater(
  game: Game,
  least = 500,
  home = islandById(game.world, game.home),
): { x: number; y: number } {
  const { islands, sites } = game.world;
  for (let far = home.reach + least; far < home.reach + 3000; far += 150)
    for (let turn = 0; turn < 16; turn++) {
      const off = polar((turn / 16) * Math.PI * 2, far);
      const at = { x: home.x + off.x, y: home.y + off.y };
      const clear =
        islands.every((i) => Math.hypot(i.x - at.x, i.y - at.y) > i.reach + 350) &&
        sites.every((s) => Math.hypot(s.x - at.x, s.y - at.y) > 450);
      if (clear) return at;
    }
  throw new Error("no clear water near the island");
}

/**
 * An island away from home to go and look at: the biggest of those that fit, of which this is true.
 * A very big one would fill the screen from so far out that nothing on it was drawn yet.
 */
export function farLand(game: Game, fits: (island: Island) => boolean): Island {
  const { islands, regions } = game.world;
  const home = islandById(game.world, game.home).region;
  const far = islands.filter(
    (i) => i.region !== home && regions[i.region]?.ring !== "hub" && i.reach < 700 && fits(i),
  );
  const [biggest] = far.sort((a, b) => b.reach - a.reach);
  if (!biggest) throw new Error("no island to look at");
  return biggest;
}

/**
 * Where to start from, and which way to go, down the screen, for a dozen seconds with nothing in reach
 * to have a card about. The harbour at home is drawn as near as can be to `at`, from the middle of the
 * screen, at this zoom. Down, because escorts keep astern, and a captain's card is at the foot.
 */
function clearRun(game: Game, zoom: number, at: Vec): Vec & { heading: number } {
  const { world } = game;
  const home = islandById(world, game.home);
  const spot = homeSpot(home, world.sites);
  const shore = polar(spot, coastRadius(home, spot));
  const town = { x: home.x + shore.x, y: home.y + shore.y };
  const { to } = windOver(game, game.ship);
  const isClear = (from: Vec, heading: number) => {
    for (let far = 0; far <= 900; far += 30) {
      const off = polar(heading, far);
      const ship = { ...game.ship, x: from.x + off.x, y: from.y + off.y };
      if (siteInReach({ ...game, ship })) return false;
      // And room astern for whoever is keeping up.
      const room = COMPANY.station;
      if (world.islands.some((i) => dist(i, ship) < i.reach + room)) return false;
      if (depthAt(world, ship) !== "shallow") return false;
    }
    return true;
  };
  let best: (Vec & { heading: number }) | null = null;
  let least = Number.POSITIVE_INFINITY;
  for (let x = -500; x <= 500; x += 25)
    for (let y = -300; y <= 300; y += 25)
      // Search the full downward half of the compass. The prevailing
      // wind can rule out every heading close to due south.
      for (let heading = 0; heading <= Math.PI; heading += 0.1) {
        const from = { x: town.x - x / zoom, y: town.y - y / zoom };
        const off = Math.hypot(x - at.x, y - at.y);
        // Not into the wind.
        if (off >= least || Math.abs(wrap(to - heading)) > 2 || !isClear(from, heading)) continue;
        best = { ...from, heading };
        least = off;
      }
  if (!best) throw new Error("no clear water to sail out through");
  return best;
}

/**
 * A hundred days on: a frigate with all it can carry, sailing out from home, which is a great port by
 * now, with three captains beside it. Three regions are the player's, and the powers have shared out
 * the rest.
 */
export function late(zoom: number, at: Vec): Game {
  const game = begun();
  // And a morning, for the light.
  while (game.tick < ticksIn(100.25)) tick(game);
  // Home's own region first.
  const { region } = islandById(game.world, game.home);
  for (const id of islandsIn(game, region).slice(0, REGION.hold)) hold(game, id, { garrison: 5 });
  control(game, 3);
  for (const { stores } of game.holdings) stores.provisions = 40;
  charted(game);
  levelled(homeAt(5, zoom, at, game), 9);
  game.coin = 1840;
  const { ship } = game;
  const gear: Game["ship"]["gear"] = ["muskets", "guns", "guns", "guns", "sails", "strakes"];
  aboard(game, "frigate", { hands: 40, gear, xp: 1e5 });
  Object.assign(ship.hold, { provisions: 110, ore: 12, salvage: 8, glow: 4 });
  const { heading, ...from } = clearRun(game, zoom, at);
  Object.assign(ship, { ...from, heading, anchored: false, sail: 2, speed: 70 });
  // Where escorts keep, by `stationOf` in src/sim/company.ts, or they would all sail through it to get there.
  const { station, rows } = COMPANY;
  for (const [kind, called, name, side, far] of [
    ["brig", "Late Ledger", "Ada Quill", 1, station],
    ["sloop", "Plain Kettle", "Bo Marl", -1, station],
    ["cutter", "Fair Copy", "Tamsin Orr", 1, station + rows],
  ] as const) {
    const { x, y } = polar(heading + Math.PI + side * 0.8, far);
    const theirs = { kind, hands: HULLS[kind].minHands + 3 };
    const boat = alongside(game, command(game, theirs, { called, name }), x, y);
    Object.assign(boat.ship, { heading, speed: 70 });
  }
  return game;
}

/** Under full sail for the edge of the planet, this far short of it. The current does the rest. */
export function forTheEdge(short: number): Game {
  const game = begun();
  const heading = 0.9;
  const at = polar(heading, DISC.radius - short);
  Object.assign(game.ship, { ...at, heading, sail: 2, speed: 60, anchored: false });
  game.region = regionAt(game.world, at).id;
  return game;
}
