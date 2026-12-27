import { BOATS } from "../content/boats";
import { HABITS, type Habit, LOYALTY } from "../content/captains";
import { COMPANY } from "../content/company";
import { HULLS } from "../content/hulls";
import { DISC } from "../content/tuning";
import { battleOf, fighterAt, isHooked } from "./battle";
import { isShy } from "./boats";
import { captainById, moodOf } from "./captains";
import { letGo } from "./convoy";
import { clearWaterNear } from "./field";
import { dist, polar, type Vec } from "./geometry";
import { handlingFor, handlingOf } from "./handling";
import { type Sailor, sailorOf, steerFor } from "./pilot";
import { next } from "./rng";
import { canAnchor, type Handling, type Ship } from "./sailing";
import { type Boat, boatById, type Captain, type Game, type GameEvent, isNight } from "./state";
import { isArmed, strengthNow, strengthOf } from "./strength";
import type { World } from "./world";

/** Ships that keep each other company: captains with the player, and pirates in packs (T-702, T-703). */

// ---- Sailing together

/** Whoever a boat goes where they go: the player for an escort, and another pirate for one of a pack. */
function leadOf(game: Game, { captain, lead }: Boat): Ship | null {
  if (captain !== undefined)
    return captainById(game, captain).order?.kind === "escort" ? game.ship : null;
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
  const own = handlingFor(ship, night);
  const lead = leadOf(game, boat);
  if (!lead) return own;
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
  if (lead.anchored && dist(ship, lead) <= COMPANY.beside && canAnchor(ship)) {
    Object.assign(ship, { anchored: true, sail: 0, speed: 0, rudder: 0 });
    return;
  }
  ship.anchored = false;
  const gap = gapOf(game, boat, lead);
  const at = stationOf(game, boat, lead);
  const run = polar(lead.heading, lead.speed * COMPANY.ahead);
  const how = handlingIn(game, boat, isNight(game));
  const sailor: Sailor = { ...sailorOf(game, ship), world, how };
  const { sail, rudder } = steerFor(sailor, withinReach({ x: at.x + run.x, y: at.y + run.y }));
  const easy = isBehind(gap) ? sail : gap.behind < -COMPANY.slack ? 0 : lead.sail;
  Object.assign(ship, { rudder, sail: easy });
}

/** The nearest place to this that there is any coming back from. */
function withinReach(at: Vec): Vec {
  const share = Math.min(1, (DISC.radius * DISC.landLimit) / Math.hypot(at.x, at.y));
  return { x: at.x * share, y: at.y * share };
}

// ---- Fighting together

const byDistance = (from: Vec) => (a: Boat, b: Boat) =>
  dist(a.ship, from) - dist(b.ship, from) || a.id - b.id;

/** The captains who would fight beside the player, nearest first, against somebody in particular or not. */
export function withPlayer(game: Game, foe?: Boat): Boat[] {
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
  const kind = captainById(game, captain).order?.kind;
  return kind === "escort" || kind === "patrol";
}

/**
 * Whoever would fight beside a boat: its own pack first, other pirates, or ships of the same power.
 * Never more of them than there are captains with the player, who alone only ever fights one.
 */
export function withThem(game: Game, boat: Boat, most: number): Boat[] {
  if (most === 0) return [];
  const { flag, kind, ship } = boat;
  const isPirate = !flag && (BOATS[kind].tolls || kind === "raider");
  const pack = (b: Boat) => Number(b.lead !== boat.id && b.id !== boat.lead);
  const joins = (b: Boat) =>
    b !== boat &&
    b.captain === undefined &&
    b.mood !== "fleeing" &&
    !isShy(game, b) &&
    isArmed(b.ship) &&
    (flag ? b.flag === flag && b.kind === "patrol" : isPirate && b.kind === "pirate") &&
    Math.min(dist(b.ship, ship), dist(b.ship, game.ship)) <= COMPANY.joins;
  return game.boats
    .filter(joins)
    .sort((a, b) => pack(a) - pack(b) || byDistance(ship)(a, b))
    .slice(0, most);
}

/** How many times as strong as the player a boat is, each with whoever would fight beside them. */
export function edgeOver(game: Game, boat: Boat): number {
  const ours = withPlayer(game, boat);
  const sum = (boats: Boat[]) => boats.reduce((all, b) => all + strengthOf(b.ship), 0);
  const theirs = strengthOf(boat.ship) + sum(withThem(game, boat, ours.length));
  return theirs / (strengthNow(game) + sum(ours));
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
      if (!held || out !== "fled") events.push(...sway(captain, held ? "won" : "lost"));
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

/** A fight won or lost changes what a captain thinks, and that is news if it changes their mood. */
export function sway(captain: Captain, how: "won" | "lost"): GameEvent[] {
  const { sulks = 1 }: Habit = HABITS[captain.habit];
  const was = moodOf(captain);
  const by = how === "won" ? LOYALTY.won : LOYALTY.lost * sulks;
  captain.loyalty = Math.min(LOYALTY.most, Math.max(0, captain.loyalty + by));
  const mood = moodOf(captain);
  return mood === was ? [] : [{ type: "captain-mood", id: captain.id, mood }];
}
