import type { BoatKind } from "../content/boats";
import type { HullId } from "../content/hulls";
import { HULL, RIG } from "../content/tuning";
import { shipOf } from "../sim/battle";
import type { Ship } from "../sim/sailing";
import {
  type Battle,
  type BattleNote,
  boatById,
  type Fighter,
  type Game,
  type Side,
} from "../sim/state";

/** A ship in a fight, as the page shows it. */
export interface Shown extends Fighter {
  /** Null for the player's own ship. */
  name: string | null;
  look: "player" | "trader" | "pirate";
  kind: HullId;
  hull: number;
  rig: number;
  hands: number;
  gear: Ship["gear"];
}

/**
 * A fight as the page shows it. The other side takes its whole turn at once, so what is shown can be
 * a few notes behind what is so, and it has to outlast the fight itself: a lost ship is gone from the
 * game before anyone has seen it go.
 */
export interface Scene extends Omit<Battle, "fighters" | "log"> {
  fighters: Shown[];
  log: BattleNote[];
}

const LOOKS: Record<BoatKind, Shown["look"]> = {
  trader: "trader",
  pirate: "pirate",
  raider: "pirate",
  militia: "trader",
};

/** The fight as it stands. */
export function sceneOf(game: Game, log?: BattleNote[]): Scene {
  const { battle } = game;
  if (!battle) throw new Error("there is no fight to show");
  return { ...battle, fighters: shown(game, battle.fighters), log: log ?? [...battle.log] };
}

/** The fight as it was before anyone moved: `before` is the game then, and `start` the ships in it. */
export function openingOf(battle: Battle, before: Game, start: readonly Fighter[]): Scene {
  const fighters = shown(before, start);
  return { ...battle, turn: 0, round: 1, stage: "fight", fighters, log: [] };
}

function shown(game: Game, fighters: readonly Fighter[]): Shown[] {
  return fighters.map((f) => {
    const { kind, hull, rig, hands, gear } = shipOf(game, f);
    const boat = f.boat === null ? null : boatById(game, f.boat);
    return {
      ...f,
      name: boat?.name ?? null,
      look: boat ? LOOKS[boat.kind] : "player",
      kind,
      hull,
      rig,
      hands,
      gear: [...gear],
    };
  });
}

const fighterIn = (scene: Scene, who: number): Shown => {
  const fighter = scene.fighters[who];
  if (!fighter) throw new Error(`no fighter ${who}`);
  return fighter;
};

/** Their turn has come: nobody stays behind the rail past the start of their own. */
export function standUp(scene: Scene): void {
  for (const ship of scene.fighters) if (ship.side === "them") ship.braced = false;
}

/** Move the picture on by one note. */
export function showNote(scene: Scene, note: BattleNote): void {
  scene.log.push(note);
  switch (note.what) {
    case "round":
      scene.round = note.round;
      return;
    case "moved":
      Object.assign(fighterIn(scene, note.who), { at: note.to, facing: note.facing });
      return;
    case "turned":
      fighterIn(scene, note.who).facing = note.facing;
      return;
    case "drifted":
      fighterIn(scene, note.who).at = note.to;
      return;
    case "fired": {
      const hit = fighterIn(scene, note.at);
      if (note.aim === "rig") hit.rig = Math.max(0, hit.rig - note.lost);
      else if (note.aim === "hull") hit.hull = Math.max(0, hit.hull - note.lost);
      else hit.hands = Math.max(0, hit.hands - note.lost);
      hit.hands = Math.max(0, hit.hands - (note.felled ?? 0));
      return;
    }
    case "braced":
      fighterIn(scene, note.who).braced = true;
      return;
    case "mended": {
      const ship = fighterIn(scene, note.who);
      if (note.part === "rig") ship.rig = Math.min(RIG.max, ship.rig + note.by);
      else ship.hull = Math.min(HULL.max, ship.hull + note.by);
      return;
    }
    case "boarded": {
      const [from, onto] = [fighterIn(scene, note.who), fighterIn(scene, note.at)];
      from.hands = Math.max(0, from.hands - note.lost);
      onto.hands = Math.max(0, onto.hands - note.felled);
      return;
    }
    case "struck":
    case "fled":
      fighterIn(scene, note.who).out = note.what;
      return;
    case "sank":
      fighterIn(scene, note.who).out = "sunk";
      return;
  }
}

export const sideOf = (scene: Scene, who: number): Side => fighterIn(scene, who).side;
