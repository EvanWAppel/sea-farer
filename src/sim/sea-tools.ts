import { clearWater } from "./berth";
import { roomFor } from "./cargo";
import { isWithin, watersOf } from "./depths";
import { takeIsland } from "./holdings";
import { inPort } from "./port";
import { passQueues } from "./queue";
import { challenge } from "./sea-battle";
import { remember } from "./sea-memory";
import { weatherAt } from "./sky";
import { ending } from "./temples";

// Sea definitions load before the simulation. Supply these only when a hook runs.
function makeTools() {
  return {
    roomFor,
    clearWater,
    isWithin,
    watersOf,
    takeIsland,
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
