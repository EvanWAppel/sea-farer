import { BOATS } from "../content/boats";
import { COMPANY } from "../content/company";
import { HULLS } from "../content/hulls";
import { DISC } from "../content/tuning";
import { battleOf, fighterAt, isHooked } from "./battle";
import { isShy } from "./boats";
import { captainById, feel } from "./captains";
import { letGo } from "./convoy";
import { sailingAccess } from "./deeps";
import { canReach, draftOf } from "./depths";
import { clearWaterNear } from "./field";
import { dist, polar, type Vec } from "./geometry";
import { handlingAt, handlingFor, handlingOf } from "./handling";
import { type Sailor, sailorOf, steerFor } from "./pilot";
import { next } from "./rng";
import { canAnchor, type Handling, type Ship } from "./sailing";
import { type Boat, boatById, type Game, type GameEvent, isNight, type Side } from "./state";
import { isArmed, strengthNow, strengthOf } from "./strength";
import type { World } from "./world";

/** Ships that keep each other company: captains with the player, and pirates in packs (T-702, T-703). */

// ---- Sailing together

/** Whoever a boat goes where they go: the player for an escort, and another pirate for one of a pack. */
function leadOf(game: Game, { captain, lead }: Boat): Ship | null {
  if (captain !== undefined)
    return !captainById(game, captain).course && captainById(game, captain).order?.kind === "escort"
      ? game.ship
      : null;
  if (lead === undefined) return null;
  return game.boats.find((b) => b.id === lead)?.ship ?? null;
}

/** Whether a boat goes where somebody else does. */
export const isFollowing = (game: Game, boat: Boat): boolean => leadOf(game, boat) !== null;

/** Where a boat belongs: astern of its lead, off one side or the other, farther back for each pair. */
function stationOf(game: Game, boat: Boat, lead: Ship): Vec {
  const others = game.boats.filter((b) => leadOf(game, b) === lead);
  const rank = others.indexOf(boat);
  const side = rank % 2 === 0 ? 1 : -1;
  const far = COMPANY.station + COMPANY.rows * Math.floor(rank / 2);
  const off = polar(lead.heading + Math.PI + side * 0.8, far);
  return { x: lead.x + off.x, y: lead.y + off.y };
}

/** How far a boat is behind its station, along the way its lead is going, and how far off it in all. */
function gapOf(game: Game, boat: Boat, lead: Ship): { behind: number; off: number } {
  const at = stationOf(game, boat, lead);
  const [x, y] = [at.x - boat.ship.x, at.y - boat.ship.y];
  const behind = x * Math.cos(lead.heading) + y * Math.sin(lead.heading);
  return { behind, off: Math.hypot(x, y) };
}

const isBehind = ({ behind, off }: { behind: number; off: number }) =>
  behind > COMPANY.slack || off > 3 * COMPANY.slack;

/** How a boat handles. In company it can do whatever its lead can, and a bit more when left behind. */
export function handlingIn(game: Game, boat: Boat, night: boolean): Handling {
  const { ship } = boat;
  const own = handlingAt(game, ship, night);
  const lead = leadOf(game, boat);
  // Nobody can do anything for one that a storm has stopped.
  if (!lead || own.speed + own.thrust === 0) return own;
  const how = lead === game.ship ? handlingOf(game) : handlingFor(lead, night);
  const top = HULLS[lead.kind].speed / HULLS[ship.kind].speed;
  const hurry = isBehind(gapOf(game, boat, lead)) ? COMPANY.hurry : 1;
  return {
    ...own,
    speed: Math.max(own.speed, how.speed * top * hurry),
    current: how.current,
    noSail: Math.min(own.noSail, how.noSail),
    thrust: Math.max(own.thrust, how.thrust * top * hurry),
  };
}

/** Set the helm of a boat in company, and its anchor. `world` is the planet, or as much as is near. */
export function keepStation(game: Game, boat: Boat, world: World): void {
  const lead = leadOf(game, boat) as Ship;
  const { ship } = boat;
  if (lead.anchored && dist(ship, lead) <= COMPANY.beside && canAnchor(world, ship)) {
    Object.assign(ship, { anchored: true, sail: 0, speed: 0, rudder: 0 });
    return;
  }
  ship.anchored = false;
  const gap = gapOf(game, boat, lead);
  const at = stationOf(game, boat, lead);
  const run = polar(lead.heading, lead.speed * COMPANY.ahead);
  const how = handlingIn(game, boat, isNight(game));
  const sailor: Sailor = { ...sailorOf(game, ship), world, how };
  sailor.draft = boat.captain === undefined ? draftOf(ship) : sailingAccess(world, ship);
  const station = withinReach({ x: at.x + run.x, y: at.y + run.y });
  // A lead can clear a shelf before its escort has room to follow.
  const to =
    boat.captain !== undefined && !canReach(world, ship, station, sailor.draft) ? lead : station;
  if (boat.captain !== undefined && to === lead && !canReach(world, ship, to, sailor.draft)) {
    Object.assign(ship, { sail: 0, rudder: 0, anchored: canAnchor(world, ship) });
    return;
  }
  const { sail, rudder } = steerFor(sailor, to);
  const easy = isBehind(gap) ? sail : gap.behind < -COMPANY.slack ? 0 : lead.sail;
  Object.assign(ship, { rudder, sail: easy });
}

/** The nearest place to this that there is any coming back from. */
function withinReach(at: Vec): Vec {
  const share = Math.min(1, (DISC.radius - DISC.landLimit) / Math.hypot(at.x, at.y));
  return { x: at.x * share, y: at.y * share };
}

// ---- Fighting together

const byDistance = (from: Vec) => (a: Boat, b: Boat) =>
  dist(a.ship, from) - dist(b.ship, from) || a.id - b.id;

/** Somebody to fight: a boat, or one that hasn't come out yet. */
export type Foe = Pick<Boat, "id" | "kind" | "flag" | "lead"> & { ship: Vec };

/** Whoever joins in on each side. */
export type Sides = Record<Side, Boat[]>;

/** Who would be on each side if there were a fight with this one now. The fight itself asks here, too. */
export function sidesFor(game: Game, foe: Foe): Sides {
  const you = withPlayer(game, foe);
  return { you, them: withThem(game, foe, you.length) };
}

/** The captains who would fight beside the player, nearest first, against somebody in particular or not. */
export function withPlayer(game: Game, foe?: Foe): Boat[] {
  if (game.captains.length === 0) return [];
  const { ship } = game;
  const isNear = (b: Boat) =>
    dist(b.ship, ship) <= COMPANY.joins || (foe && dist(b.ship, foe.ship) <= COMPANY.joins);
  return game.boats
    .filter((b) => isArmed(b.ship) && isGuarding(game, b) && isNear(b))
    .sort(byDistance(ship))
    .slice(0, COMPANY.side - 1);
}

/** Whether this is a captain whose orders are to look after the player, or the sea around here. */
export function isGuarding(game: Game, { captain }: Boat): boolean {
  if (captain === undefined) return false;
  if (captainById(game, captain).course) return false;
  const kind = captainById(game, captain).order?.kind;
  return kind === "escort" || kind === "patrol";
}

/**
 * Whoever would fight beside a boat: its own pack first, other pirates, or ships of the same power.
 * Never more of them than there are captains with the player, who alone only ever fights one.
 */
export function withThem(game: Game, boat: Foe, most: number): Boat[] {
  if (most === 0) return [];
  const { flag, kind, ship } = boat;
  const isPirate = !flag && (BOATS[kind].tolls || kind === "raider");
  const pack = (b: Boat) => Number(b.lead !== boat.id && b.id !== boat.lead);
  const joins = (b: Boat) =>
    b.id !== boat.id &&
    b.captain === undefined &&
    b.mood !== "fleeing" &&
    !isShy(game, b) &&
    isArmed(b.ship) &&
    (kind === "warden"
      ? b.kind === kind
      : flag
        ? b.flag === flag && b.kind === "patrol"
        : isPirate && b.kind === "pirate") &&
    Math.min(dist(b.ship, ship), dist(b.ship, game.ship)) <= COMPANY.joins;
  return game.boats
    .filter(joins)
    .sort((a, b) => pack(a) - pack(b) || byDistance(ship)(a, b))
    .slice(0, most);
}

/** How many times as strong as the player a boat is, each with whoever would fight beside them. */
export function edgeOver(game: Game, boat: Boat): number {
  const { you, them } = sidesFor(game, boat);
  const sum = (boats: Boat[]) => boats.reduce((all, b) => all + strengthOf(b.ship), 0);
  const theirs = strengthOf(boat.ship) + sum(them);
  return theirs / (strengthNow(game) + sum(you));
}

/** The captain in this fight, still in it, with the most hands to spare, if anybody has this many. */
export function crewFor(game: Game, hands: number): Ship | null {
  const ships = (game.battle?.fighters ?? [])
    .filter((f) => f.side === "you" && f.boat !== null && f.out === null)
    .map((f) => boatById(game, f.boat as number).ship);
  const spare = (s: Ship) => s.hands - HULLS[s.kind].minHands;
  const best = ships.sort((a, b) => spare(b) - spare(a))[0];
  return best && spare(best) >= hands ? best : null;
}

/**
 * The fight is over, and this is what became of the captains in it. If the player still has the sea,
 * so do they: one that struck is theirs again. If not, it is taken, and the others get away if they can.
 */
export function standDown(game: Game, held: boolean): GameEvent[] {
  const { fighters } = battleOf(game);
  const foe = fighters.find((f) => f.side === "them");
  const by = (foe && boatById(game, foe.boat as number).flag) ?? null;
  const events: GameEvent[] = [];
  for (const [who, { side, boat: id, out }] of fighters.entries()) {
    if (side !== "you" || id === null) continue;
    const boat = boatById(game, id);
    const captain = captainById(game, boat.captain as number);
    const { name, called } = captain;
    if (out === "struck" && !held) {
      letGo(game, captain);
      events.push({ type: "captain-gone", name, called, by, ship: true });
    } else if (out === "sunk" || (out === null && !held && !getsAway(game, who))) {
      letGo(game, captain);
      events.push({ type: "captain-sunk", name, called });
    } else {
      const { hull, rig, hands } = boat.ship;
      // Whoever is left, however few, somebody is found to steer.
      Object.assign(captain.ship, { hull, rig, hands: Math.max(1, hands) });
      Object.assign(boat.ship, { hands: captain.ship.hands, aground: null });
      if (!held || out !== "fled") events.push(...feel(captain, held ? "won" : "lost"));
    }
  }
  return events;
}

function getsAway(game: Game, who: number): boolean {
  const { side, at } = fighterAt(battleOf(game), who);
  return next(game.rng) < (isHooked(game, side, at) ? COMPANY.hooked : COMPANY.away);
}

/** Bring the captains who are still about back to where the player is, once there is real sea again. */
export function regroup(game: Game, boats: readonly Boat[]): void {
  const { ship, world } = game;
  boats.forEach((boat, i) => {
    const way = ship.heading + Math.PI + (i % 2 === 0 ? 0.8 : -0.8);
    const { radius } = HULLS[boat.ship.kind];
    Object.assign(boat.ship, clearWaterNear(world, ship, radius, COMPANY.station, way));
  });
}
