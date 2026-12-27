import { expect } from "vitest";
import { facesOut } from "../../src/sim/battle";
import { obey } from "../../src/sim/game";
import { FACINGS, type Facing } from "../../src/sim/hex";
import type { Ship } from "../../src/sim/sailing";
import type { BattleAct, Boat, Fighter, Game, GameEvent, Spoils } from "../../src/sim/state";
import { ofType } from "./game";

/** Fights over islands, and ways for them to end. */

export const CUTTER = { kind: "cutter", hands: 10, gear: ["muskets"] } satisfies Partial<Ship>;

export const order = (game: Game, act: BattleAct) => obey(game, { type: "battle", act });
export const over = (events: GameEvent[]) => ofType(events, "battle-over").map((e) => e.how);

/** The one boat sent to fight over an island. */
export function sent(game: Game): Boat {
  const [boat, ...more] = game.boats.filter((b) => b.kind === "raider" || b.kind === "militia");
  if (!boat || more.length > 0) throw new Error("not one boat");
  return boat;
}

/** Put the two ships at these places in the fight, with nothing in the way. */
export function post(game: Game, you: Partial<Fighter>, them: Partial<Fighter>): void {
  const [mine, theirs] = game.battle?.fighters ?? [];
  if (!game.battle || !mine || !theirs) throw new Error("no fight");
  game.battle.land = [];
  Object.assign(mine, you);
  Object.assign(theirs, them);
}

const EDGE = { q: 8, r: 0 };
const out = FACINGS.find((f) => facesOut({ at: EDGE, facing: f })) as Facing;
const MIDDLE = { at: { q: 0, r: 0 }, facing: 0 as Facing };
const BESIDE = { at: { q: 1, r: 0 }, facing: 0 as Facing };

/** Ways for a fight to end. Each returns the events of the order that ended it. */
export const END = {
  win: (game: Game): GameEvent[] => {
    post(game, MIDDLE, BESIDE);
    sent(game).ship.hands = 0;
    const events = order(game, { do: "board", at: 1 });
    expect(over(events)).toEqual(["won"]);
    // It isn't settled until the player has said what becomes of their ship.
    expect(game.stake).not.toBeNull();
    return events;
  },
  theyFlee: (game: Game): GameEvent[] => {
    post(game, MIDDLE, { at: EDGE, facing: out });
    Object.assign(sent(game).ship, { hands: 1, rig: 100 });
    const events = order(game, { do: "end" });
    expect(over(events)).toEqual(["they-fled"]);
    return events;
  },
  flee: (game: Game): GameEvent[] => {
    post(game, { at: EDGE, facing: out }, MIDDLE);
    const events = order(game, { do: "flee" });
    expect(over(events)).toEqual(["fled"]);
    return events;
  },
  lose: (game: Game): GameEvent[] => {
    game.ship.hands = 1;
    Object.assign(sent(game).ship, structuredClone(CUTTER), { rig: 100, hull: 100 });
    post(game, MIDDLE, BESIDE);
    for (let i = 0; i < 40; i++) {
      const events = order(game, { do: "end" });
      if (over(events).length === 0) continue;
      expect(over(events)).toEqual(["lost"]);
      return events;
    }
    throw new Error("nobody lost");
  },
} as const;

export const spoils = (game: Game, choose: Spoils) =>
  obey(game, { type: "spoils", choose, take: {} });
export const nobodySent = (game: Game) =>
  !game.boats.some((b) => b.kind === "raider" || b.kind === "militia");
