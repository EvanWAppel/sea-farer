import { COURSE } from "../content/course";
import { DRIVES } from "../content/drives";
import { FLOTILLA as W } from "../content/flotilla";
import { HULLS } from "../content/hulls";
import { LOCAL } from "../content/reasonable";
import { SHIPPING } from "../content/shipping-words";
import { GAUGE, HUD, SHIP } from "../content/text";
import { HULL, RIG } from "../content/tuning";
import { captainRoom } from "../sim/captains";
import { bunker, capacity, cargoWeight, diesel, freight } from "../sim/cargo";
import { mostHands } from "../sim/fittings";
import { leastHands } from "../sim/handling";
import type { Ship } from "../sim/sailing";
import { crewName } from "../sim/seas/afterglow";
import { crewState } from "../sim/seas/mai-tai-town";
import type { Captain, Game } from "../sim/state";
import { effectsAboard, effectsOf } from "../sim/trades";
import { orderWords, whereWords } from "./captains";
import { gaugeOf, goesBy, helmWords } from "./drives";
import { harvestStatus } from "./harvest";
import { officialName } from "./places";
import { official, remoteShip } from "./the-united";
import { listGoods } from "./words";

/** The current crossing only. A diverted ship has no running port clock. */
export function legProgress(game: Game, captain: Captain): number | null {
  const { leg, course } = captain;
  if (!leg || course) return null;
  const duration = leg.lands - leg.left;
  return duration > 0
    ? Math.max(0, Math.min(1, (game.tick - leg.left) / duration))
    : Number(game.tick >= leg.lands);
}

interface Reading {
  spot: "hull" | "rig" | "gauge" | "crew" | "hold";
  name: string;
  value: string;
  share: number | null;
  alarm: boolean;
  hint?: string;
}

function fuel(ship: Ship): Reading {
  const gauge = gaugeOf(ship);
  if (!gauge)
    return {
      spot: "gauge",
      name: GAUGE.fuel,
      value: W.dash,
      share: null,
      alarm: false,
      hint: W.noFuel,
    };
  const { name, alarm, says: hint } = gauge;
  if (ship.drive === "diesel")
    return {
      spot: "gauge",
      name,
      alarm,
      hint,
      value: W.ratio(diesel(ship), LOCAL.fuel),
      share: diesel(ship) / LOCAL.fuel,
    };
  if (ship.drive === "steam") {
    const { coal, bitumen, timber } = bunker(ship);
    const used = coal + bitumen + timber;
    return {
      spot: "gauge",
      name,
      alarm,
      hint,
      value: W.ratio(used, LOCAL.fuel),
      share: used / LOCAL.fuel,
    };
  }
  return {
    spot: "gauge",
    name,
    alarm,
    hint,
    value:
      ship.drive === "solar"
        ? W.percent(ship.charge)
        : String(ship.drive === "horse" ? ship.hold.provisions : ship.hold.oil),
    share: gauge.share,
  };
}

function readings(game: Game, captain?: Captain): Reading[] {
  const ship = captain?.ship ?? game.ship;
  const hold = cargoWeight(ship);
  const room = captain ? captainRoom(captain) : capacity(game);
  const berths = mostHands(ship);
  const least = leastHands(ship.kind, captain ? effectsAboard(ship) : effectsOf(game));
  const hull = ship.hull / HULL.max;
  const engine = ship.rig / RIG.max;
  return [
    {
      spot: "hull",
      name: SHIP.hull,
      value: W.percent(hull),
      share: hull,
      alarm: ship.hull < HULL.holed,
    },
    {
      spot: "rig",
      name: goesBy(ship),
      value: W.percent(engine),
      share: engine,
      alarm: engine === 0,
    },
    fuel(ship),
    {
      spot: "crew",
      name: SHIP.crew,
      value: W.ratio(ship.hands, berths),
      share: ship.hands / berths,
      alarm: ship.hands < least,
    },
    {
      spot: "hold",
      name: SHIP.hold,
      value: W.ratio(hold, room),
      share: hold / room,
      alarm: hold >= room,
    },
  ];
}

function activity(game: Game, captain?: Captain): string {
  const { course, ship } = captain ?? game;
  const harvest = harvestStatus(game, captain);
  if (harvest) return harvest;
  if (course?.chase !== undefined) {
    const target = game.boats.find((boat) => boat.id === course.chase);
    if (target) return W.chase(target.name);
  }
  if (course)
    return course.arrived ? COURSE.arrived : course.speed === 2 ? COURSE.full : COURSE.half;
  if (captain) return whereWords(game, captain);
  if (game.work) return HUD.working;
  return ship.anchored ? HUD.anchored : helmWords(ship);
}

/** One source of readings for the chart and a port's fleet register. */
export function boatLog(game: Game, captain?: Captain) {
  const { ship, called } = captain ?? game;
  const { logbook } = ship;
  const report =
    captain && remoteShip(game, captain) ? official(ship.hungry ? "food" : "well") : null;
  const skipper = captain ?? game.flotilla?.captain;
  const route = captain?.order ? orderWords(game, captain.order) : null;
  return {
    id: captain?.id ?? null,
    called,
    hull: HULLS[ship.kind].name,
    drive: DRIVES[ship.drive].name,
    sailing: ship.drive === "sail",
    gauges: report ? [] : readings(game, captain),
    activity:
      report ?? [activity(game, captain), !captain && crewState(game)].filter(Boolean).join(" · "),
    progress: captain && !report ? legProgress(game, captain) : null,
    orders: route && captain?.course ? [SHIPPING.paused, route].join(" · ") : route,
    port: officialName(game, logbook?.port ?? captain?.island ?? game.home),
    xp: report ? 0 : (logbook?.xp ?? 0),
    captain:
      skipper && !report
        ? { name: skipper.name, xp: skipper.xp ?? 0, origin: skipper.origin }
        : null,
    crew: report ? [] : (logbook?.crew.map((h) => ({ ...h, name: crewName(game, h.name) })) ?? []),
    cargo: report ?? (listGoods(freight(ship)) || SHIP.empty),
  };
}
export type BoatLog = ReturnType<typeof boatLog>;
