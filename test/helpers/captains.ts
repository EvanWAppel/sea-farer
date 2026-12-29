import { noGoods } from "../../src/sim/cargo";
import { callCaptains } from "../../src/sim/convoy";
import type { Ship } from "../../src/sim/sailing";
import type { Boat, Captain, Game } from "../../src/sim/state";

/** A captain in the player's harbour at home, in a sound cutter with muskets, told to escort. */
export function command(
  game: Game,
  ship: Partial<Ship> = {},
  rest: Partial<Omit<Captain, "ship">> = {},
): Captain {
  const id = game.nextCaptain++;
  const captain: Captain = {
    id,
    name: `Captain ${id}`,
    habit: "early",
    loyalty: 60,
    owed: 0,
    called: `Second Kettle ${id}`,
    ship: {
      ...structuredClone(game.ship),
      kind: "cutter",
      hands: 8,
      hull: 100,
      rig: 100,
      hold: noGoods({ provisions: 30 }),
      gear: ["muskets"],
      xp: 0,
      ...ship,
    },
    island: game.home,
    leg: null,
    ready: game.tick,
    order: { kind: "escort" },
    offer: null,
    ...rest,
  };
  game.captains.push(captain);
  return captain;
}

/** The boat a captain is seen as, `x` and `y` from the player. */
export function alongside(game: Game, captain: Captain, x = -200, y = 100): Boat {
  const boat = boatOf(game, captain) ?? newBoatFor(game, captain);
  Object.assign(boat.ship, { x: game.ship.x + x, y: game.ship.y + y });
  return boat;
}

function newBoatFor(game: Game, captain: Captain): Boat {
  // Wherever they are, they are near enough for this one moment.
  const { island } = captain;
  const land = game.world.islands.find((i) => i.id === island);
  const was = { x: game.ship.x, y: game.ship.y };
  Object.assign(game.ship, { x: land?.x, y: land?.y });
  callCaptains(game);
  Object.assign(game.ship, was);
  return boatOf(game, captain) as Boat;
}

export const boatOf = (game: Game, { id }: Captain): Boat | null =>
  game.boats.find((b) => b.captain === id) ?? null;
