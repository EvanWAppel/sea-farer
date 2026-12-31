import type { Game } from "../../src/sim/game";
import type { Ship } from "../../src/sim/sailing";
import type { Battle, Boat, Fighter } from "../../src/sim/state";
import { alongside, command } from "./captains";
import { addBoat, joinBattle } from "./fight";
import { freshGame } from "./game";

/** One ship in a crowded fight: what it is, how it stands, and what it is called. */
export interface Entry {
  ship?: Partial<Ship>;
  fighter?: Partial<Fighter>;
  name?: string;
}

const THEIR_NAMES = ["Civil Apology", "Late Heron", "Plain Sequel"];
const OUR_NAMES = ["Fair Copy", "Second Kettle"];
const CAPTAINS = ["Tamsin Orr", "Hob Lyle"];
/** Where they start unless told otherwise: two rows, four hexes apart, everybody side on to nobody. */
const THEIR_PLACES = [
  { q: 2, r: -2 },
  { q: 3, r: -4 },
  { q: 2, r: 0 },
];
const OUR_PLACES = [
  { q: -1, r: -1 },
  { q: -2, r: 3 },
];

/**
 * A fight in its first round with the player to move, on open water, with captains on one side and as
 * many others on the other. The player's own ship is `mine`.
 */
export function crowd(
  theirs: readonly Entry[],
  ours: readonly Entry[],
  mine: Entry = {},
  rest: Partial<Battle> = {},
): Game {
  const game = freshGame("Trivet Major");
  const gear: Ship["gear"] = ["muskets"];
  Object.assign(game.ship, { x: 0, y: 3200, anchored: false, gear, kind: "cutter", hands: 8 });
  Object.assign(game.ship, mine.ship);
  const boats = theirs.map(({ ship, name }, i) =>
    addBoat(
      game,
      "pirate",
      { kind: "cutter", hands: 8, ...ship },
      { name: name ?? (THEIR_NAMES[i] as string) },
    ),
  );
  const captains = ours.map(({ ship, name }, i) =>
    alongside(
      game,
      command(game, ship, {
        name: CAPTAINS[i] as string,
        called: name ?? (OUR_NAMES[i] as string),
      }),
    ),
  );
  joinBattle(game, boats[0] as Boat, mine.fighter, theirs[0]?.fighter, {
    land: [],
    drift: null,
    ...rest,
  });
  const { fighters } = game.battle as Battle;
  const like = fighters[1] as Fighter;
  const add = (boat: Boat, side: Fighter["side"], at: Fighter["at"], more?: Partial<Fighter>) =>
    fighters.push({
      ...{ ...like, side, boat: boat.id, at, facing: side === "you" ? 0 : 3 },
      ...{ acted: false, braced: false, out: null, began: boat.ship.hands },
      ...more,
    });
  boats.forEach((boat, i) => {
    if (i > 0) add(boat, "them", THEIR_PLACES[i] as Fighter["at"], theirs[i]?.fighter);
  });
  captains.forEach((boat, i) => {
    add(boat, "you", OUR_PLACES[i] as Fighter["at"], ours[i]?.fighter);
  });
  return game;
}
