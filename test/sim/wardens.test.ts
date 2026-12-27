import { describe, expect, it } from "vitest";
import { fight } from "../../src/sim/battle";
import { chooseAct } from "../../src/sim/foe";
import type { Battle, BattleNote, Game } from "../../src/sim/state";
import { crowd } from "../helpers/company";
import { below, boatBehind, farFrom, fighterOf } from "../helpers/hub";

/** The turn of one of them, by its own lights, to the end of it. */
function playTurn(game: Game, who: number): string[] {
  (game.battle as Battle).turn = who;
  const did: string[] = [];
  for (let i = 0; i < 20 && game.battle?.stage === "fight" && game.battle.turn === who; i++) {
    const act = chooseAct(game, who);
    did.push(act.do === "fire" ? `${act.do} ${act.aim}` : act.do);
    if (act.do === "end") return did;
    fight(game, act);
  }
  return did;
}

const SLOW = { hull: 100, rig: 100 };
const beside = { at: { q: 0, r: -2 }, facing: 0 } as const;

describe("a ship of the player's, left to see to the machine", () => {
  it("makes for it, and works on it once there", () => {
    const game = below([{ fighter: { at: { q: 0, r: 4 } }, ship: { ...SLOW, rig: 20 } }], [], {
      fighter: { at: { q: 0, r: -4 }, facing: 1, moves: 4, most: 4 },
    });
    expect(playTurn(game, 0)).toEqual(expect.arrayContaining(["sail", "tend"]));
    expect(game.battle?.works?.done).toBe(1);
  });

  it("goes round to the machine, and not after a warden that is somewhere else", () => {
    const game = below([{ fighter: { at: { q: 8, r: -8 } }, ship: { rig: 5 } }], [], {
      fighter: { at: { q: 0, r: -6 }, facing: 1 },
      ship: { gear: ["muskets", "guns"] },
    });
    for (let i = 0; i < 3; i++) {
      Object.assign(fighterOf(game, 0), { moves: 3, acted: false });
      Object.assign(game.battle as Battle, { round: 1 });
      playTurn(game, 0);
    }
    expect(farFrom(fighterOf(game, 0).at)).toBe(2);
  });

  it("does the last of the work rather than anything else", () => {
    const game = below([{ fighter: { at: { q: 1, r: -3 } }, ship: { hull: 20 } }], [], {
      fighter: beside,
      ship: { gear: ["muskets", "guns"] },
    });
    Object.assign(game.battle?.works ?? {}, { done: 5 });
    expect(chooseAct(game, 0)).toEqual({ do: "tend" });
  });

  it("is so when it is a captain's, as well", () => {
    const game = below(
      [{ fighter: { at: { q: 0, r: 4 } }, ship: { rig: 20 } }],
      [{ fighter: { at: { q: 3, r: -5 }, facing: 2, moves: 4, most: 4, alone: true } }],
      { fighter: { at: { q: 0, r: -6 } } },
    );
    expect(playTurn(game, 2)).toContain("tend");
  });

  it("never fires at a crew that isn't there, or boards nobody", () => {
    for (const r of [-3, -4]) {
      const game = below([{ fighter: { at: { q: 1, r } } }], [], {
        fighter: { at: { q: 0, r }, facing: 1 },
        ship: { gear: ["muskets", "grapnels"], hands: 10 },
      });
      const did = playTurn(game, 0);
      expect(did).not.toContain("fire crew");
      expect(did).not.toContain("board");
    }
  });
});

describe("a warden's own turn", () => {
  it("keeps by the machine, and doesn't go after anybody far off", () => {
    const game = below([{ fighter: { at: { q: 0, r: 3 }, moves: 3, most: 3 } }], [], {
      fighter: { at: { q: 0, r: -8 } },
    });
    for (let i = 0; i < 4; i++) {
      Object.assign(fighterOf(game, 1), { moves: 3, acted: false });
      playTurn(game, 1);
      expect(farFrom(fighterOf(game, 1).at)).toBeLessThanOrEqual(3);
    }
  });

  it("comes back to it, if it has been moved away", () => {
    // With the wind behind it, or it would have to go the long way round.
    const game = below(
      [{ fighter: { at: { q: 0, r: 7 }, facing: 4, moves: 3, most: 3 } }],
      [],
      { fighter: { at: { q: 0, r: -4 } } },
      { wind: { to: 4, strength: 0.8 } },
    );
    for (let i = 0; i < 4; i++) {
      Object.assign(fighterOf(game, 1), { moves: 3, acted: false });
      playTurn(game, 1);
    }
    expect(farFrom(fighterOf(game, 1).at)).toBeLessThanOrEqual(3);
  });

  it("fires on whoever is at the machine before whoever isn't", () => {
    // Both are the same ship, just as near, and either can be hit from where it is.
    const game = below(
      [{ fighter: { at: { q: 0, r: -4 }, facing: 0, moves: 0 } }],
      [{ fighter: { at: { q: 1, r: -6 } } }],
      { fighter: beside },
    );
    (game.battle as Battle).works = { at: { q: 0, r: 0 }, done: 5, needs: 7 };
    (game.battle as Battle).turn = 1;
    expect(chooseAct(game, 1)).toMatchObject({ do: "fire", at: 0 });
  });

  it("never gives up or makes for the edge, however few are left or whatever became of the first", () => {
    const game = below(
      [
        { fighter: { at: { q: 0, r: 4 }, out: "sunk" } },
        { fighter: { at: { q: 8, r: 0 }, facing: 0, moves: 4 }, ship: { hull: 8, hands: 1 } },
      ],
      [{ fighter: { at: { q: 6, r: 0 } } }],
      { fighter: { at: { q: 6, r: -1 } } },
    );
    const did = playTurn(game, 2);
    expect(did).not.toContain("flee");
    expect(fighterOf(game, 2).out).toBeNull();
    expect(boatBehind(game, 2).ship.hands).toBe(1);
  });
});

describe("the whole of it", () => {
  it("is fought to an end by both sides, in the same way every time", () => {
    const run = () => {
      const game = below([{ fighter: { at: { q: 0, r: 3 } } }], [{}], {
        fighter: { at: { q: 0, r: -6 }, facing: 1 },
        ship: { gear: ["muskets", "guns"] },
      });
      const notes: BattleNote[] = [];
      for (let i = 0; i < 400 && game.battle?.stage === "fight"; i++)
        for (const e of fight(game, chooseAct(game, game.battle.turn)))
          if (e.type === "battle") notes.push(e.note);
      expect(game.battle).toBeNull();
      return notes;
    };
    const notes = run();
    expect(notes.some((n) => n.what === "tended")).toBe(true);
    expect(run()).toEqual(notes);
  });

  it("leaves a fight without a machine without any of it", () => {
    const game = crowd([{}], [{}]);
    for (let i = 0; i < 12 && game.battle?.stage === "fight"; i++) {
      const act = chooseAct(game, game.battle.turn);
      expect(act.do).not.toBe("tend");
      fight(game, act);
    }
  });
});
