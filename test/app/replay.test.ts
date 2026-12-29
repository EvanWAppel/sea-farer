import { describe, expect, it } from "vitest";
import { flashOf, happened, logLines } from "../../src/app/log";
import { fallenIn, type Scene, type SceneNote, sceneOf, showNote } from "../../src/app/replay";
import type { DriveId } from "../../src/content/drives";
import { newGame } from "../../src/sim/game";
import type { BattleNote } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";

const fight = (): Scene => {
  const game = newGame("replay");
  Object.assign(game.ship, { hands: 4, gear: ["muskets"] });
  return sceneOf(joinBattle(game, addBoat(game, "pirate", { rig: 80, hull: 70 })));
};
const having = (...notes: SceneNote[]): Scene => {
  const scene = fight();
  for (const note of notes) showNote(scene, note);
  return scene;
};
const at = { q: 0, r: 0 };

describe("playing a fight back", () => {
  it("shows the real ships behind the fighters, and doesn't touch them", () => {
    const game = newGame("copies");
    const boat = addBoat(game, "pirate", { rig: 80 });
    game.ship.drive = "steam";
    const scene = sceneOf(joinBattle(game, boat));
    expect(scene.fighters).toMatchObject([
      { name: null, look: "player", hands: 3, drive: "steam", spent: true },
      { name: "Civil Apology", look: "pirate", rig: 80, drive: "sail", spent: false },
    ]);
    showNote(scene, { what: "fired", who: 0, at: 1, aim: "rig", shots: 3, hits: 2, lost: 14 });
    showNote(scene, { what: "moved", who: 1, from: { q: 2, r: -2 }, to: at, facing: 3 });
    expect(scene.fighters[1]).toMatchObject({ rig: 66, at });
    expect(boat.ship.rig).toBe(80);
    expect(game.battle?.fighters[1]?.at).toEqual({ q: 2, r: -2 });
    expect(game.battle?.log).toHaveLength(1);
  });

  it("moves, turns and drifts ships", () => {
    const from = { q: 2, r: -2 };
    expect(having({ what: "moved", who: 1, from, to: at, facing: 2 }).fighters[1]).toMatchObject({
      at,
      facing: 2,
    });
    expect(having({ what: "turned", who: 1, facing: 4 }).fighters[1]).toMatchObject({
      at: from,
      facing: 4,
    });
    expect(having({ what: "drifted", who: 0, from, to: at }).fighters[0]?.at).toEqual(at);
  });

  it("does the damage each note says, to the right ship, and no more than there is", () => {
    const crew = { what: "fired", who: 1, at: 0, aim: "crew", shots: 3, hits: 3, lost: 1 } as const;
    expect(having(crew).fighters.map((f) => f.hands)).toEqual([3, 3]);
    const rig = { ...crew, aim: "rig", lost: 130 } as const;
    expect(having(rig).fighters.map((f) => f.rig)).toEqual([0, 80]);
    const board = { what: "boarded", who: 1, at: 0, won: false, lost: 2, felled: 1 } as const;
    expect(having(board).fighters.map((f) => f.hands)).toEqual([3, 1]);
    const guns = { what: "fired", who: 0, at: 1, by: "guns", aim: "hull" } as const;
    const holed = having({ ...guns, shots: 2, hits: 1, lost: 12, felled: 1 }).fighters[1];
    expect(holed).toMatchObject({ hull: 58, hands: 2 });
    expect(having({ what: "mended", who: 1, part: "hull", by: 9 }).fighters[1]?.hull).toBe(79);
    expect(having({ what: "mended", who: 1, part: "rig", by: 40 }).fighters[1]?.rig).toBe(100);
  });

  it("keeps track of the round, bracing, and who has left", () => {
    const scene = having(
      { what: "round", round: 4 },
      { what: "braced", who: 1 },
      { what: "struck", who: 1 },
    );
    expect(scene.round).toBe(4);
    expect(scene.fighters[1]).toMatchObject({ braced: true, out: "struck" });
  });
});

describe("the log of a fight", () => {
  const step = (who: number): BattleNote => ({ what: "moved", who, from: at, to: at, facing: 0 });
  const turn = (who: number): BattleNote => ({ what: "turned", who, facing: 1 });
  const lines = (...notes: BattleNote[]) =>
    logLines(having(...notes))
      .slice(1)
      .map((l) => l.text);

  it("makes one sentence of a run of steps by the same ship", () => {
    expect(lines(step(0), turn(0), step(0), step(1))).toEqual([
      "You go ahead 2 lengths.",
      "The Civil Apology comes on one length.",
    ]);
    expect(lines(turn(1), turn(1))).toEqual(["The Civil Apology comes around."]);
    expect(lines(turn(1), step(1))).toEqual(["The Civil Apology comes on one length."]);
    // Something in between starts a new one.
    expect(lines(step(0), { what: "braced", who: 0 }, step(0))).toHaveLength(3);
  });

  it("tells hits, near things and misses apart, from both sides", () => {
    const fired = { what: "fired", aim: "crew", shots: 3 } as const;
    expect(
      lines(
        { ...fired, who: 0, at: 1, hits: 0, lost: 0 },
        { ...fired, who: 0, at: 1, hits: 2, lost: 0 },
        { ...fired, who: 1, at: 0, hits: 2, lost: 1 },
        { ...fired, who: 1, at: 0, aim: "rig", hits: 1, lost: 6.6 },
      ),
    ).toEqual([
      "You fire 3 musket shots. They all miss.",
      "2 of your musket shots hit. Nobody falls.",
      "The Civil Apology turns its muskets on the crew. You have lost one hand.",
      "1 of the Civil Apology's 3 musket shots goes through your sails: 7% worse.",
    ]);
    // Nothing left to tear is nothing torn.
    const bare = { ...fired, aim: "rig", hits: 2, lost: 0 } as const;
    expect(lines({ ...bare, who: 0, at: 1 }, { ...bare, who: 1, at: 0 })).toEqual([
      "2 of your 3 musket shots go through where the sails were.",
      "The Civil Apology fires at where your sails were.",
    ]);
  });

  it("tells a shot into the hull from the end of the hull, and who was behind it", () => {
    const guns = { what: "fired", by: "guns", aim: "hull", shots: 4, hits: 2, lost: 22 } as const;
    const one = { ...guns, by: "chaser", shots: 1, hits: 1 } as const;
    expect(
      lines(
        { ...guns, who: 0, at: 1, felled: 1 },
        { ...guns, who: 1, at: 0, felled: 2 },
        { ...one, who: 0, at: 1 },
        { ...one, who: 1, at: 0, lost: 0.2 },
        { what: "sank", who: 0 },
      ),
    ).toEqual([
      "2 of your 4 gun shots go into the hull. It is 22% worse for it. They are down one hand.",
      "2 of the Civil Apology's 4 gun shots go into your hull: 22% worse. You have lost 2 hands.",
      "Your one shot from the chaser goes into the hull. It is 22% worse for it.",
      "The Civil Apology's one shot from the chaser goes into your hull: 1% worse.",
      "The ship goes down.",
    ]);
  });

  it("names the weapon when everything misses, too", () => {
    const fired = { what: "fired", aim: "rig", hits: 0, lost: 0 } as const;
    expect(
      lines(
        { ...fired, who: 0, at: 1, by: "guns", shots: 4 },
        { ...fired, who: 0, at: 1, by: "chaser", shots: 1 },
        { ...fired, who: 1, at: 0, by: "guns", shots: 2 },
        { ...fired, who: 1, at: 0, by: "chaser", shots: 1 },
        { ...fired, who: 0, at: 1, shots: 1 },
      ),
    ).toEqual([
      "You fire 4 gun shots. They all miss.",
      "You fire one shot from the chaser. It misses.",
      "The Civil Apology fires 2 gun shots, and misses.",
      "The Civil Apology fires one shot from the chaser, and misses.",
      "You fire one musket shot. It misses.",
    ]);
  });

  it("says who is gone at the end of the sentence they went in", () => {
    const felled = { what: "fired", who: 1, at: 0, aim: "crew", shots: 9, hits: 4 } as const;
    const scene = having({ ...felled, lost: 1 }, { what: "lost", names: ["Ada Marrow"] }, step(1));
    expect(logLines(scene).map((l) => l.text)).toEqual([
      "Round 1",
      "The Civil Apology turns its muskets on the crew. You have lost one hand. Ada Marrow is gone.",
      "The Civil Apology comes on one length.",
    ]);
    const both = having(
      { ...felled, lost: 3 },
      { what: "lost", names: ["Ada Marrow", "Hob Pell"] },
    );
    expect(happened(both)?.text).toContain("3 hands. Ada Marrow and Hob Pell are gone.");
    expect(both.fighters[0]?.hands).toBe(1); // counted once
    expect(fallenIn(both)).toEqual(["Ada Marrow", "Hob Pell"]);
    expect(flashOf(both, both.log.at(-1))).toEqual({ over: 0, text: "Ada Marrow and Hob Pell" });
  });

  it("puts your losses first in a boarding, whoever started it", () => {
    const boarded = { what: "boarded", won: false, lost: 2, felled: 1 } as const;
    expect(lines({ ...boarded, who: 0, at: 1 })[0]).toContain(
      "You lose 2 hands; they lose one hand",
    );
    expect(lines({ ...boarded, who: 1, at: 0 })[0]).toContain(
      "You lose one hand; they lose 2 hands",
    );
  });

  it("keeps the same key for a line as it grows", () => {
    const keys = (...notes: BattleNote[]) => logLines(having(...notes)).map((l) => l.key);
    expect(keys(step(0), step(0))).toEqual(keys(step(0)));
  });

  it("has the last thing that happened, and whose doing it was", () => {
    expect(happened(having({ what: "round", round: 1 }))).toBeNull();
    const last = happened(having(step(0), { what: "braced", who: 1 }, { what: "round", round: 2 }));
    expect(last).toMatchObject({
      side: "them",
      text: "The crew of the Civil Apology gets down behind the rail.",
    });
  });

  it("speaks of an engine where there is one, and of sails where there are some", () => {
    const shot = { what: "fired", aim: "rig", shots: 3, hits: 1 } as const;
    const mend = { what: "mended", part: "rig", by: 9 } as const;
    const told = (yours: DriveId, theirs: DriveId, note: BattleNote) => {
      const scene = having(note);
      Object.assign(scene.fighters[0] as object, { drive: yours });
      Object.assign(scene.fighters[1] as object, { drive: theirs });
      return [logLines(scene).at(-1)?.text, flashOf(scene, note)?.text].join(" ");
    };
    for (const lost of [0, 7]) {
      // It goes by the ship that is hit, and for mending by the ship that is mended.
      const [at, by] = [
        { ...shot, lost, who: 0, at: 1 } as const,
        { ...shot, lost, who: 1, at: 0 } as const,
      ];
      expect(told("sail", "steam", at)).toMatch(/engine/);
      expect(told("sail", "steam", at)).not.toMatch(/sails/);
      expect(told("sail", "steam", by)).toMatch(/sails/);
      expect(told("solar", "sail", at)).toMatch(/sails/);
      expect(told("solar", "sail", by)).toMatch(/engine/);
      expect(told("solar", "sail", by)).not.toMatch(/sails/);
    }
    for (const who of [0, 1]) {
      expect(told("diesel", "diesel", { ...mend, who })).toMatch(/engine/);
      expect(told("sail", "sail", { ...mend, who })).toMatch(/sails/);
    }
  });

  it("shows damage over the ship that took it", () => {
    const scene = having();
    const fired = { what: "fired", who: 0, at: 1, aim: "rig", shots: 3, hits: 1, lost: 7 } as const;
    expect(flashOf(scene, fired)).toEqual({ over: 1, text: "sails −7%" });
    expect(flashOf(scene, { ...fired, hits: 0 })?.text).toBe("missed");
    expect(flashOf(scene, { what: "mended", who: 0, part: "hull", by: 9 })).toMatchObject({
      over: 0,
    });
    // Not "+0%", nor more digits than anybody wants.
    expect(flashOf(scene, { what: "mended", who: 0, part: "hull", by: 0.4 })?.text).toBe("mended");
    expect(flashOf(scene, { what: "mended", who: 0, part: "hull", by: 9.7 })?.text).toBe("+9%");
    expect(flashOf(scene, step(0))).toBeNull();
    const holed = { ...fired, by: "guns", aim: "hull", lost: 12 } as const;
    expect(flashOf(scene, holed)?.text).toBe("hull −12%");
    expect(flashOf(scene, { ...holed, felled: 2 })?.text).toBe("hull −12%, −2 hands");
    expect(flashOf(scene, { what: "sank", who: 1 })).toEqual({ over: 1, text: "goes down" });
  });
});
