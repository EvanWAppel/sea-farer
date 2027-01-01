import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { BEAST_KINDS, type BeastKind, FOLLOWER, HUSH, RIM_SEA, VISITOR } from "../content/rim";
import { rules as join } from "../content/seas/over-my-dead-body-words";
import type { SiteKind } from "../content/sites";
import { DAY_SECONDS, DAYLIGHT, DISC, SITES, TICKS_PER_SECOND } from "../content/tuning";
import { roomFor } from "./cargo";
import { isSailable } from "./depths";
import { clearWaterNear } from "./field";
import { dist, polar, TAU, type Vec, wrap } from "./geometry";
import { inPort } from "./port";
import { bandOrHub } from "./regions";
import { int, next, pick, range } from "./rng";
import { carved } from "./seas/join";
import { weighted } from "./sites";
import { type Beast, type Game, type GameEvent, secondsOf, ticksIn } from "./state";
import { accessOf } from "./waterway";
import { regionAt } from "./world";

const DT = 1 / TICKS_PER_SECOND;
/** Tries at finding a place for one to turn up. */
const TRIES = 12;

const outOf = (at: Vec) => Math.hypot(at.x, at.y);

const beastOf = (game: Pick<Game, "beasts">, kind: BeastKind): Beast | undefined =>
  game.beasts.find((b) => b.kind === kind);

/** Whether it has been fed enough to have become fond of the ship. */
export const isFond = ({ kind, had }: Beast): boolean =>
  kind === "follower" && had >= FOLLOWER.fill;

/** Share of the wind left at a place, with what the hush has done about it. */
export function calmAt(game: Pick<Game, "beasts">, at: Vec): number {
  const hush = beastOf(game, "hush");
  if (!hush) return 1;
  const out = dist(hush, at) / HUSH.reach;
  if (out >= 1) return 1;
  return HUSH.wind + (1 - HUSH.wind) * Math.max(0, (out - 1 + HUSH.rim) / HUSH.rim);
}

// ---- Moving about, a tick at a time

/** Where each of them goes. None of it is chance. */
export function swim(game: Game): void {
  for (const beast of game.beasts) {
    if (beast.kind === "hush") wander(game, beast);
    if (beast.kind === "follower") follow(game, beast);
  }
}

const awayFrom = (game: Game, beast: Beast) =>
  Math.atan2(beast.y - game.ship.y, beast.x - game.ship.x);

function go(beast: Beast, heading: number, by: number): void {
  beast.heading = wrap(heading);
  beast.x += Math.cos(heading) * by;
  beast.y += Math.sin(heading) * by;
}

function wander(game: Game, hush: Beast): void {
  const [near, far] = HUSH.between;
  const out = outOf(hush);
  const inward = Math.atan2(-hush.y, -hush.x);
  const bend = Math.sin(secondsOf(game) / 40 + hush.id) * 0.05 * DT;
  let heading = hush.heading + bend;
  if (game.tick >= hush.until) heading = awayFrom(game, hush);
  if (out > DISC.radius - far) heading = inward;
  if (out < near) heading = inward + Math.PI;
  go(hush, heading, HUSH.pace * DT);
}

/** It keeps its distance, unless it has had enough of the ship. */
function follow(game: Game, follower: Beast): void {
  const away = dist(follower, game.ship);
  const step = FOLLOWER.speed * DT;
  const outward = awayFrom(game, follower);
  const gap = away - FOLLOWER.keeps;
  if (game.tick >= follower.until) go(follower, outward, step);
  else if (gap > 0) go(follower, outward + Math.PI, Math.min(step, gap));
  // Come at, it backs off, still facing whoever it is.
  else if (gap < -60) {
    go(follower, outward, step / 2);
    follower.heading = wrap(outward + Math.PI);
  }
}

// ---- Coming, going and helping themselves

/** Whatever lives out there comes, goes and does what it does, over a stretch of time. */
export function passBeasts(game: Game, days: number): GameEvent[] {
  const events = game.beasts.flatMap((beast) => [
    ...sight(game, beast),
    ...ACTS[beast.kind](game, beast),
  ]);
  const isLost = (b: Beast) => b.site === null && isGone(game, b);
  for (const beast of game.beasts.filter(isLost))
    if (beast.known) events.push({ type: "beast-gone", beast: beast.kind });
  game.beasts = game.beasts.filter((b) => !isLost(b));
  turnUp(game, days);
  return events;
}

/** They leave where nobody is looking. */
function isGone(game: Game, beast: Beast): boolean {
  const away = dist(beast, game.ship);
  if (away > RIM_SEA.forgotten) return true;
  const unseen = beast.kind === "follower" ? FOLLOWER.loses : RIM_SEA.appears[0];
  return game.tick >= beast.until && away > unseen;
}

function sight(game: Game, beast: Beast): GameEvent[] {
  if (beast.known || dist(beast, game.ship) > RIM_SEA.seen[beast.kind]) return [];
  beast.known = true;
  return [{ type: "beast-seen", beast: beast.kind }];
}

const ACTS: Record<BeastKind, (game: Game, beast: Beast) => GameEvent[]> = {
  hush: () => [],

  follower(game, beast) {
    const { rng, ship, tick } = game;
    if (tick >= beast.until) return [];
    const away = dist(beast, ship);
    const region = game.world.regions[game.region];
    const isEasy = region && bandOrHub(region) === "easy";
    const isShaken = beast.known && away > FOLLOWER.loses;
    const isBored = !isFond(beast) && ship.hold.provisions < FOLLOWER.stays;
    if (isEasy || isShaken || isBored) {
      beast.until = tick;
      return [];
    }
    // In a port they eat ashore, and nothing is within its reach.
    if (tick < beast.next || away > FOLLOWER.near || inPort(game)) return [];
    if (isFond(beast)) {
      beast.next = tick + ticksIn(FOLLOWER.every);
      const good: Good = pick(rng, FOLLOWER.brings);
      if (roomFor(game, good) < 1) return [];
      ship.hold[good] += 1;
      return [{ type: "beast-brought", beast: "follower", good }];
    }
    beast.next = tick + ticksIn(carved(game) ? join.week : range(rng, ...FOLLOWER.eats));
    const amount = int(rng, ...FOLLOWER.helping);
    ship.hold.provisions -= amount;
    return [{ type: "beast-ate", beast: "follower", good: "provisions", amount }];
  },

  visitor(game, beast) {
    if (game.tick >= beast.until) return leave(game, beast);
    if (game.tick < beast.next) return [];
    beast.next = beast.until;
    return beast.known ? [{ type: "beast-leaving", beast: "visitor" }] : [];
  },
};

/** Provisions gone over the side. One who follows for them will have noticed. */
export function throwFood(game: Game, amount: number): GameEvent[] {
  const beast = beastOf(game, "follower");
  if (!beast || amount === 0 || game.tick >= beast.until) return [];
  if (dist(beast, game.ship) > FOLLOWER.loses) return [];
  const was = isFond(beast);
  beast.had += amount;
  if (was || !isFond(beast)) return [];
  beast.until = game.tick + ticksIn(FOLLOWER.fond);
  beast.next = game.tick + ticksIn(FOLLOWER.every / 2);
  return [{ type: "beast-fed", beast: "follower" }];
}

/** Dusk. The island goes, and takes along whoever is anchored to it. */
function leave(game: Game, beast: Beast): GameEvent[] {
  const { rng, ship, world } = game;
  world.sites.pop();
  game.beasts = game.beasts.filter((b) => b !== beast);
  if (game.work?.site === beast.site) game.work = null;
  if (!ship.anchored || dist(beast, ship) > SITES.reach)
    return beast.known ? [{ type: "beast-gone", beast: "visitor" }] : [];
  const way = next(rng) * TAU;
  const far = range(rng, ...VISITOR.carries);
  // Not to anywhere too deep for the ship, if there is anywhere else as far off.
  const spots = Array.from({ length: 8 }, (_, i) =>
    clearWaterNear(world, ship, HULLS[ship.kind].radius, far, way + (i / 8) * TAU),
  );
  const { x, y } = spots.find((at) => isSailable(world, at, accessOf(ship))) ?? (spots[0] as Vec);
  Object.assign(ship, { x, y, anchored: false, speed: 0, sail: 0 });
  return [{ type: "carried-off", beast: "visitor" }];
}

/** Now and then another one turns up, beyond where anybody can see. Never near home. */
function turnUp(game: Game, days: number): void {
  const { rng, tick, world } = game;
  const region = world.regions[game.region];
  const waters = region && bandOrHub(region);
  if (waters !== "middling" && waters !== "hard") return;
  if (game.beasts.length >= RIM_SEA.beasts || next(rng) >= RIM_SEA.comings * days) return;
  const kinds = BEAST_KINDS.filter((kind) => !beastOf(game, kind) && COMES[kind](game));
  if (kinds.length === 0) return;
  const kind = pick(rng, kinds);
  const at = beyondSight(game, kind);
  if (!at) return;
  const heading = next(rng) * TAU;
  const fresh = { known: false, had: 0, site: null, next: tick, heading };
  const beast: Beast = { id: game.nextBeast++, kind, ...at, until: untilOf(game, kind), ...fresh };
  if (kind === "visitor") land(game, beast);
  game.beasts.push(beast);
}

/** Share of the day that has gone. */
const hourOf = (game: Game) => (secondsOf(game) / DAY_SECONDS) % 1;

const COMES: Record<BeastKind, (game: Game) => boolean> = {
  follower: ({ ship }) => ship.hold.provisions >= FOLLOWER.likes,
  hush: () => true,
  visitor: (game) => hourOf(game) < VISITOR.comes,
};

function untilOf(game: Game, kind: BeastKind): number {
  if (kind === "visitor") return game.tick + ticksIn(DAYLIGHT - hourOf(game));
  const [least, most] = kind === "hush" ? HUSH.days : FOLLOWER.days;
  return game.tick + ticksIn(range(game.rng, least, most));
}

function beyondSight(game: Game, kind: BeastKind): Vec | null {
  const { rng, ship, world } = game;
  const [near, far] = kind === "hush" ? HUSH.between : RIM_SEA.between;
  for (let tries = 0; tries < TRIES; tries++) {
    const off = polar(next(rng) * TAU, range(rng, ...RIM_SEA.appears));
    const at = { x: ship.x + off.x, y: ship.y + off.y };
    const out = outOf(at);
    if (out < near || out > DISC.radius - far || bandOrHub(regionAt(world, at)) === "easy")
      continue;
    if (kind !== "visitor" || isOpen(game, at)) return at;
  }
  return null;
}

/** Room for an island that nobody has allowed for. */
function isOpen({ world }: Game, at: Vec): boolean {
  const { apart } = RIM_SEA;
  return (
    world.islands.every((i) => dist(i, at) - i.reach >= apart.coast + VISITOR.size) &&
    world.sites.every((s) => dist(s, at) >= apart.site) &&
    world.relics.every((r) => dist(r, at) >= apart.site) &&
    world.hazards.every((h) => dist(h, at) - h.reach >= apart.coast)
  );
}

/** Give it something to be worked for, for as long as it is an island. */
function land(game: Game, beast: Beast): void {
  const { rng, world } = game;
  const kind = weighted<SiteKind>(rng, VISITOR.has);
  const full = int(rng, ...SITES.rich.stock.hard);
  const { x, y } = beast;
  beast.site = world.sites.length;
  beast.next = beast.until - ticksIn(VISITOR.warns);
  world.sites.push({
    id: beast.site,
    kind,
    region: regionAt(world, beast).id,
    island: null,
    x,
    y,
    stock: full,
    max: full,
    unease: 0,
    shutUntil: null,
    known: false,
    home: false,
  });
}
