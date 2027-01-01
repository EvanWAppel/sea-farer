import {
  type Errand,
  LEFT,
  POWERS,
  type PowerId,
  PURSE,
  REALM,
  RIVALRY,
  VIEW,
} from "../content/powers";
import { DAY_SECONDS, RADIUS, SHELF } from "../content/tuning";
import { dist, polar, type Vec } from "./geometry";
import { domainOn, holdingOn, portOn } from "./holdings";
import { inside } from "./inner";
import { powerOf } from "./powers";
import { holdOdds, militiaOf } from "./raids";
import { landOf, outerBand, regionOf } from "./regions";
import { next } from "./rng";
import { nobleShore } from "./seas/much-obliged-water";
import { type Domain, type Fleet, type Game, type GameEvent, type Power, ticksIn } from "./state";
import { type Access, highest, turnBetween } from "./waterway";
import { regionAt, type World } from "./world";

/** What the powers have at sea: only numbers in a list, until the player is near enough to look. */

/** The way from one place to another: straight, or tangent to the hub or ocean. */
interface Course {
  length: number;
  /** Where a fleet is after going this far. */
  at: (gone: number) => Vec;
}

function courseFrom(
  game: Pick<Game, "world">,
  from: number,
  to: number,
  draft: Access,
  legacy = false,
): Course {
  const a = landOf(game, from);
  const b = landOf(game, to);
  // Powers sail on the ocean draft alone. An ocean captain has to approach
  // an inner harbour from its own side, even when the shorter chord cuts across another.
  if (typeof draft !== "string" && draft.draft === "ocean") return guidedCourse(game.world, a, b);
  const [ra, rb] = [Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)];
  // Even a sailing skiff can be coming home from anywhere on the rim.
  // Use the pilot's offing, so the chart's chords also clear the boundary.
  const { outer, short } = SHELF.ocean;
  const radius =
    draft !== "ocean" && draft !== "shallow" && Math.min(ra, rb) >= outer
      ? Math.min(ra, rb, outer + short)
      : REALM.hub;
  // Both ways out of the farthest rim sea lead home, even for a weak ship.
  const sea = game.world.regions[a.region];
  const eitherWay = !legacy && sea?.ring === "rim" && sea.difficulty === highest;
  const turn = turnBetween(
    a,
    b,
    eitherWay || a.region === b.region || Math.min(ra, rb) < outer ? "ocean" : draft,
  );
  return roundCircle(a, b, radius, turn);
}

/** Keep the track independent of later breaches. Approach the open side radially. */
export function guidedCourse(world: World, a: Vec, b: Vec): Course {
  if (inside(regionAt(world, a))) return roundCircle(a, b, REALM.hub);
  const radius = Math.min(RADIUS.deep, Math.hypot(a.x, a.y));
  if (!inside(regionAt(world, b))) return roundCircle(a, b, Math.min(radius, Math.hypot(b.x, b.y)));
  const off = polar(Math.atan2(b.y, b.x), radius);
  const first = roundCircle(a, off, radius);
  const last = roundCircle(off, b, REALM.hub);
  return {
    length: first.length + last.length,
    at: (gone) => (gone < first.length ? first.at(gone) : last.at(gone - first.length)),
  };
}

function roundCircle(a: Vec, b: Vec, radius: number, turn = turnBetween(a, b, "ocean")): Course {
  const [ra, rb] = [Math.hypot(a.x, a.y), Math.hypot(b.x, b.y)];
  const start = Math.atan2(a.y, a.x);
  const straight = dist(a, b);
  const along = (from: Vec, to: Vec, share: number): Vec => ({
    x: from.x + (to.x - from.x) * share,
    y: from.y + (to.y - from.y) * share,
  });
  // Seen from the hub, how far round each tangent point is from its end of the way.
  const [out, back] = [Math.acos(Math.min(1, radius / ra)), Math.acos(Math.min(1, radius / rb))];
  const round = Math.abs(turn) - out - back;
  if (round <= 0) return { length: straight, at: (gone) => along(a, b, gone / (straight || 1)) };
  const side = Math.sign(turn);
  const tangent = (r: number) => Math.sqrt(Math.max(0, r * r - radius * radius));
  const [first, arc, last] = [tangent(ra), round * radius, tangent(rb)];
  const at = (gone: number): Vec => {
    if (gone < first) return along(a, polar(start + side * out, radius), gone / first);
    if (gone < first + arc) return polar(start + side * (out + (gone - first) / radius), radius);
    return last === 0
      ? b
      : along(polar(start + turn - side * back, radius), b, (gone - first - arc) / last);
  };
  return { length: first + arc + last, at };
}

/** How far by sea. A power can sail any water and only skirts the hub. */
export const wayTo = (
  game: Pick<Game, "world">,
  from: number,
  to: number,
  draft: Access = "ocean",
): number => courseFrom(game, from, to, draft).length;

/** Only for checking arrival dates saved before both routes home were open. */
export const oldWayTo = (game: Pick<Game, "world">, from: number, to: number, draft: Access) =>
  courseFrom(game, from, to, draft, true).length;

type Voyage = Pick<Fleet, "from" | "to" | "left" | "lands">;

/** Work out the way once, even when the chart needs a dozen points along it. */
export function trackOf(
  game: Pick<Game, "world">,
  { from, to, left, lands }: Voyage,
  draft: Access = "ocean",
): (tick: number) => Vec {
  const { length, at } = courseFrom(game, from, to, draft);
  return (tick) => {
    const share = lands > left ? (tick - left) / (lands - left) : 1;
    return at(length * Math.min(1, Math.max(0, share)));
  };
}

/** Where a fleet is now. */
export function placeOf(game: Pick<Game, "world" | "tick">, fleet: Voyage, draft?: Access): Vec {
  return trackOf(game, fleet, draft)(game.tick);
}

/** The coin this much strength costs a power, whether it sails or stays. */
export const priceOf = (id: PowerId, strength: number): number =>
  Math.round(strength * PURSE.strength * POWERS[id].hires);

/** What it costs a day to run this many islands. */
export const upkeepOf = (islands: number): number => PURSE.upkeep * islands ** PURSE.steep;

/** How strong an island like this usually is under this power, seats aside. */
export const usualOn = (game: Pick<Game, "world">, id: PowerId, island: number): number =>
  REALM.strength[outerBand(game, regionOf(game, island))] * POWERS[id].walls;

/** The strongest it can be made. */
export const mostOn = (game: Pick<Game, "world">, { id, seat }: Power, island: number): number =>
  usualOn(game, id, island) * REALM.most * (island === seat ? REALM.seat : 1);

interface Orders {
  why: Errand;
  strength: number;
  from: number;
  to: number;
  /** Coin on top of what the strength costs. */
  extra?: number;
  /** The fewest days until it lands. */
  days?: number;
}

/** Pay for a fleet and send it. Whoever asks has seen to it that the power can afford it. */
export function sendFleet(game: Game, power: Power, orders: Orders): Fleet {
  const { why, strength, from, to, extra = 0, days = 0 } = orders;
  const cost = priceOf(power.id, strength) + extra;
  if (cost > power.coin) throw new Error(`${power.id} can't pay for a fleet`);
  power.coin -= cost;
  const pace = REALM.speed * POWERS[power.id].pace * DAY_SECONDS;
  const sails = Math.max(days, wayTo(game, from, to) / pace);
  const lands = game.tick + ticksIn(Math.min(REALM.voyage, sails));
  const fleet = {
    id: game.nextFleet++,
    by: power.id,
    why,
    strength,
    from,
    to,
    left: game.tick,
    lands,
  };
  game.fleets.push(fleet);
  return fleet;
}

/** Take fleets off the list. A boat that was one of them is a boat like any other from now on. */
export function disband(game: Game, which: (fleet: Fleet) => boolean): void {
  const gone = new Set(game.fleets.filter(which).map((f) => f.id));
  if (gone.size === 0) return;
  game.fleets = game.fleets.filter((f) => !gone.has(f.id));
  for (const boat of game.boats)
    if (boat.fleet !== undefined && gone.has(boat.fleet)) delete boat.fleet;
}

/** Take fleets off the sea. An attack on the player that isn't coming any more is no longer a raid. */
export function callHome(game: Game, which: (fleet: Fleet) => boolean): void {
  for (const { to, why } of game.fleets.filter(which)) {
    const holding = why === "attack" ? holdingOn(game, to) : null;
    if (holding) holding.raid = null;
  }
  disband(game, which);
}

const patrols = (game: Game, { by, island }: Domain): Fleet[] =>
  game.fleets.filter((f) => f.why === "patrol" && f.by === by && f.to === island);

/** What a power has to defend an island of its with: what is there, and what is sailing round it. */
export const guardedBy = (game: Game, domain: Domain): number =>
  patrols(game, domain).reduce((sum, f) => sum + f.strength, domain.strength);

/** Whether this is the only free port left in easy waters, which everybody leaves alone. */
export function isLastFree(game: Game, island: number): boolean {
  const free = (id: number) =>
    outerBand(game, regionOf(game, id)) === "easy" && !domainOn(game, id) && !holdingOn(game, id);
  return (
    portOn(game, island) !== null &&
    free(island) &&
    !game.world.ports.some((p) => p.island !== island && free(p.island))
  );
}

/** Every fleet that is due does what it came for. Attacks on the player are settled with the raids. */
export function landFleets(game: Game): GameEvent[] {
  const due = game.fleets.filter((f) => game.tick >= f.lands);
  if (due.length === 0) return [];
  return due.flatMap((fleet) => {
    // One that landed just before can have sunk it.
    if (!game.fleets.includes(fleet)) return [];
    if (fleet.why !== "trade" && game.world.regions[regionOf(game, fleet.to)]?.difficulty === 0) {
      callHome(game, (f) => f === fleet);
      return [];
    }
    if (fleet.why === "attack" && holdingOn(game, fleet.to)) return [];
    disband(game, (f) => f === fleet);
    if (fleet.why === "trade") unloadCargo(game, fleet);
    if (fleet.why === "settle") return isFree(game, fleet.to) ? occupy(game, fleet) : [];
    return fleet.why === "attack" ? storm(game, fleet) : [];
  });
}

/** Nobody's, and no harbour, whose people would have something to say about it. */
export const isFree = (game: Game, island: number): boolean =>
  !domainOn(game, island) &&
  !holdingOn(game, island) &&
  !portOn(game, island) &&
  !nobleShore(game, island);

/** A cargo is worth nothing in a port that is an enemy's by now, whoever that is. */
function unloadCargo(game: Game, { by, from, to }: Fleet): void {
  const power = powerOf(game, by);
  const whose = domainOn(game, to)?.by;
  if (whose && power.wars.includes(whose)) return;
  if (power.terms.kind === "war" && (to === game.home || holdingOn(game, to))) return;
  power.coin += cargoWorth(game, by, from, to);
}

/** What a cargo fetches at the end of this voyage. */
export const cargoWorth = (game: Game, by: PowerId, from: number, to: number): number =>
  Math.round((PURSE.cargo + (PURSE.distance * wayTo(game, from, to)) / 1000) * POWERS[by].earns);

/** An attack meets whatever is there now, which may be nobody, or somebody it has no quarrel with. */
function storm(game: Game, fleet: Fleet): GameEvent[] {
  if (nobleShore(game, fleet.to)) return [];
  const { by, to, strength } = fleet;
  const theirs = domainOn(game, to);
  const power = powerOf(game, by);
  if (theirs && !power.wars.includes(theirs.by)) return [];
  if (isLastFree(game, to)) return [];
  const militia = portOn(game, to) ? militiaOf(game, to) : 0;
  const defence = theirs ? guardedBy(game, theirs) : militia;
  if (defence > 0 && next(game.rng) < holdOdds(defence, strength)) {
    if (!theirs) return [];
    theirs.strength *= shareLeft(defence, strength);
    // It has cost them a fleet, and wars end when everybody has had enough of that.
    power.toward[theirs.by] = Math.min(0, power.toward[theirs.by] + RIVALRY.cost);
    return [];
  }
  const left = strength * shareLeft(strength, defence);
  return occupy(game, { ...fleet, strength: left });
}

/** What is left of the winner, as a share. A close fight costs most of it, and so does a lucky one. */
const shareLeft = (winner: number, loser: number): number =>
  Math.max(LEFT, Math.sqrt(Math.max(0, 1 - (loser / winner) ** 2)));

/** The island is theirs, whoever had it, and everybody hears about it. */
function occupy(game: Game, { by, to, strength }: Fleet): GameEvent[] {
  const had = domainOn(game, to);
  // Whoever was sailing round it for its last owner has nothing left to sail round.
  if (had) callHome(game, (f) => f.why === "patrol" && f.by === had.by && f.to === to);
  game.domains = game.domains.filter((d) => d !== had);
  const most = usualOn(game, by, to) * REALM.most;
  game.domains.push({ island: to, by, strength: Math.min(most, strength), since: game.tick });
  for (const power of game.powers) {
    if (power.id === by) continue;
    const minds = power.id === had?.by ? RIVALRY.robbed : RIVALRY.seen;
    power.toward[by] = Math.max(-VIEW.most, power.toward[by] - minds);
  }
  return [{ type: "taken", by, island: to, from: had?.by ?? null }];
}
