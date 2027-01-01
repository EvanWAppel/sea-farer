import { SEA_CLAIMS } from "../content/claiming";
import { breakOff, startBattle } from "./battle";
import { clearWater, moor, newShip } from "./berth";
import { type Build, fitOut } from "./boats";
import { roomFor } from "./cargo";
import { deepPilot } from "./deep-passage";
import { crossingAt, isWithin, watersOf } from "./depths";
import { sendHome } from "./fleet";
import { callHome } from "./fleets";
import type { Vec } from "./geometry";
import { barToTaking, takeIsland } from "./holdings";
import { landAtAnchor } from "./landing";
import { loseShip, lostCargo } from "./loss";
import { priceOf, termsFor, warm } from "./market";
import { inPort } from "./port";
import { defeat } from "./powers";
import { passQueues } from "./queue";
import { metAt } from "./raids";
import { countsAsSea } from "./regions";
import { syncRoster } from "./roster";
import { challenge } from "./sea-battle";
import {
  localMemory,
  perksOf,
  remember,
  resultOf,
  seaMemory,
  tradePaused,
  written,
} from "./sea-memory";
import { weatherAt } from "./sky";
import type { Game } from "./state";
import { ending } from "./temples";
import { playerTitle } from "./titles";
import { atCoast, regionAt } from "./world";

function fight(game: Game, island: number, name: string, build: Build) {
  const boat = fitOut(game, game.rng, "pirate", "middling", build, metAt(game, island, build.kind));
  boat.name = name;
  boat.ship.heading = Math.atan2(game.ship.y - boat.ship.y, game.ship.x - boat.ship.x);
  game.boats.push(boat);
  return startBattle(game, boat.id, "them");
}

// Sea definitions load before the simulation. Supply these only when a hook runs.
function makeTools() {
  return {
    sheltered: (game: Game, at?: Vec) =>
      SEA_CLAIMS.some((sea) => sea.sheltered?.(game)) &&
      (!at || game.world.islands.some((i) => atCoast(i, game.ship) && atCoast(i, at))),
    playerTitle,
    syncRoster,
    newShip,
    landAtAnchor,
    moor,
    deepPilot,
    crossingAt,
    atCoast,
    regionAt,
    priceOf,
    termsFor,
    sendHome,
    warmPort(game: Game, id: number, by: number) {
      const port = game.world.ports.find((p) => p.island === id);
      if (port) warm(port, by);
    },
    callHome,
    fight,
    loseShip,
    lostCargo,
    get perksOf() {
      return perksOf;
    },
    fitOut,
    startBattle,
    breakOff,
    roomFor,
    clearWater,
    isWithin,
    watersOf,
    takeIsland,
    defeat,
    challenge,
    inPort,
    passQueues,
    localMemory,
    tradePaused,
    written,
    remember,
    barToTaking,
    countsAsSea,
    seaMemory,
    resultOf,
    weatherAt,
    ending,
  };
}
export type SeaTools = ReturnType<typeof makeTools>;
let shared: SeaTools | undefined;
export function seaTools() {
  shared ??= makeTools();
  return shared;
}
