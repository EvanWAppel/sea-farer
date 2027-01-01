import { SEA_CLAIMS } from "../content/claiming";
import type { Good } from "../content/goods";
import { HULLS } from "../content/hulls";
import { muchObliged } from "../content/seas";
import { rules as nobles } from "../content/seas/much-obliged-words";
import { DISC, START } from "../content/tuning";
import { newShip } from "./berth";
import { newName } from "./boats";
import { losePassengers } from "./claiming";
import { canReach } from "./depths";
import { dist } from "./geometry";
import { isShut } from "./port";
import { seedRng } from "./rng";
import { remember } from "./sea-memory";
import { cursed } from "./seas/much-obliged-water";
import { type Game, secondsOf } from "./state";
import { type Island, islandById, regionAt } from "./world";

/**
 * The nearest port the player knows of that would let them in, or harbour of their own, that a skiff
 * can get home from: that is all they will have. Home always is one.
 */
function nearestPort(game: Game): Island {
  const { world, home, ship, holdings } = game;
  const open = world.ports.filter((p) => !isShut(game, p.island));
  const known = open.map((p) => islandById(world, p.island)).filter((i) => i.seen);
  const built = holdings
    .filter((h) => h.buildings.includes("harbour"))
    .map((h) => islandById(world, h.island));
  const from = [...known, ...built].filter((i) =>
    canReach(world, i, islandById(world, home), HULLS.skiff.draft),
  );
  return from.reduce(
    (best, island) => (dist(island, ship) < dist(best, ship) ? island : best),
    islandById(world, home),
  );
}

export function lostCargo(game: Game, good: Good, n: number) {
  if (n > 0)
    for (const sea of SEA_CLAIMS) if (game.seas[sea.sea]) sea.onCargoLoss?.(game, { [good]: n });
}

/** The ship and everything aboard are gone. A story can send the player over the rim without moving the ship. */
export function loseShip(game: Game, cause: string): void {
  if (cause === "lost-over-rim" || Math.hypot(game.ship.x, game.ship.y) > DISC.radius) {
    if (game.world.regions.some((r) => r.name === muchObliged.sea))
      remember(game, muchObliged).facts.edge = true;
  } else if (cursed(game)) {
    Object.assign(game.ship, {
      hull: nobles.revive,
      hands: Math.max(nobles.revive, game.ship.hands),
      speed: 0,
      sail: 0,
    });
    game.battle = null;
    game.meeting = null;
    game.work = null;
    delete game.course;
    for (const hazard of game.world.hazards) hazard.held = null;
    game.sky.took = null;
    return;
  }
  game.losses++;
  for (const sea of SEA_CLAIMS)
    if (sea.onLoss && game.world.islands.some((i) => i.name === sea.conflict?.island))
      sea.onLoss(game, cause, () => remember(game, sea));
  const { world } = game;
  delete game.course;
  game.ship = newShip(world, nearestPort(game), secondsOf(game), START.washedUp, "skiff");
  // The old name went down with it.
  game.called = newName(game, seedRng(`ship:${game.seed}:${game.losses}`));
  game.work = null;
  losePassengers(game);
  game.trades = [];
  game.people = [];
  game.meeting = null;
  game.battle = null;
  // Whatever had hold of the old ship has let go.
  for (const hazard of game.world.hazards) hazard.held = null;
  game.sky.took = null;
  // Whoever rode out part of a storm in it isn't here to have learnt anything.
  for (const storm of game.sky.systems) if (storm.ridden !== null) storm.ridden = 0;
  game.region = regionAt(game.world, game.ship).id;
}
