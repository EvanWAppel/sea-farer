import type { BoatKind } from "../content/boats";
import type { HullId } from "../content/hulls";
import { HULL, RIG } from "../content/tuning";
import { entrantOf } from "../sim/battle";
import { cargoWeight, roomIn } from "../sim/cargo";
import { supplyOf } from "../sim/drives";
import type { Ship } from "../sim/sailing";
import type { Battle, BattleNote, Entrant, Fighter, Game, GameEvent, Side } from "../sim/state";
import { type Commander, captainsAt, captainsIn } from "./company";

/** A ship in a fight, as the page shows it. */
export interface Shown extends Fighter {
  /** Null for the player's own ship. */
  name: string | null;
  /** Who commands it for the player, if somebody does. */
  captain: string | null;
  look: "player" | "painted" | "trader" | "pirate" | "warden";
  kind: HullId;
  hull: number;
  rig: number;
  hands: number;
  xp: number;
  gear: Ship["gear"];
  drive: Ship["drive"];
  /** How full its hold is, from 0 to 1. */
  laden: number;
  /** Whether it is the player's, with nothing left to go on. */
  spent: boolean;
}

/** What the page tells of a fight: the notes the rules make, who was lost to one, by name, and who joined in. */
export type SceneNote =
  BattleNote | { what: "lost"; names: string[] } | { what: "joined"; side: Side; text: string };

/**
 * A fight as the page shows it. The other side takes its whole turn at once, so what is shown can be
 * a few notes behind what is so, and it has to outlast the fight itself: a lost ship is gone from the
 * game before anyone has seen it go.
 */
export interface Scene extends Omit<Battle, "fighters" | "log"> {
  fighters: Shown[];
  log: SceneNote[];
}

/** Weapon notes for a volley are adjacent, apart from the names of any hands lost. */
export function volleyAt(log: readonly SceneNote[], last = log.length - 1) {
  const shot = log[last];
  if (shot?.what !== "fired") return null;
  const total = { who: shot.who, at: shot.at, shots: 0, hits: 0, hull: 0, rig: 0, hands: 0 };
  for (let i = last; i >= 0; i--) {
    const n = log[i];
    if (n?.what === "lost") continue;
    if (n?.what !== "fired" || n.who !== shot.who || n.at !== shot.at) break;
    total.shots += n.shots;
    total.hits += n.hits;
    if (n.aim === "hull") total.hull += n.lost;
    if (n.aim === "rig") total.rig += n.lost;
    total.hands += n.aim === "crew" ? n.lost : (n.felled ?? 0);
  }
  return total;
}

export type Joined = Extract<GameEvent, { type: "battle-joined" }>;

const LOOKS: Record<BoatKind, Shown["look"]> = {
  trader: "trader",
  pirate: "pirate",
  gatherer: "pirate",
  raider: "pirate",
  militia: "trader",
  patrol: "trader",
  warden: "warden",
};

/** The fight as it stands. */
export function sceneOf(game: Game, log?: SceneNote[]): Scene {
  const { battle } = game;
  if (!battle) throw new Error("there is no fight to show");
  const ships = battle.fighters.map((f) => entrantOf(game, f));
  const fighters = shown(battle.fighters, ships, captainsIn(game));
  return { ...battle, ...ownWorks(battle), fighters, log: log ?? [...battle.log] };
}

/** The machine as it is shown is behind the real one, like everything else, so it needs its own. */
const ownWorks = ({ works }: Battle): Pick<Battle, "works"> =>
  works ? { works: { ...works } } : {};

/** The fight as it was before anyone moved. The captains are asked for as they were then, too. */
export function openingOf(joined: Joined, commanders: readonly Commander[]): Scene {
  const { start, ships } = joined;
  return {
    ...start,
    ...ownWorks(start),
    fighters: shown(start.fighters, ships, captainsAt(joined, commanders)),
    log: [],
  };
}

function shown(
  fighters: readonly Fighter[],
  ships: readonly Entrant[],
  captains: readonly (string | null)[],
): Shown[] {
  return fighters.map((f, i) => {
    const { ship, boat, painted } = ships[i] as Entrant;
    const { kind, hull, rig, hands, gear, drive } = ship;
    return {
      ...f,
      name: boat?.name ?? null,
      captain: captains[i] ?? null,
      // Whatever a captain sails is the player's.
      look: painted ? "painted" : boat && f.side === "them" ? LOOKS[boat.kind] : "player",
      kind,
      hull,
      rig,
      hands,
      xp: ship.xp,
      gear: [...gear],
      drive,
      laden: cargoWeight(ship) / roomIn(ship),
      spent: !boat && supplyOf(ship) === "out",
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
export function showNote(scene: Scene, note: SceneNote): void {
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
    case "pushed":
      fighterIn(scene, note.who).at = note.to;
      return;
    case "tended":
      if (scene.works) scene.works.done = note.done;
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
    // Already counted, in the note of what they were lost to, or there from the start.
    case "lost":
    case "joined":
      return;
    case "struck":
    case "fled":
      fighterIn(scene, note.who).out = note.what;
      return;
    case "sank":
      fighterIn(scene, note.who).out = "sunk";
      return;
  }
}

/** Everybody with a name who has been lost so far. */
export const fallenIn = (scene: Scene): string[] =>
  scene.log.flatMap((note) => (note.what === "lost" ? note.names : []));

export const sideOf = (scene: Scene, who: number): Side => fighterIn(scene, who).side;
