import { settled } from "../src/bot/powers";
import { GOOD_IDS } from "../src/content/goods";
import { HARBOUR_LEVELS } from "../src/content/harbour";
import type { SiteKind } from "../src/content/sites";
import type { ThemeId } from "../src/content/themes";
import { DISC } from "../src/content/tuning";
import { homeSpot } from "../src/render/home";
import { type Game, newGame, obey } from "../src/sim/game";
import { polar, type Vec } from "../src/sim/geometry";
import { windOver } from "../src/sim/handling";
import { freshStock } from "../src/sim/market";
import { siteInReach } from "../src/sim/sites";
import { type BattleAct, type BattleNote, ticksIn } from "../src/sim/state";
import { coastRadius, type Island, islandById, regionAt } from "../src/sim/world";
import { addBoat, joinBattle } from "../test/helpers/fight";
import { anchorAt, anchorBy, clearTheSky, homeSite } from "../test/helpers/game";
import { control } from "../test/helpers/hub";
import { afloat } from "../test/helpers/powers";

/**
 * The planet the trailer is filmed on. Its ship and its home have names that can be shown to anybody,
 * which most planets' don't.
 */
export const PLANET = "Tilt Adjacent";

/** A game on the trailer's planet that has nothing to say about how to begin. */
function begun(): Game {
  const game = clearTheSky(newGame(PLANET));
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

/**
 * At anchor along the shore from home's harbour, with home at this level and its stores full. The
 * ship lies where the harbour is drawn `at` this many pixels from the middle of the screen, as near
 * as the coast allows, at this zoom, and where no place to work is in reach to have a card of its own.
 */
export function homeAt(level: number, zoom: number, at: Vec): Game {
  const game = begun();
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

/** The orders the fight scene gives, in turn: a broadside, the end of the turn, and over the rail. */
export const ORDERS: BattleAct[] = [
  { do: "fire", at: 1, aim: "hull", by: "guns" },
  { do: "end" },
  { do: "board", at: 1 },
];

/**
 * A fight in its first round: a brig with everything, with a cutter close on its beam whose sails
 * are too far gone for it to come round and board first. Its luck is such that the scene's orders
 * make a scene: the whole broadside lands, the cutter gets ready for boarders, and when boarded it
 * gives up.
 */
export function fight(): Game {
  const game = begun();
  const gear = ["muskets", "guns", "grapnels"] as Game["ship"]["gear"];
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, kind: "brig", hands: 20, gear });
  const theirs = { kind: "cutter", hands: 8, rig: 15, gear: ["muskets", "guns"] } as const;
  const boat = addBoat(game, "pirate", { ...theirs, gear: [...theirs.gear] });
  joinBattle(game, boat, {}, { at: { q: -1, r: -1 } });
  for (let s = 0; s < 400; s++) {
    const tried = structuredClone({ ...game, rng: { s } });
    const [fired, theirs, boarded] = ORDERS.map((act) =>
      obey(tried, { type: "battle", act }).flatMap((e) => (e.type === "battle" ? [e.note] : [])),
    ) as [BattleNote[], BattleNote[], BattleNote[]];
    const landed = fired.some((n) => n.what === "fired" && n.hits === n.shots);
    const stoodOff = !theirs.some((n) => n.what === "boarded");
    const gaveUp = boarded.some((n) => n.what === "struck");
    if (landed && stoodOff && gaveUp) return { ...game, rng: { s } };
  }
  throw new Error("no luck makes the fight go that way");
}

/** Somewhere near home with no land and no place to work in reach, so that nothing comes up about either. */
function clearWater(game: Game): { x: number; y: number } {
  const { islands, sites } = game.world;
  const home = islandById(game.world, game.home);
  for (let far = home.reach + 500; far < home.reach + 3000; far += 150)
    for (let turn = 0; turn < 16; turn++) {
      const off = polar((turn / 16) * Math.PI * 2, far);
      const at = { x: home.x + off.x, y: home.y + off.y };
      const clear =
        islands.every((i) => Math.hypot(i.x - at.x, i.y - at.y) > i.reach + 350) &&
        sites.every((s) => Math.hypot(s.x - at.x, s.y - at.y) > 450);
      if (clear) return at;
    }
  throw new Error("no clear water near home");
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

/** A hundred days on: three regions the player's, the rest shared out among the powers, and a fleet out. */
export function late(): Game {
  const game = settled(PLANET, 100);
  game.stores.timber = 1;
  control(game, 3);
  charted(game);
  Object.assign(game.ship, { ...clearWater(game), anchored: true, sail: 0, speed: 0 });
  const [held] = game.holdings;
  const domain = game.domains.find((d) => d.by === "salvage");
  if (!held || !domain) throw new Error("nothing to attack, or nobody to do it");
  const lands = game.tick + ticksIn(1.5);
  held.raid = { lands, strength: 6, by: "salvage" };
  const fleet = { by: "salvage", why: "attack", to: held.island, from: domain.island } as const;
  afloat(game, { ...fleet, left: game.tick - ticksIn(1), lands });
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
