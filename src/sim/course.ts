import { TRAFFIC } from "../content/boats";
import { HULLS } from "../content/hulls";
import { LOCAL } from "../content/reasonable";
import { DISC } from "../content/tuning";
import { approachSite, siteBerth } from "./approach";
import { beingPutBack, boatFor, boatOfCaptain, nearestIsland, setOut, whereabouts } from "./convoy";
import { canGetTo, canPlot, helmAccess, sailingAccess } from "./deeps";
import { fitStart } from "./depths";
import { levelOf } from "./experience";
import { clearWaterNear } from "./field";
import { dist } from "./geometry";
import { anchorOf } from "./handling";
import { landAtAnchor } from "./landing";
import type { hail } from "./meeting";
import { walkOut } from "./people";
import { sailorOf, steerFor } from "./pilot";
import { onRim } from "./regions";
import { canAnchor, type Ship } from "./sailing";
import { isPassing, siteById } from "./sites";
import { type Command, type Course, type Game, type GameEvent, isHeld, refuse } from "./state";
import { islandById, regionAt } from "./world";

type CourseCommand = Extract<Command, { type: "course" | "resume" | "work"; id: number | null }>;
const stop = (ship: Ship) => Object.assign(ship, { sail: 0, rudder: 0, turn: 0 });

/** Keep the standing order, suspend the voyage clock and sail the actual boat. */
export function giveCourse(game: Game, cmd: CourseCommand): GameEvent[] {
  const c = cmd.id === null ? null : game.captains.find((c) => c.id === cmd.id);
  if (c === undefined) return refuse("not-yours");
  if (c && beingPutBack(game, c)) return refuse("not-now");
  const boat = c && boatOfCaptain(game, c);
  const ship = boat?.ship ?? c?.ship ?? game.ship;
  if (cmd.type === "work") {
    const owner = c ?? game;
    const course = owner.course;
    if (!course?.harvest) return refuse("not-now");
    const wasAnchored = ship.anchored;
    stop(ship);
    ship.anchored = canAnchor(game.world, ship, c ? 1 : anchorOf(game));
    if (ship.anchored) ship.speed = 0;
    if (c) {
      // Stay here. Only an explicit resume should restart a suspended trade route.
      delete course.harvest;
      Object.assign(course, { x: ship.x, y: ship.y, arrived: true });
    } else {
      game.work = null;
      delete game.course;
      if (ship.anchored && !wasAnchored) return landAtAnchor(game, false);
    }
    return [];
  }
  if (cmd.type === "resume") {
    if (!c && game.course?.harvest) game.work = null;
    if (!c) {
      delete game.course;
      stop(game.ship);
    } else if (c.course) {
      const { from } = c.course;
      delete c.course;
      // Rejoin the interrupted leg. The cargo still belongs at the same port of call.
      const nearest = nearestIsland(game, ship, ship);
      setOut(game, c, c.island, nearest);
      if (c.leg && from !== undefined && from !== nearest) c.leg.loaded = from;
      if (boat) {
        boat.bound = null;
        boat.ship.anchored = false;
      }
    }
    return [];
  }
  const { speed, chase } = cmd;
  const contact =
    chase === undefined
      ? undefined
      : game.boats.find((b) => b.id === chase && b.captain === undefined);
  if (chase !== undefined && (!contact || cmd.site !== undefined)) return refuse("not-now");
  const to = contact?.ship ?? cmd.to;
  const at = c ? (boat?.ship ?? whereabouts(game, c)) : game.ship;
  const home = islandById(game.world, game.home).region;
  if (
    !(speed === 1 || speed === 2) ||
    !Number.isFinite(to.x) ||
    !Number.isFinite(to.y) ||
    Math.hypot(to.x, to.y) > DISC.radius
  )
    return refuse("not-now");
  const access = sailingAccess(game.world, ship, at);
  const start = fitStart(game.world, at, access);
  // Passage on the rim is open to plotted courses. Pursuit and gathering
  // still use the local chart, and the ocean keeps its old rescue rule.
  const dest = regionAt(game.world, to);
  const origin = regionAt(game.world, at);
  const rescue = start !== at && !contact && cmd.site === undefined;
  if (
    !rescue &&
    (!onRim(dest) || !onRim(origin) || (contact && (origin.id !== home || dest.id !== home)))
  ) {
    if (c && !canPlot(game.world, ship, at, to)) return refuse("too-deep");
    return refuse("not-now");
  }
  const radius = HULLS[ship.kind].radius;
  const site = cmd.site === undefined ? null : game.world.sites[cmd.site];
  if (cmd.site !== undefined && (!site?.known || site.region !== home || isPassing(game, site)))
    return refuse("no-site");
  const target = site
    ? siteBerth(game, at, radius, site)
    : clearWaterNear(game.world, to, radius, 0, Math.atan2(at.y - to.y, at.x - to.x));
  if (!canPlot(game.world, ship, at, target)) return refuse("too-deep");
  if (rescue && regionAt(game.world, target).id !== regionAt(game.world, start).id)
    return refuse("not-now");
  const course: Course = { x: target.x, y: target.y, speed };
  if (contact) course.chase = contact.id;
  if (site) course.harvest = { site: site.id, progress: 0 };
  if (!c) {
    const events = walkOut(game);
    game.work = null;
    game.course = course;
    events.push(...pilotCourse(game, game.ship, course, true));
    return events;
  }
  if (c.loyalty <= 0) return refuse("goodwill");
  const afloat = boat ?? boatFor(game, c, at);
  if (!boat) {
    Object.assign(afloat.ship, clearWaterNear(game.world, at, radius));
    game.boats.push(afloat);
  }
  // A diversion during turnround starts at a stop already served.
  course.from = c.leg?.loaded ?? c.leg?.from ?? c.course?.from ?? c.island;
  c.leg = null;
  c.course = course;
  afloat.bound = null;
  afloat.mood = "sailing";
  pilotCourse(game, afloat.ship, course, true);
  Object.assign(c.ship, { x: afloat.ship.x, y: afloat.ship.y, heading: afloat.ship.heading });
  return [];
}

/** Replot several times a second. The usual physics still govern sail, depth, weather and the coast. */
export function pilotCourse(game: Game, ship: Ship, course: Course, first = false): GameEvent[] {
  if (course.harvest) {
    const arrived = course.arrived && ship.anchored;
    approachSite(game, ship, siteById(game.world, course.harvest.site), course);
    return ship === game.ship && course.arrived && !arrived ? landAtAnchor(game, false) : [];
  }
  if (course.arrived) return [];
  if (course.chase !== undefined) {
    const target = game.boats.find((b) => b.id === course.chase);
    if (
      !target ||
      (ship !== game.ship && !canGetTo({ world: game.world, ship }, target.ship)) ||
      regionAt(game.world, target.ship).id !== islandById(game.world, game.home).region
    ) {
      finishPursuit(game, ship, course);
      return [];
    }
    Object.assign(course, { x: target.ship.x, y: target.ship.y });
    if (levelOf(game) < LOCAL.hailLevel && dist(ship, course) <= TRAFFIC.hail + LOCAL.arrival)
      course.speed = 1;
  } else if (dist(ship, course) <= LOCAL.arrival) {
    stop(ship);
    ship.anchored = canAnchor(game.world, ship, ship === game.ship ? anchorOf(game) : 1);
    if (ship.anchored) ship.speed = 0;
    if (ship === game.ship) delete game.course;
    else course.arrived = true;
    return ship === game.ship && ship.anchored ? landAtAnchor(game) : [];
  }
  if (!first && game.tick % LOCAL.interval !== 0) return [];
  const sailor = sailorOf(game, ship);
  sailor.draft = helmAccess(game, ship);
  const { rudder } = steerFor(sailor, course);
  Object.assign(ship, { sail: course.speed, rudder, anchored: false });
  return [];
}

function finishPursuit(game: Game, ship: Ship, course: Course) {
  stop(ship);
  if (ship === game.ship) delete game.course;
  else {
    delete course.chase;
    Object.assign(course, { x: ship.x, y: ship.y, arrived: true });
  }
}

/** Resolve once both the contact and the pursuing ship have moved. */
export function hailOnArrival(game: Game, signal: typeof hail): GameEvent[] {
  if (isHeld(game)) return [];
  for (const owner of [game, ...game.captains]) {
    const course = owner.course;
    if (course?.chase === undefined) continue;
    const captain = "id" in owner ? owner : null;
    const ship = captain ? boatOfCaptain(game, captain)?.ship : game.ship;
    if (!ship) continue;
    const target = game.boats.find((b) => b.id === course.chase);
    if (!target) {
      finishPursuit(game, ship, course);
      continue;
    }
    if (dist(ship, target.ship) > TRAFFIC.hail || target.shy > game.tick) continue;
    if (levelOf(game) < LOCAL.hailLevel && ship.sail === 2) ship.sail = 1;
    const events = signal(game, target.id, captain ?? undefined);
    if (isHeld(game)) {
      finishPursuit(game, ship, course);
      return events;
    }
  }
  return [];
}
