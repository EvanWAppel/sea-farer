import type { BoatKind } from "../../src/content/boats";
import type { HullId } from "../../src/content/hulls";
import { noGoods } from "../../src/sim/cargo";
import type { Game } from "../../src/sim/game";
import type { Ship } from "../../src/sim/sailing";
import type { Battle, Boat, Fighter, Meeting } from "../../src/sim/state";

/** Another boat afloat, close by unless told otherwise. */
export function addBoat(
  game: Game,
  kind: BoatKind,
  ship: Partial<Ship> = {},
  rest: Partial<Omit<Boat, "ship" | "kind">> = {},
): Boat {
  const hull: HullId = ship.kind ?? "skiff";
  const boat: Boat = {
    id: game.nextBoat++,
    kind,
    name: kind === "pirate" ? "Civil Apology" : "Prudent Offer",
    ship: {
      ...structuredClone(game.ship),
      x: game.ship.x + 150,
      y: game.ship.y - 90,
      heading: 2.4,
      speed: 60,
      sail: 2,
      anchored: false,
      aground: null,
      hull: 100,
      rig: 100,
      hands: 3,
      hold: noGoods(),
      xp: 0,
      gear: kind === "pirate" ? ["muskets"] : [],
      ...ship,
      kind: hull,
    },
    coin: 24,
    bound: null,
    mood: "sailing",
    shy: 0,
    ...rest,
  };
  game.boats.push(boat);
  return boat;
}

/** Bring two boats alongside, talking. */
export function meet(game: Game, boat: Boat, meeting: Partial<Meeting> = {}): Game {
  game.meeting = {
    boat: boat.id,
    by: "you",
    toll: null,
    talked: false,
    demanded: false,
    ...meeting,
  };
  return game;
}

/** A fight in its first round, with the player to move, a little land, and both ships as they are. */
export function joinBattle(
  game: Game,
  boat: Boat,
  you: Partial<Fighter> = {},
  them: Partial<Fighter> = {},
  rest: Partial<Battle> = {},
): Game {
  const fighter = (side: Fighter["side"], ship: Ship): Fighter => ({
    side,
    boat: side === "you" ? null : boat.id,
    at: side === "you" ? { q: -2, r: 1 } : { q: 2, r: -2 },
    facing: side === "you" ? 0 : 3,
    moves: 4,
    most: 4,
    acted: false,
    target: "ship",
    braced: false,
    began: ship.hands,
    out: null,
  });
  game.meeting = null;
  game.battle = {
    land: [
      { q: 1, r: 1 },
      { q: 2, r: 1 },
      { q: 1, r: 2 },
      { q: 2, r: 2 },
      { q: 0, r: 2 },
      { q: 3, r: 1 },
      { q: 1, r: 3 },
      { q: -4, r: -1 },
    ],
    wind: { to: 1, strength: 0.8 },
    drift: { to: 5, every: 2 },
    fighters: [
      { ...fighter("you", game.ship), ...you },
      { ...fighter("them", boat.ship), ...them },
    ],
    turn: 0,
    round: 1,
    stage: "fight",
    log: [{ what: "round", round: 1 }],
    ...rest,
  };
  return game;
}
