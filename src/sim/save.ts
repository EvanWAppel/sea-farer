import { SEA_CHARTS } from "../content/claiming";
import { PLACE } from "../content/place-words";
import { PLANET } from "../content/planet";
import { TEST_WORDS } from "../content/test-games";
import { UR_GAMESH } from "../content/ur-gamesh";
import { VERSION } from "../content/version";
import { recordClaim } from "./claiming";
import { findFault, isRecord } from "./faults";
import { thePlanet } from "./frozen";
import { validRoster } from "./roster";
import { MIGRATIONS, SAVE_VERSION } from "./save-versions";
import { seaTools } from "./sea-tools";
import { air, landFlight } from "./seas/finders-flight";
import { claimPrize } from "./seas/finders-keepers";
import { lance, patch } from "./seas/fittings";
import type { Game } from "./state";
import { raiseRock } from "./story";
import { atCoast } from "./world";

export { SAVE_VERSION } from "./save-versions";

const APP = "sea-farer";

export class SaveError extends Error {}
export class BeforeRedrawError extends SaveError {}

/**
 * The whole of a save. `played` is when, for whoever keeps it, and `release` is the build that wrote
 * it (D-077), for whoever has to work out what went wrong: neither is any part of the game, so
 * neither has a migration, and `parseSave` reads neither.
 * `played` stays straight after the version, where whoever keeps saves reads it off the front.
 */
export function writeSave(game: Game, played?: number, edition?: "dev" | "stable"): string {
  return JSON.stringify({
    app: APP,
    version: SAVE_VERSION,
    played,
    release: VERSION,
    edition,
    game: game.world.regions.some((r) => r.name === UR_GAMESH)
      ? { ...game, memory: undefined, seas: { ...game.seas, [UR_GAMESH]: game.memory } }
      : game,
  });
}

/**
 * Read a save, which may be a file from anywhere. Throws SaveError with a reason to show. A save
 * opens only as what it is: a test game where one is asked for, and nowhere else.
 */
export function parseSave(text: string, asTest = false): Game {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch (cause) {
    throw new SaveError("That file isn't a Sea Farer save.", { cause });
  }
  if (!isRecord(file) || file.app !== APP || !Number.isInteger(file.version))
    throw new SaveError("That file isn't a Sea Farer save.");
  let version = file.version as number;
  if (version > SAVE_VERSION)
    throw new SaveError("That save comes from a newer version of Sea Farer.");
  if (version < 23) throw new BeforeRedrawError(PLACE.beforeRedraw);
  let game = file.game;
  for (; version < SAVE_VERSION; version++) {
    const migrate = MIGRATIONS[version];
    if (!migrate) throw new SaveError(`That save is too old to open (version ${version}).`);
    game = migrate(game);
  }
  if (isRecord(game) && isRecord(game.seas) && game.seas[UR_GAMESH] !== undefined) {
    if ("memory" in game) throw new SaveError("That save is damaged (memory).");
    game.memory = game.seas[UR_GAMESH];
    delete game.seas[UR_GAMESH];
  }
  let fault = findFault(game);
  const opened = game as Game;
  // Retaking Gamesh used to autosave the first turn of a speech the king doesn't have.
  if (fault === "conversation" && opened.ship.anchored) {
    const { active, read } = opened.memory;
    if (
      active?.scene === "force" &&
      active.turn === 0 &&
      active.choice === null &&
      read === null &&
      opened.world.islands.some(
        (i) =>
          i.name === "Gamesh" && opened.claims.forced.includes(i.id) && atCoast(i, opened.ship),
      )
    ) {
      opened.memory.active = null;
      fault = findFault(opened);
    }
  }
  if (fault) throw new SaveError(`That save is damaged (${fault}).`);
  // A newly written sea can name old islands without changing their ids or save format.
  let chart: Game["world"] | undefined;
  for (const sea of SEA_CHARTS) {
    if (!sea.former || !sea.chart) continue;
    const region = opened.world.regions.find((r) => r.name === sea.former);
    if (
      !region ||
      (sea.home && opened.world.islands.find((i) => i.id === opened.world.home)?.name !== sea.home)
    )
      continue;
    // The generated deep still uses these names on unrelated islands.
    if (region.ring === "deep" && !opened.seed.startsWith(PLANET.mark)) continue;
    region.name = sea.sea;
    if (!opened.seed.startsWith(PLANET.mark)) continue;
    // A later chart may already be present. Restore the missing shore's
    // original id if it is still free, without moving any surviving island.
    sea.chart(
      opened.world,
      (world, point) => {
        chart ??= thePlanet().world;
        const original = chart.islands.find((i) => i.x === point.x && i.y === point.y);
        const free = original && !world.islands.some((i) => i.id === original.id);
        const rock = raiseRock(world, point);
        if (free) rock.id = original.id;
        return rock;
      },
      opened.holdings,
    );
    for (const land of opened.world.islands.filter((i) => i.region === region.id)) {
      const held = opened.holdings.find((h) => h.island === land.id);
      if (held) recordClaim(opened, land, held.how);
    }
    const problem = findFault(opened);
    if (problem) throw new SaveError(`That save is damaged (${problem}).`);
  }
  // Older battles could weigh anchor without first returning the gyrocopter.
  if (opened.battle && air(opened)) landFlight(opened);
  claimPrize(opened, seaTools());
  patch.restore(opened);
  lance.restore(opened);
  if (!validRoster(opened)) throw new SaveError("That save is damaged (ship records).");
  if (opened.testing !== asTest)
    throw new SaveError(asTest ? TEST_WORDS.isReal : TEST_WORDS.isTest);
  return opened;
}
