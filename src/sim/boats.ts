import {
  BOAT_NAMES,
  BOATS,
  type BoatClass,
  type BoatKind,
  HAGGLE,
  OUTFITS,
  type OutfitId,
  TRAFFIC,
} from "../content/boats";
import { SEA_CLAIMS } from "../content/claiming";
import { COMPANY, PACK } from "../content/company";
import { GADGET_IDS, GADGETS } from "../content/fittings";
import { type Gear, GOODS, type Good, type Goods } from "../content/goods";
import { HULL_IDS, HULLS, type HullId } from "../content/hulls";
import { POWERS, type PowerId } from "../content/powers";
import { notices, RULES, words } from "../content/seas/kopekiya";
import { words as mourning } from "../content/seas/not-amused-words";
import { type Band, CREW, type Depth, DISC, HULL, RIG, TICKS_PER_SECOND } from "../content/tuning";
import { GATHERERS } from "../content/ur-dangers";
import { startBattle } from "./battle";
import { captainById } from "./captains";
import { noGoods, roomIn, weightOf } from "./cargo";
import { edgeOver, handlingIn, isFollowing, isGuarding, keepStation, withPlayer } from "./company";
import { beingPutBack, callCaptains, callFleets, captainCrossing, isOnErrand } from "./convoy";
import { pilotCourse } from "./course";
import { hasSailed } from "./crews";
import { helmAccess } from "./deeps";
import {
  bandsPast,
  canReach,
  depthAt,
  draftBetween,
  draftOf,
  sailableAhead,
  sameWaters,
} from "./depths";
import { barToFit, mostHands } from "./fittings";
import { guidedCourse } from "./fleets";
import { easyPrey, hunting, standDownGatherers } from "./gatherers";
import { dist, polar, TAU, type Vec } from "./geometry";
import { LARGE, sailorOf, steerFor } from "./pilot";
import { inPort } from "./port";
import { meet, powerOf } from "./powers";
import { hullsOrdered } from "./queue";
import { awayFromHome, reasonable } from "./reasonableSea";
import { type BandOrHub, bandOrHubHere, easyAtHub, landOf } from "./regions";
import { int, next, pick, type Rng, range, seedRng } from "./rng";
import { type Ship, sail } from "./sailing";
import { hasLead, pursuit, visibility } from "./seas/afterglow";
import { handling as breathHandling, cleared, notice } from "./seas/breathes-out-water";
import { marketHandling, shakes, stopAtRail } from "./seas/edge-water";
import { fog } from "./seas/greenwood";
import { noticeRange } from "./seas/inherent-vice-water";
import { weather as calledWeather } from "./seas/join";
import { inspector, patrolRange } from "./seas/kopekiya-water";
import { owned as blackSails, passage } from "./seas/not-amused";
import { letOff, sight as litSight } from "./seas/small-hours";
import { gather, weighted } from "./sites";
import {
  type Boat,
  type Captain,
  type Game,
  type GameEvent,
  isHeld,
  isNight,
  secondsOf,
  ticksIn,
} from "./state";
import { wearBoats } from "./storm";
import { isArmed, soundnessFor, strengthNow, strengthOf } from "./strength";
import { inUr } from "./temples";
import { effectsAboard, effectsOf } from "./trades";
import { type Access, accessOf } from "./waterway";
import { atCoast, coastRadius, type Island, islandById, regionAt, type World } from "./world";

/** Tries at finding open water before giving up until next time. */
const TRIES = 20;
/** and how many for somewhere out of sight: in a cluster, most of the sea that far off is too deep. */
const LOOKS = 90;
/** Close enough to a place at sea to call it reached. */
const ARRIVED = 200;
/** How far ahead of itself a fleeing boat looks. */
const AWAY = 2000;

/** A hostile contact cannot be met across the border. */
export function hostile(game: Game, boat: Boat) {
  if (boat.captain !== undefined) return false;
  if (boat.kind === "trader") return isEnemy(game, boat);
  return (
    BOATS[boat.kind].tolls ||
    boat.kind === "warden" ||
    boat.kind === "raider" ||
    isEnemy(game, boat) ||
    (boat.fleet !== undefined && game.fleets.some((f) => f.id === boat.fleet && f.why !== "trade"))
  );
}
const outside = (world: World, b: Boat) =>
  b.kind === "gatherer" ? !inUr(world, b.ship) : reasonable(world, b.ship);
const barred = (game: Game, b: Boat) => hostile(game, b) && outside(game.world, b);

/** One tick for everybody else afloat: sailing, thinking, arriving, and hailing the player. */
export function passBoats(game: Game, canHail = true): GameEvent[] {
  standDownGatherers(game);
  const { tick, world } = game;
  if (tick % TRAFFIC.think === 0) {
    keepCompany(game);
    wearBoats(game, TRAFFIC.think / TICKS_PER_SECOND);
  }
  const safe = reasonable(world, game.ship);
  const sight = sightOf(game);
  let entered = false;
  const night = isNight(game);
  const time = secondsOf(game);
  const events: GameEvent[] = [];
  for (const boat of game.boats) {
    const { ship } = boat;
    const enemy = hostile(game, boat);
    if (enemy && outside(world, boat)) {
      entered = true;
      continue;
    }
    if (safe && boat.mood === "chasing") boat.mood = "sailing";
    // Swinging round fast, it must think more often, or it would pass its course and come back.
    const every = Math.abs(ship.turn) > TRAFFIC.swinging ? TRAFFIC.turning : TRAFFIC.think;
    const visibleEnemy = enemy && awayFrom(game, boat) <= sight;
    const decide = (tick + boat.id) % every === 0;
    const away = visibleEnemy && decide ? awayFromHome(world, ship) : null;
    const captain =
      boat.captain === undefined ? undefined : game.captains.find((c) => c.id === boat.captain);
    if (captain && beingPutBack(game, captain)) continue;
    if (away) {
      // Steer out through the water already under the boat. A shallow
      // draft alone could turn it back towards the home shelf.
      boat.mood = "sailing";
      boat.bound = { island: null, x: ship.x + away.x * AWAY, y: ship.y + away.y * AWAY };
      ship.anchored = false;
      Object.assign(
        ship,
        steerFor(
          { ...sailorOf(game, ship), world: around(world, ship), draft: depthAt(world, ship) },
          boat.bound,
        ),
      );
    } else if (captain?.course) pilotCourse(game, ship, captain.course);
    else if (decide) events.push(...think(game, boat, canHail));
    // Whatever it bumps into, it knew was there.
    const { x, y } = ship;
    if (!ship.anchored) {
      const how = handlingIn(game, boat, night);
      if (captain) marketHandling(game, ship, how, ship);
      breathHandling(game, ship, ship, how, !!captain);
      sail(ship, around(world, ship), time, how);
    }
    if (captain) {
      stopAtRail(game, ship);
      const result = captainCrossing(game, captain, ship, { x, y });
      if (result) {
        events.push(result);
        boat.bound = null;
        continue;
      }
    }
    if (enemy && outside(world, boat)) {
      // Already too close to complete the turn. Hold the line while the helm comes round.
      if (visibleEnemy) Object.assign(ship, { x, y });
      else entered = true;
    }
    // A diverted captain has no port timer. The position on the chart and in saves follows the boat.
    if (captain?.course) {
      const { harvest, arrived } = captain.course;
      if (arrived && harvest && ship.anchored) {
        events.push(...gather(game, harvest, captain.ship.hungry ? CREW.hungry : 1, captain));
      }
      hasSailed(captain.ship, dist(captain.ship, ship));
      Object.assign(captain.ship, { x: ship.x, y: ship.y, heading: ship.heading });
    }
  }
  if (entered) game.boats = game.boats.filter((b) => !barred(game, b));
  return events;
}

/** How far from a boat to keep its islands ready, and how far it may go before looking again. */
const AROUND = 1300;
const STALE = 400;

/**
 * The planet, with only the islands near a boat, and the large ones the pilot goes round. Going
 * through all of them for every boat on every tick is most of the work there is. Only a memory of
 * what the planet already says: with it or without it, everything happens the same.
 */
const surroundings = new WeakMap<Ship, { from: Island[]; at: Vec; near: World }>();

function around(world: World, ship: Ship): World {
  const known = surroundings.get(ship);
  const same = known?.from === world.islands && known.near.slack === world.slack;
  if (known && same && dist(known.at, ship) < STALE) return known.near;
  const near = {
    ...world,
    islands: world.islands.filter((i) => i.reach >= LARGE || dist(i, ship) < i.reach + AROUND),
  };
  sameWaters(world, near);
  surroundings.set(ship, { from: world.islands, at: { x: ship.x, y: ship.y }, near });
  return near;
}

const awayFrom = (game: Game, boat: Boat) => dist(boat.ship, game.ship);

export const sightOf = (game: Game): number =>
  litSight(game, TRAFFIC.sight * effectsOf(game).sight * fog(game));

/** Boats the player can make out from here. */
export function boatsInSight(game: Game): Boat[] {
  const far = sightOf(game);
  return game.boats.filter((b) => awayFrom(game, b) <= far);
}

/**
 * The nearest boat close enough to talk to that is willing to, if there is one. Captains are always
 * near and always willing, so anybody else comes first.
 */
export function boatInReach(game: Game): Boat | null {
  if (inPort(game)) return null;
  const isOurs = ({ captain }: Boat) => captain !== undefined;
  return nearestOf(game, (b) => !isOurs(b)) ?? nearestOf(game, isOurs);
}

function nearestOf(game: Game, which: (boat: Boat) => boolean): Boat | null {
  let best: Boat | null = null;
  let nearest: number = TRAFFIC.hail;
  for (const boat of game.boats) {
    const d = awayFrom(game, boat);
    if (
      d > nearest ||
      isShy(game, boat) ||
      !which(boat) ||
      (hostile(game, boat) && reasonable(game.world, game.ship))
    )
      continue;
    best = boat;
    nearest = d;
  }
  return best;
}

export const isShy = (game: Game, boat: Boat): boolean => game.tick < boat.shy;

/** Whether it sails for a power that the player is at war with. */
export const isEnemy = (game: Game, { flag }: Pick<Boat, "flag">): boolean =>
  flag !== undefined && powerOf(game, flag).terms.kind === "war";

/** Whatever this boat had with the player is over. After one that gave chase, no other does for a while. */
export function leaveBe(game: Game, boat: Boat): void {
  boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  if (BOATS[boat.kind].tolls || boat.mood === "chasing")
    game.quiet = game.tick + ticksIn(TRAFFIC.quiet);
  if (boat.mood === "chasing") boat.mood = "sailing";
}

/** The player has attacked or robbed somebody. Every trader who saw it makes itself scarce. */
export function scatter(game: Game): void {
  for (const boat of game.boats) {
    if (boat.kind !== "trader" || awayFrom(game, boat) > TRAFFIC.sight) continue;
    boat.mood = "fleeing";
    boat.shy = game.tick + ticksIn(TRAFFIC.shy);
  }
}

// ---- Coming and going

export const isSafe = (at: Vec): boolean => Math.hypot(at.x, at.y) <= DISC.radius - TRAFFIC.safe;

/**
 * The deepest water a boat goes into. Whoever is sent by a power, or looks after the middle, has a
 * ship for it, whatever it looks like from here.
 */
const draftFor = ({ ship, fleet, kind, captain }: Boat): Access =>
  captain !== undefined
    ? accessOf(ship)
    : fleet !== undefined || kind === "raider" || kind === "warden"
      ? "ocean"
      : draftOf(ship);

/** Whether a boat can get to a place without going into water too deep for it. */
const canGo = (game: Game, boat: Boat, to: Vec): boolean =>
  canReach(game.world, boat.ship, to, draftFor(boat));

const isOpen = (game: Game, at: Vec) =>
  isSafe(at) && game.world.islands.every((i) => dist(i, at) > i.reach + TRAFFIC.clear);

/** Forget the boats that are far away, and let others appear beyond the horizon. */
export function keepCompany(game: Game): void {
  standDownGatherers(game);
  const sight = sightOf(game);
  game.boats = game.boats.filter((boat) => {
    if (barred(game, boat)) return false;
    const { ship, fleet, captain } = boat;
    const away = dist(ship, game.ship);
    if (captain !== undefined && game.captains.some((c) => c.id === captain && c.course))
      return true;
    if (game.course?.chase === boat.id || game.captains.some((c) => c.course?.chase === boat.id))
      return true;
    const isDone = isShy(game, boat) && fleet === undefined && captain === undefined;
    if (isDone && away > Math.max(TRAFFIC.shunned, sight)) return false;
    // One that strays too near the rim goes unseen if it can, but it can't be let go over.
    const limit = away > sight ? TRAFFIC.lost : TRAFFIC.over;
    return away <= TRAFFIC.gone && Math.hypot(ship.x, ship.y) <= DISC.radius - limit;
  });
  callFleets(game);
  callCaptains(game);
  thinPacks(game);
  const waters = bandOrHubHere(game);
  // Fleets come on top, or a busy sea would have nobody else on it. So do captains, and packs.
  const others = game.boats.filter(
    (b) => b.fleet === undefined && b.captain === undefined && b.lead === undefined,
  ).length;
  for (let n = others; n < TRAFFIC.boats[waters]; n++) {
    const at = beyondSight(game);
    if (!at) continue;
    const boat = newBoat(game, waters, at);
    game.boats.push(boat);
    if (boat.kind === "pirate") bringPack(game, waters, boat);
  }
}

/** A pirate brings a friend for each captain with the player, more often in harder waters. */
function bringPack(game: Game, waters: BandOrHub, lead: Boat): void {
  const { rng, ship: mine } = game;
  const chance = PACK[waters];
  if (chance === 0) return;
  const band = easyAtHub(waters);
  for (const { ship } of withPlayer(game)) {
    if (next(rng) >= chance) continue;
    const off = polar(next(rng) * TAU, COMPANY.station);
    const at = { x: lead.ship.x + off.x, y: lead.ship.y + off.y };
    if (reasonable(game.world, at) || !isOpen(game, at) || dist(at, mine) <= sightOf(game))
      continue;
    const { cls, gadgets } = classFor("pirate", null, waters);
    const draft = draftBetween(game.world, at, mine);
    const build = match(rng, cls, band, TRAFFIC.match[waters], strengthOf(ship), gadgets, draft);
    const boat = fitOut(game, rng, "pirate", band, build, at);
    boat.ship.heading = lead.ship.heading;
    boat.lead = lead.id;
    game.boats.push(boat);
  }
}

/** One of a pack whose lead is gone hunts alone, and those too many for the player's company go home. */
function thinPacks(game: Game): void {
  if (!game.boats.some((b) => b.lead !== undefined)) return;
  const ids = new Set(game.boats.map((b) => b.id));
  for (const boat of game.boats)
    if (boat.lead !== undefined && !ids.has(boat.lead)) delete boat.lead;
  const most = withPlayer(game).length;
  const sight = sightOf(game);
  const before = (boat: Boat) =>
    game.boats.filter((b) => b.lead === boat.lead && b.id < boat.id).length;
  const extra = game.boats.filter(
    (b) => b.lead !== undefined && before(b) >= most && awayFrom(game, b) > sight,
  );
  if (extra.length > 0) game.boats = game.boats.filter((b) => !extra.includes(b));
}

/**
 * Open water the player can't see, even with help. It is no deeper on the way here than the player's
 * ship can sail, or than where it is, if it shouldn't be there.
 */
function beyondSight(game: Game): Vec | null {
  const { world, ship } = game;
  const here = depthAt(world, ship);
  const most = bandsPast(here, draftOf(ship)) > 0 ? here : draftOf(ship);
  const near = Math.max(TRAFFIC.appear[0], sightOf(game) * 1.05);
  const far = Math.max(TRAFFIC.appear[1], near * 1.1);
  for (let i = 0; i < LOOKS; i++) {
    const off = polar(next(game.rng) * TAU, range(game.rng, near, far));
    const at = { x: game.ship.x + off.x, y: game.ship.y + off.y };
    if (isOpen(game, at) && bandsPast(depthTo(game, at), most) === 0) return at;
  }
  return null;
}

/** The deepest water there is no way round between the player and a place. */
const depthTo = (game: Game, at: Vec): Depth => draftBetween(game.world, at, game.ship);

function newBoat(game: Game, waters: BandOrHub, at: Vec): Boat {
  const { rng } = game;
  const band = easyAtHub(waters);
  if (
    hunting(game) &&
    inUr(game.world, at) &&
    game.boats.filter((b) => b.kind === "gatherer").length < GATHERERS.count
  ) {
    const build: Build = { ...GATHERERS.build, gear: [...GATHERERS.build.gear], ...SOUND };
    const boat = fitOut(game, rng, "gatherer", band, build, at);
    boat.bound = { x: game.ship.x, y: game.ship.y, island: null };
    boat.ship.heading = Math.atan2(game.ship.y - at.y, game.ship.x - at.x);
    return boat;
  }
  // Pirates stay near the player and traders don't, so without a limit they would pile up.
  const pirates = game.boats.filter((b) => BOATS[b.kind].tolls && b.lead === undefined).length;
  const enough = pirates >= Math.ceil(TRAFFIC.pirates[waters] * TRAFFIC.boats[waters]);
  const safe = reasonable(game.world, at);
  const whose = safe ? null : powerNear(game, at);
  const kind: BoatKind =
    whose && isPatrolled(game, waters)
      ? "patrol"
      : !safe && !enough && next(rng) < TRAFFIC.pirates[waters]
        ? "pirate"
        : "trader";
  const theirs = kind === "patrol" || (kind === "trader" && whose && next(rng) < TRAFFIC.theirs);
  const { cls, gadgets } = classFor(kind, whose, waters);
  const range = TRAFFIC.match[waters];
  const build = match(rng, cls, band, range, strengthNow(game), gadgets, depthTo(game, at));
  const boat = fitOut(game, rng, kind, band, build, at);
  if (whose && theirs) boat.flag = whose;
  // The ports nearest the player, so that they pass close enough to be met.
  boat.bound = destination(game, boat, game.ship);
  if (boat.bound) boat.ship.heading = Math.atan2(boat.bound.y - at.y, boat.bound.x - at.x);
  return boat;
}

/** The power whose waters these are: whoever has the nearest island, if that is near enough. */
function powerNear(game: Game, at: Vec): PowerId | null {
  let whose: PowerId | null = null;
  let nearest: number = TRAFFIC.waters;
  for (const { by, island } of game.domains) {
    const d = dist(landOf(game, island), at);
    if (d > nearest) continue;
    whose = by;
    nearest = d;
  }
  return whose;
}

/** Whether the next boat in a power's waters is a patrol. Like pirates, they stay, so there is a limit. */
function isPatrolled(game: Game, waters: BandOrHub): boolean {
  const patrols = game.boats.filter(
    (b) => b.kind === "patrol" && b.fleet === undefined && b.captain === undefined,
  ).length;
  const most = Math.ceil(TRAFFIC.patrols * TRAFFIC.boats[waters]);
  return patrols < most && next(game.rng) < TRAFFIC.patrols;
}

/** What somebody of this kind sails, and the chance of something odd aboard. Patrols suit their power. */
export function classFor(
  kind: BoatKind,
  by: PowerId | null,
  waters: BandOrHub,
): { cls: BoatClass; gadgets: number } {
  if (kind !== "patrol" || !by) return { cls: BOATS[kind], gadgets: GADGETS.boat[waters] };
  const { hulls, outfits, gadgets } = POWERS[by].patrols;
  return { cls: { ...BOATS.patrol, hulls, outfits }, gadgets };
}

/** Give a ship a name, a cargo and some coin, and somewhere to be. */
export function fitOut(
  game: Game,
  rng: Rng,
  kind: BoatKind,
  band: Band,
  build: Build,
  at: Vec,
): Boat {
  const cls: BoatClass = BOATS[kind];
  return {
    id: game.nextBoat++,
    kind,
    name: newName(game, rng),
    ship: {
      ...build,
      ...at,
      heading: 0,
      speed: 0,
      turn: 0,
      rudder: 0,
      sail: 2,
      anchored: false,
      aground: null,
      hungry: false,
      meal: 0,
      // Everybody else goes by the wind, for now.
      drive: "sail",
      fire: 0,
      charge: 0,
      hold: lade(rng, cls, band, roomIn(build)),
      xp: 0,
    },
    coin: Math.round((int(rng, ...cls.coin) * HULLS[build.kind].hold) / HULLS.skiff.hold),
    bound: null,
    mood: "sailing",
    shy: 0,
  };
}

const allNames = () => {
  const { first, last } = BOAT_NAMES;
  return first.flatMap((a) => last.map((b) => `${a} ${b}`));
};

/** A name that none of the player's ships has, nor anybody else afloat. */
export function newName(game: Game, rng: Rng): string {
  const { called, boats, laidUp, captains } = game;
  // One on a queue has its name already.
  const ours = [...laidUp, ...captains, ...hullsOrdered(game)].map((s) => s.called);
  const taken = new Set([called, ...boats.map((b) => b.name), ...ours]);
  // Somebody with a fleet can use up every name there is, and after that they are numbered.
  for (let n = 1; ; n++) {
    const names = allNames().map((name) => (n === 1 ? name : `${name} ${n}`));
    const free = names.filter(
      (name) => !taken.has(name) && !hasLead(game, name) && !blackSails(game, name),
    );
    if (free.length > 0) return pick(rng, free);
  }
}

/** What the player's first ship is called, on this planet. */
export const christen = (seed: string): string => pick(seedRng(`ship:${seed}`), allNames());

/** Fill part of a hold with a few kinds of thing. */
function lade(rng: Rng, cls: BoatClass, band: Band, room: number): Goods {
  const hold = noGoods({ provisions: int(rng, 2, 5) });
  const want = room * range(rng, ...cls.laden);
  for (let lot = 0; lot < 3; lot++) {
    const good = weighted<Good>(rng, cls.cargo[band]);
    const fits = Math.floor((want - weightOf(hold)) / GOODS[good].weight);
    if (fits > 0) hold[good] += int(rng, Math.ceil(fits / 3), fits);
  }
  return hold;
}

export type Build = Pick<Ship, "kind" | "hands" | "gear" | "hull" | "rig">;

const WORN = { hull: (HULL.max * TRAFFIC.worn) / 100, rig: (RIG.max * TRAFFIC.worn) / 100 };
const SOUND = { hull: HULL.max, rig: RIG.max };

const OUTFIT_IDS = Object.keys(OUTFITS) as OutfitId[];
const sizeOf = (kind: HullId) => HULL_IDS.indexOf(kind);

/** What a hull ends up with, going down the list of what somebody wanted. Null if it is too small. */
function fitted(kind: HullId, outfit: OutfitId, gadget: Gear | null): Gear[] | null {
  const { gear, least }: { gear: readonly Gear[]; least?: HullId } = OUTFITS[outfit];
  if (least && sizeOf(kind) < sizeOf(least)) return null;
  const has: Gear[] = [];
  for (const id of gadget ? [...gear, gadget] : gear)
    if (barToFit({ kind, gear: has }, id) === null) has.push(id);
  return has;
}

/** A hull, fitted out and manned, with its strength when it is sound. */
interface Crewed {
  kind: HullId;
  gear: Gear[];
  hands: number;
  best: number;
}

/** Every crew that could sail a hull fitted out like this. */
function crewsFor(kind: HullId, outfit: OutfitId, gadget: Gear | null): Crewed[] {
  const gear = fitted(kind, outfit, gadget);
  if (!gear) return [];
  const { minHands } = HULLS[kind];
  const effects = effectsAboard({ gear });
  return Array.from({ length: mostHands({ kind, gear }) - minHands + 1 }, (_, i) => {
    const hands = minHands + i;
    return { kind, gear, hands, best: strengthOf({ kind, gear, hands, ...SOUND }, effects) };
  });
}

/** Share of its best strength that the worst-worn ship has left. */
const wornShare = () => {
  const ship = { kind: "skiff", hands: 1, gear: [] } as const;
  return strengthOf({ ...ship, ...WORN }) / strengthOf({ ...ship, ...SOUND });
};

/**
 * A ship between these many times as strong as `mine`, or the nearest to it that floats. `gadgets` is
 * the chance that it has something odd aboard, and `draft` the deepest water it has to sail.
 */
export function match(
  rng: Rng,
  cls: BoatClass,
  band: Band,
  [least, most]: readonly [number, number],
  mine: number,
  gadgets: number = GADGETS.boat[band],
  draft: Depth = "shallow",
): Build {
  const from = least * mine;
  const to = most * mine;
  const worn = wornShare();
  const gadget = next(rng) < gadgets ? pick(rng, GADGET_IDS) : null;
  const ways = OUTFIT_IDS.filter((id) => (cls.outfits[id] ?? 0) > 0);
  const known = new Map<HullId, Partial<Record<OutfitId, Crewed[]>>>();
  /** The crews that could bring this hull out right, in some state of repair, by how it is fitted. */
  const crews = (kind: HullId) => {
    const before = known.get(kind);
    if (before) return before;
    const suit: Partial<Record<OutfitId, Crewed[]>> = {};
    for (const id of ways) {
      const some = crewsFor(kind, id, gadget).filter(
        ({ best }) => best * worn <= to && best >= from,
      );
      if (some.length > 0) suit[id] = some;
    }
    known.set(kind, suit);
    return suit;
  };
  const floats = (kind: HullId) => bandsPast(draft, HULLS[kind].draft) === 0;
  const suits = (kind: HullId) => floats(kind) && Object.keys(crews(kind)).length > 0;

  const usual = likely(cls.hulls[band], suits);
  // Out of its depth, the player still meets people its own size: some skiffs go anywhere.
  const around = HULL_IDS.slice(0, sizeOf(TRAFFIC.biggest[band]) + 1).filter(floats);
  const kind = Object.keys(usual).length > 0 ? weighted<HullId>(rng, usual) : around.find(suits);
  if (!kind) {
    const all = around.flatMap((k) => ways.flatMap((id) => crewsFor(k, id, gadget)));
    const off = ({ best }: Crewed) => Math.max(from / best, (best * worn) / to);
    const { best, ...ship } = all.reduce((a, b) => (off(b) < off(a) ? b : a));
    return { ...ship, ...(best < from ? SOUND : WORN) };
  }
  const suit = crews(kind);
  const outfit = weighted<OutfitId>(
    rng,
    likely(cls.outfits, (id) => id in suit),
  );
  const { best, ...ship } = pick(rng, suit[outfit] as Crewed[]);
  const strength = range(rng, Math.max(from, best * worn), Math.min(to, best));
  return { ...ship, ...wear(rng, soundnessFor(strength / best)) };
}

/** Only the chances that pass a test. */
function likely<K extends string>(
  chances: Partial<Record<K, number>>,
  test: (key: K) => boolean,
): Partial<Record<K, number>> {
  const kept = (Object.entries(chances) as [K, number][]).filter(([key]) => test(key));
  return Object.fromEntries(kept) as Partial<Record<K, number>>;
}

/** Share the damage out between hull and rig, so that together they are this sound. */
function wear(rng: Rng, soundness: number): Pick<Ship, "hull" | "rig"> {
  const spare = Math.max(0, Math.min(1 - soundness, soundness - TRAFFIC.worn / 100));
  const tilt = range(rng, -spare, spare);
  // Fractions can add up to a hair over 1, which a save would be right to object to.
  return {
    hull: HULL.max * Math.min(1, soundness + tilt),
    rig: RIG.max * Math.min(1, soundness - tilt),
  };
}

// ---- Thinking

/** Decide what it is about, and set the helm for it. */
function think(game: Game, boat: Boat, canHail: boolean): GameEvent[] {
  const { ship } = boat;
  if (isFollowing(game, boat)) {
    keepStation(game, boat, around(game.world, ship));
    return [];
  }
  if (boat.captain !== undefined && !isBound(game, boat)) {
    ship.anchored = false;
    boat.bound = destination(game, boat, ship);
  }
  boat.mood = moodNow(game, boat);
  if (canHail && boat.mood === "chasing" && awayFrom(game, boat) <= TRAFFIC.hail)
    return confront(game, boat);
  if (ship.anchored) {
    // A captain on an errand is off again when the numbers say so.
    if (boat.captain !== undefined && !isGuarding(game, boat)) return [];
    const stays = next(game.rng) >= TRAFFIC.think / ticksIn(TRAFFIC.stay);
    if (stays && boat.mood === "sailing") return [];
    ship.anchored = false;
    // A fleet that has got there early waits for its moment.
    if (boat.fleet === undefined) boat.bound = destination(game, boat, ship);
  }
  const to = target(game, boat);
  Object.assign(
    ship,
    to
      ? steerFor(
          {
            ...sailorOf(game, ship),
            world: around(game.world, ship),
            draft: boat.captain !== undefined ? helmAccess(game, ship) : draftFor(boat),
          },
          to,
        )
      : { sail: 0, rudder: 0 },
  );
  return [];
}

/** Whether a captain's boat is on its way to somewhere they are meant to be. */
function isBound(game: Game, { captain, bound }: Boat): boolean {
  const { leg, island, order } = captainById(game, captain as number);
  if (!bound) return false;
  return bound.island === island || (leg === null && order?.kind === "patrol");
}

function spots(game: Game, boat: Boat, range: number) {
  const distance = awayFrom(game, boat);
  const sight = range * visibility(game) * noticeRange(game, distance);
  return distance <= notice(game, sight);
}

function moodNow(game: Game, boat: Boat): Boat["mood"] {
  if (cleared(game, boat)) return "fleeing";
  const { mood, kind } = boat;
  if (pursuit(game) || calledWeather(game) === "midnight") return "sailing";
  if (mood === "fleeing" && isShy(game, boat)) return "fleeing";
  // Traders keep clear of anybody their power is at war with.
  if (kind === "trader" && isEnemy(game, boat)) {
    const near = mood === "fleeing" ? TRAFFIC.shake : TRAFFIC.chase;
    return spots(game, boat, near) ? "fleeing" : "sailing";
  }
  if (mood === "fleeing" || !isHunter(game, boat) || reasonable(game.world, game.ship))
    return "sailing";
  // Nobody follows the player where they would come to grief themselves.
  if (!canGo(game, boat, game.ship)) return "sailing";
  const { tolls } = BOATS[kind];
  const reach =
    (mood === "chasing" ? TRAFFIC.shake : kind === "gatherer" ? GATHERERS.chase : TRAFFIC.chase) *
    (tolls ? effectsOf(game).pirates : patrolRange(game, boat));
  if (!spots(game, boat, reach) || !likesItsChances(game, boat)) return "sailing";
  return kind !== "gatherer" && mood !== "chasing" && tolls && isWatched(game, boat)
    ? "sailing"
    : "chasing";
}

/** Whether it gives chase at all: pirates, and in a war the other side's patrols, unless they are busy. */
export const isHunter = (game: Game, boat: Boat): boolean =>
  !passage(game, boat) &&
  (BOATS[boat.kind].tolls ||
    (boat.kind === "patrol" &&
      patrolRange(game, boat) > 0 &&
      isEnemy(game, boat) &&
      !isOnErrand(game, boat)));

/**
 * Whether there is a patrol in sight of it, which is no place to start anything. A captain of the
 * player's is only one with orders to be: an escort is there because somebody will.
 */
const isWatched = (game: Game, { ship }: Boat): boolean =>
  game.boats.some(
    (b) => b.kind === "patrol" && dist(b.ship, ship) <= TRAFFIC.sight && isOnPatrol(game, b),
  );

const isOnPatrol = (game: Game, { captain }: Boat): boolean =>
  captain === undefined || captainById(game, captain).order?.kind === "patrol";

/** Whether this boat would stop the player, and thinks it could. */
function likesItsChances(game: Game, boat: Boat): boolean {
  if (isShy(game, boat) || !isSafe(game.ship) || shakes(game, boat.id)) return false;
  if (game.tick < game.quiet) return false;
  if (inspector(game, boat)) return !inPort(game);
  if (boat.kind === "gatherer") return hunting(game) && !inPort(game);
  // In easy waters, even they are ashamed to rob the unarmed.
  if (easyAtHub(bandOrHubHere(game)) === "easy" && !isArmed(game.ship)) return false;
  if (edgeOver(game, boat) < TRAFFIC.bold) return false;
  return !inPort(game);
}

/** It has caught up with the player. Pirates want money, and patrols don't want to talk. */
export function confront(game: Game, boat: Boat): GameEvent[] {
  if (calledWeather(game) === "midnight") return [];
  if (reasonable(game.world, game.ship) || reasonable(game.world, boat.ship)) return [];
  if (passage(game, boat)) return [{ type: "claim-log", text: mourning.hats }];
  if (!patrolRange(game, boat)) return [];
  if (
    !isHeld(game) &&
    (boat.kind === "patrol" || boat.kind === "pirate") &&
    !inspector(game, boat) &&
    SEA_CLAIMS.some((s) => s.parley?.(game))
  ) {
    if (boat.flag) meet(game, boat.flag);
    game.meeting = { boat: boat.id, by: "you", toll: null, talked: false, demanded: false };
    return [{ type: "hailed", boat: boat.id, toll: null }];
  }
  if (boat.kind !== "patrol") return accost(game, boat);
  if (isHeld(game)) return [];
  if (boat.flag) meet(game, boat.flag);
  leaveBe(game, boat);
  return encounterFight(game, boat, () => startBattle(game, boat.id, "them"));
}

export function encounterFight(game: Game, boat: Boat, fight: () => GameEvent[]): GameEvent[] {
  for (const sea of SEA_CLAIMS) {
    if (!sea.beforeFight || !game.seas[sea.sea]) continue;
    const result = sea.beforeFight(game, boat.id, edgeOver(game, boat));
    if (!result) continue;
    const notice: GameEvent = { type: "claim-log", text: result.line };
    if (result.withdraw) {
      boat.mood = "fleeing";
      return [notice];
    }
    return [notice, ...fight()];
  }
  return fight();
}

/** Stop the player and ask for money. */
export function accost(game: Game, boat: Boat): GameEvent[] {
  if (boat.kind === "gatherer" && (!hunting(game) || !inUr(game.world, boat.ship))) return [];
  if (reasonable(game.world, game.ship) || reasonable(game.world, boat.ship)) return [];
  if (isHeld(game)) return [];
  if (boat.flag) meet(game, boat.flag);
  if (passage(game, boat)) return [{ type: "claim-log", text: mourning.hats }];
  const papers = inspector(game, boat);
  if (papers && game.gender === "neither") {
    leaveBe(game, boat);
    return [{ type: "claim-log", text: words.neither }];
  }
  if (papers && letOff(game)) {
    leaveBe(game, boat);
    return [{ type: "claim-log", text: notices.dismissed }];
  }
  const toll = papers ? RULES.fine : Math.max(HAGGLE.least, Math.floor(game.coin * HAGGLE.toll));
  game.meeting = { boat: boat.id, by: "them", toll, talked: false, demanded: false };
  return [{ type: "hailed", boat: boat.id, toll }];
}

/** Where to point the boat now, or null if there is nowhere to go. */
function target(game: Game, boat: Boat): Vec | null {
  const { ship } = boat;
  if (boat.mood === "chasing") return game.ship;
  if (boat.kind === "gatherer") {
    const prey = easyPrey(game, boat);
    if (prey) return prey;
  }
  if (boat.mood === "fleeing" && (cleared(game, boat) || awayFrom(game, boat) < TRAFFIC.shake))
    return wayOut(game, boat);
  if (!boat.bound || hasArrived(game, boat)) {
    if (boat.bound?.island != null) {
      Object.assign(ship, { anchored: true, speed: 0, turn: 0 });
      return null;
    }
    boat.bound = destination(game, boat, ship);
  }
  if (
    boat.captain !== undefined &&
    boat.bound?.island != null &&
    helmAccess(game, ship) === "ocean"
  ) {
    const way = guidedCourse(game.world, ship, boat.bound);
    if (way.length > TRAFFIC.sight) return way.at(TRAFFIC.sight);
  }
  return boat.bound;
}

function hasArrived(game: Game, { bound, ship }: Boat): boolean {
  if (!bound) return false;
  if (bound.island === null) return dist(bound, ship) < ARRIVED;
  return atCoast(islandById(game.world, bound.island), ship);
}

/** How far to either side of straight away it looks for a way out, in radians, nearest first. */
const ASIDE = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2];

/** Away from the player, but not into water too deep for it if it can help it, nor off the planet. */
function wayOut(game: Game, boat: Boat): Vec {
  const { ship } = boat;
  const away = Math.atan2(ship.y - game.ship.y, ship.x - game.ship.x);
  let [far, heading] = [-1, away];
  for (const aside of ASIDE) {
    const open = sailableAhead(game.world, ship, away + aside, AWAY, draftFor(boat));
    if (open > far) [far, heading] = [open, away + aside];
  }
  const off = polar(heading, AWAY);
  const to = { x: ship.x + off.x, y: ship.y + off.y };
  const pull = Math.min(1, (DISC.radius - TRAFFIC.safe) / Math.hypot(to.x, to.y));
  return { x: to.x * pull, y: to.y * pull };
}

/** Somewhere new to go: for a trader, one of the ports nearest to `near`, and for a patrol an island. */
function destination(game: Game, boat: Boat, near: Vec): Boat["bound"] {
  const { kind, bound } = boat;
  const places = kind === "trader" ? havens(game) : kind === "patrol" ? beats(game, boat) : [];
  const nearest = places
    .filter((i) => i.id !== bound?.island && canGo(game, boat, i))
    .sort((a, b) => dist(a, near) - dist(b, near))
    .slice(0, TRAFFIC.calls);
  if (nearest.length === 0) return prowlPoint(game, boat);
  return roadstead(game, pick(game.rng, nearest), boat.ship);
}

/** Where a patrol calls: the islands of whoever sent it. */
function beats(game: Game, { flag, captain }: Boat): Island[] {
  if (captain !== undefined) return roundOf(game, captainById(game, captain));
  return game.domains
    .filter((d) => d.by === flag)
    .map((d) => landOf(game, d.island))
    .filter(isSafe);
}

/** Where a captain goes: where the numbers say, or on patrol, round the player's islands in the region. */
function roundOf(game: Game, { leg, order, island }: Captain): Island[] {
  const round =
    leg === null && order?.kind === "patrol"
      ? [game.home, ...game.holdings.map((h) => h.island)]
          .map((id) => landOf(game, id))
          .filter((i) => i.region === order.region)
      : [];
  return round.length > 0 ? round : [landOf(game, island)];
}

/** Where traders call: ports, or failing that any island worth the name. */
function havens(game: Game): Island[] {
  const { world } = game;
  const ports = world.ports.map((p) => islandById(world, p.island)).filter(isSafe);
  if (ports.length > 0) return ports;
  return world.islands.filter((i) => i.region !== 0 && i.reach >= TRAFFIC.haven && isSafe(i));
}

/** Just off an island, on the side the ship is coming from. */
export function roadstead(game: Game, island: Island, ship: Ship): Boat["bound"] {
  const angle = Math.atan2(ship.y - island.y, ship.x - island.x) + range(game.rng, -0.5, 0.5);
  const off = polar(angle, coastRadius(island, angle) + HULLS[ship.kind].radius + 80);
  return { x: island.x + off.x, y: island.y + off.y, island: island.id };
}

/** Somewhere in open water in the player's region that a boat can get to. */
function prowlPoint(game: Game, boat: Boat): Boat["bound"] {
  const { rng, world, region } = game;
  const centre = world.regions[region];
  if (!centre) throw new Error(`no region ${region}`);
  for (let i = 0; i < TRIES; i++) {
    const off = polar(next(rng) * TAU, Math.sqrt(next(rng)) * TRAFFIC.prowl);
    const at = { x: centre.x + off.x, y: centre.y + off.y };
    if (isOpen(game, at) && regionAt(world, at).id === region && canGo(game, boat, at))
      return { ...at, island: null };
  }
  return null;
}
