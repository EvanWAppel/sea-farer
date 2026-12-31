import type { Game } from "../../src/sim/game";
import type { Weather } from "../../src/sim/sky";
import { ticksIn } from "../../src/sim/state";

/** A middling storm over the ship, at its height, unless told otherwise. It is where it is until time passes. */
export function addWeather(game: Game, some: Partial<Weather> = {}): Weather {
  const { sky, ship, tick } = game;
  const system: Weather = {
    ...{ id: sky.next++, kind: "storm", strength: 2, x: ship.x, y: ship.y, reach: 1000 },
    // One that was there from the start needs no time to gather.
    ...{ since: 0, until: tick + ticksIn(2), told: false, ridden: 0 },
    ...some,
  };
  sky.systems.push(system);
  return system;
}
