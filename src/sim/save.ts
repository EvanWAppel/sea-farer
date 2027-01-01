import { ARCADIA } from "../content/arcadia";
import { SEA_CHARTS, speechTurns } from "../content/claiming";
import { PLACE } from "../content/place-words";
import { PLANET } from "../content/planet";
import { HOST } from "../content/seas/afterglow";
import { SEA as ASYLUM, HOST as OBSERVATION } from "../content/seas/asylum-words";
import { locals as opposite } from "../content/seas/breathes-out-words";
import { INN } from "../content/seas/greenwood";
import { locals } from "../content/seas/neighbours-words";
import { rooms, TENDER } from "../content/seas/pleasure-words";
import { TEST_WORDS } from "../content/test-games";
import { UR_GAMESH } from "../content/ur-gamesh";
import { VERSION } from "../content/version";
import { barToAnswer, recordClaim } from "./claiming";
import { findFault, isRecord } from "./faults";
import { callOffAssault } from "./raids";
import { validRoster } from "./roster";
import { addLongBoxes, MIGRATIONS, rememberDeep, SAVE_VERSION } from "./save-versions";
import { conflictAt, perksOf, remember, written } from "./sea-memory";
import { seaTools } from "./sea-tools";
import { atSwitch } from "./seas/afterglow";
import { agnesOffer } from "./seas/breathes-out";
import { air, landFlight } from "./seas/finders-flight";
import { claimPrize } from "./seas/finders-keepers";
import { lance, patch } from "./seas/fittings";
import { invitedHost } from "./seas/invitation";
import { endOuting, sonsGone } from "./seas/tena";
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

// Earlier offers could be saved mid-speech, before the player committed on Go on.
// Close only an old, valid prompt whose terms have changed. The offer remains open.
function oldOffer(g: Game) {
  const { read } = g.memory;
  const { reply } = g.claims;
  const island = read?.island ?? reply?.island;
  const land = g.world.islands.find((i) => i.id === island);
  if (!land || !g.claims.conflicts.some((c) => c.island === island && c.result === null))
    return false;
  const conflict = conflictAt(g.world, land);
  if (!conflict) return false;
  const bated = land.name === opposite[0].island;
  if (bated && (invitedHost(g, land.name) || !g.ship.anchored || !atCoast(land, g.ship)))
    return false;
  const offer = bated
    ? agnesOffer(
        g,
        perksOf(g).map((p) => p.name),
      )
    : land.name === HOST
      ? atSwitch(g, conflict, [])
      : undefined;
  if (bated || land.name === HOST) {
    if (!offer?.turns) return false;
    if (read)
      return (
        !g.memory.active && Number.isInteger(read.turn) && !!speechTurns(offer.turns)[read.turn]
      );
  } else if (land.name !== INN && land.name !== locals[0].island && land.name !== OBSERVATION)
    return false;
  if (
    read ||
    !reply ||
    reply.step !== "conflict" ||
    Object.keys(reply).length !== 3 ||
    !Number.isInteger(reply.choice) ||
    g.battle ||
    g.meeting ||
    g.tale ||
    g.hub.stage === "asking"
  )
    return false;
  if (land.name === OBSERVATION) {
    const large = g.ship.kind === "frigate" || g.ship.kind === "leviathan";
    return (
      !g.seas[ASYLUM]?.facts.collect &&
      !invitedHost(g, land.name) &&
      reply.choice === Number(large) &&
      g.ship.anchored &&
      g.world.islands.some((i) => i.region === land.region && atCoast(i, g.ship))
    );
  }
  const choices = bated && offer ? offer.choices : conflict.choices;
  const answer =
    (bated || land.name === HOST) && reply.choice === choices.length
      ? written(g.world, land.region)?.button
      : choices[reply.choice];
  return !!answer?.after && !barToAnswer(g, land.id, answer, "conflict");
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
  if (
    version === SAVE_VERSION &&
    isRecord(game) &&
    isRecord(game.stores) &&
    !("longBox" in game.stores)
  )
    addLongBoxes(game);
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
  // The interim pilot build wrote this format before it had blockades.
  if (isRecord(game) && game.inner === undefined && isRecord(game.deep)) rememberDeep(game, true);
  let fault = findFault(game);
  const opened = game as Game;
  if ((fault === "reading" || fault === "reply") && oldOffer(opened)) {
    opened.memory.read = null;
    opened.claims.reply = null;
    fault = findFault(opened);
  }
  // The carpenter used to speak between Stump's two turns even after going back aboard.
  if (fault === "reading") {
    const read = opened.memory.read;
    const f = opened.seas.Pleasure?.facts;
    if (
      read &&
      f?.room === "table" &&
      f.carpenter === false &&
      !f.table &&
      !f.thanking &&
      (f.reply === "wrong" || (!f.reply && !f.tableSeen)) &&
      opened.world.islands.some((i) => i.id === read.island && i.name === TENDER) &&
      read.turn === speechTurns(rooms.table.first).length - 1 + Number(f.reply === "wrong")
    ) {
      read.turn--;
      fault = findFault(opened);
    }
  }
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
  if (fault === "stake" && callOffAssault(opened)) fault = findFault(opened);
  if (fault) throw new SaveError(`That save is damaged (${fault}).`);
  // A newly written sea can name old islands without changing their ids or save format.
  // A generated planet can share a chart name and even the frozen seed prefix.
  const frozen =
    opened.seed.startsWith(PLANET.mark) &&
    opened.world.islands.some((i) => i.id === opened.home && i.name === ARCADIA);
  for (const sea of SEA_CHARTS) {
    if (!frozen || !sea.former || !sea.chart) continue;
    const region = opened.world.regions.find((r) => r.name === sea.former);
    if (!region) continue;
    if (sea.home && sea.home !== ARCADIA) continue;
    if (
      sea.former === sea.sea &&
      (!opened.world.regions.some((r) => r.name === UR_GAMESH) ||
        opened.world.islands.some((i) => i.region === region.id && i.name === sea.conflict?.island))
    )
      continue;
    region.name = sea.sea;
    sea.chart(opened.world, raiseRock, opened.holdings);
    for (const land of opened.world.islands.filter((i) => i.region === region.id)) {
      const held = opened.holdings.find((h) => h.island === land.id);
      if (!held) continue;
      recordClaim(opened, land, held.how);
      // A home port may already record its occupation in onClaim.
      if (
        !sea.all &&
        sea.conflict?.island === land.name &&
        !sea.conflict.occupied?.(opened, land.id)
      )
        remember(opened, sea).facts.priorHost = land.id;
    }
    let problem = findFault(opened);
    if (problem === "stake" && callOffAssault(opened)) problem = findFault(opened);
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
  if (sonsGone(opened)) endOuting(opened);
  return opened;
}
