import { startBattle } from "./battle";
import { clearWater, newShip } from "./berth";
import { type Build, fitOut } from "./boats";
import { roomFor } from "./cargo";
import { crossingAt, isWithin, watersOf } from "./depths";
import { takeIsland } from "./holdings";
import { loseShip } from "./loss";
import { inPort } from "./port";
import { defeat } from "./powers";
import { passQueues } from "./queue";
import { metAt } from "./raids";
import { challenge } from "./sea-battle";
import { perksOf, remember } from "./sea-memory";
import { weatherAt } from "./sky";
import type { Game } from "./state";
import { ending } from "./temples";
import { playerTitle } from "./titles";
import { atCoast } from "./world";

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
    playerTitle,
    newShip,
    crossingAt,
    atCoast,
    fight,
    loseShip,
    get perksOf() {
      return perksOf;
    },
    fitOut,
    startBattle,
    roomFor,
    clearWater,
    isWithin,
    watersOf,
    takeIsland,
    defeat,
    challenge,
    inPort,
    passQueues,
    remember,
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
