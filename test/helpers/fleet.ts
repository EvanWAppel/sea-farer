import type { BuildingId } from "../../src/content/holdings";
import { HULLS, type HullId } from "../../src/content/hulls";
import type { Game } from "../../src/sim/game";
import { depotOn } from "../../src/sim/holdings";
import type { Ship } from "../../src/sim/sailing";
import { type Job, type LaidUp, ticksIn } from "../../src/sim/state";
import { anchorBy, anchorHome, freshGame } from "./game";
import { emptyIslands, gameAtHolding, hold } from "./holdings";
import { seasoned } from "./queue";

/** Lay a ship up on an island, sound and with nothing and nobody in it unless told otherwise. */
export function layUp(
  game: Game,
  kind: HullId,
  ship: Partial<Ship> = {},
  rest: Partial<Omit<LaidUp, "ship">> = {},
): LaidUp {
  const { hold } = game.ship;
  const empty = Object.fromEntries(Object.keys(hold).map((good) => [good, 0])) as typeof hold;
  const berthed: LaidUp = {
    called: `Spare ${game.laidUp.length}`,
    ship: {
      ...game.ship,
      hands: 0,
      gear: [],
      hull: 100,
      rig: 100,
      hold: empty,
      xp: 0,
      ...ship,
      kind,
    },
    island: game.home,
    ready: game.tick,
    how: "kept",
    ...rest,
  };
  game.laidUp.push(berthed);
  return berthed;
}

/** A hull on an island's queue, as if it had been ordered there, with this many days of work left. */
export function layDown(
  game: Game,
  hull: HullId,
  days: number = HULLS[hull].days,
  island = game.home,
): Job {
  const jobs = depotOn(game, island)?.jobs;
  if (!jobs) throw new Error(`island ${island} has no queue`);
  const job: Job = { hull, called: `Ordered ${jobs.length}`, ticks: ticksIn(days) };
  jobs.push(job);
  return job;
}

/** A game at anchor beside home, with an empty hold, and experience enough for any hull. */
export function gameAtHome(seed = "fleet"): Game {
  const game = seasoned(freshGame(seed));
  anchorHome(game);
  game.ship.hold.provisions = 0;
  return game;
}

/** A game at anchor beside an island of the player's with these buildings on it, as experienced. */
export function gameAtYard(buildings: BuildingId[] = ["harbour", "yard"]) {
  const at = gameAtHolding({ buildings });
  seasoned(at.game);
  return at;
}

/** An engine order needs a slip beyond the Reasonable Sea. */
export function awayYard(
  distance = 2,
  buildings: BuildingId[] = ["harbour", "yard"],
  game = gameAtHome(),
) {
  const island = emptyIslands(game).find(
    (i) =>
      game.world.regions[i.region]?.ring === "rim" &&
      game.world.regions[i.region]?.difficulty === distance,
  );
  if (!island) throw Error("missing rim harbour");
  anchorBy(game, island);
  game.region = island.region;
  return { game, island, holding: hold(game, island.id, { buildings }) };
}
