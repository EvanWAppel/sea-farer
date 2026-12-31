import type { BeastKind, HazardKind, RelicKind } from "../../src/content/rim";
import { SITES } from "../../src/content/tuning";
import { type Game, newGame } from "../../src/sim/game";
import { bandOrHub } from "../../src/sim/regions";
import type { Relic } from "../../src/sim/relics";
import type { Hazard } from "../../src/sim/rim";
import type { Site } from "../../src/sim/sites";
import { type Beast, ticksIn } from "../../src/sim/state";
import { calmWind, openSea } from "./game";

let blank: string | null = null;

/** Open water in the middle of a region at the rim, or another ring, with nothing in it and nobody about. */
export function outThere(ring: "easy" | "middling" | "hard" = "hard"): Game {
  blank ??= JSON.stringify(calmWind(openSea(newGame("edge"))));
  const game = JSON.parse(blank) as Game;
  const { world, ship } = game;
  Object.assign(world, { hazards: [], relics: [] });
  Object.assign(game, { boats: [], beasts: [], quiet: 7000 });
  const region = world.regions.find((r) => r.ring === "rim" && bandOrHub(r) === ring);
  if (!region) throw new Error(`no region in the ${ring} ring`);
  // Leave room for a chase and a turn away from land before the fall.
  const x = region.x * 0.95,
    y = region.y * 0.95;
  Object.assign(ship, { x, y, heading: 0, speed: 0, turn: 0, sail: 0, anchored: false });
  game.region = region.id;
  return game;
}

/** A hazard this far from the ship. */
export function addHazard(game: Game, kind: HazardKind, x = 0, y = 0, some: Partial<Hazard> = {}) {
  const { world, ship, region } = game;
  const at = { id: world.hazards.length, region, x: ship.x + x, y: ship.y + y };
  const hazard: Hazard = {
    kind,
    ...at,
    reach: 600,
    phase: 0,
    known: true,
    met: some.known ?? true,
    held: null,
    ...some,
  };
  world.hazards.push(hazard);
  return hazard;
}

export function addRelic(game: Game, kind: RelicKind, some: Partial<Relic> = {}): Relic {
  const { world, ship, region } = game;
  const { x, y } = ship;
  const relic: Relic = {
    id: world.relics.length,
    kind,
    region,
    x,
    y,
    until: null,
    known: true,
    toward: 0,
    ...some,
  };
  world.relics.push(relic);
  return relic;
}

/** A place to work right beside the ship, as rich as any. */
export function siteBy({ region, ship }: Game): Site {
  const [max] = SITES.rich.stock.middling;
  const at = { x: ship.x + 30, y: ship.y, island: null, region };
  return {
    id: 0,
    kind: "ore",
    ...at,
    stock: max,
    max,
    unease: 0,
    shutUntil: null,
    known: true,
    home: false,
  };
}

/** A beast this far to the east of the ship, there for a day. The visitor needs a site as well. */
export function addBeast(game: Game, kind: BeastKind, off: number, some: Partial<Beast> = {}) {
  const { ship, tick } = game;
  const at = { x: ship.x + off, y: ship.y, heading: 0, until: tick + ticksIn(1) };
  const fresh = { known: true, next: tick + ticksIn(0.2), had: 0, site: null };
  const beast: Beast = { id: game.nextBeast++, kind, ...at, ...fresh, ...some };
  game.beasts.push(beast);
  return beast;
}
