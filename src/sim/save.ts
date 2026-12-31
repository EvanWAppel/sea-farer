import { PLACE } from "../content/place-words";
import { TEST_WORDS } from "../content/test-games";
import { VERSION } from "../content/version";
import { findFault, isRecord } from "./faults";
import { validRoster } from "./roster";
import { MIGRATIONS, SAVE_VERSION } from "./save-versions";
import type { Game } from "./state";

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
    game,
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
  const fault = findFault(game);
  if (fault) throw new SaveError(`That save is damaged (${fault}).`);
  const opened = game as Game;
  if (!validRoster(opened)) throw new SaveError("That save is damaged (ship records).");
  if (opened.testing !== asTest)
    throw new SaveError(asTest ? TEST_WORDS.isReal : TEST_WORDS.isTest);
  return opened;
}
