import { describe, expect, it } from "vitest";
import {
  aimedAt,
  battleOf,
  boardOdds,
  fight,
  fighterAt,
  shotOdds,
  volleyDamage,
  volleyFor,
} from "../../src/sim/battle";
import { parseSave, writeSave } from "../../src/sim/save";
import type { BattleAct, Game, GameEvent } from "../../src/sim/state";
import { crowd, type Entry } from "../helpers/company";
import { battleGame } from "../helpers/saves";

const broadside: Entry = {
  ship: { gear: ["muskets", "guns"] },
  fighter: { at: { q: 0, r: 0 }, facing: 0 },
};
const beside: Entry = { fighter: { at: { q: -1, r: 2 } } };
const shots = (events: GameEvent[], who = 0) =>
  events.flatMap((e) =>
    e.type === "battle" && e.note.what === "fired" && e.note.who === who ? [e.note] : [],
  );
const end = (game: Game) => fight(game, { do: "end" });

describe("one volley", () => {
  it("fires at the only enemy in arc even with another close enough to board", () => {
    const game = crowd([{ fighter: { at: { q: 1, r: 0 } } }, beside], [], {
      ...broadside,
      ship: { gear: ["guns"] },
    });
    expect(fighterAt(battleOf(game), 0).enemy).toBeUndefined();
    expect(boardOdds(game, 0, 1)).not.toBeNull();
    expect(volleyFor(game, 0, 1, "ship")).toHaveLength(0);
    expect(volleyFor(game, 0, 2, "ship")).toHaveLength(1);
    const quiet = structuredClone(game);
    fight(quiet, { do: "aim", target: "hold" });
    expect(aimedAt(quiet, 0)).toBe(1);
    fight(quiet, { do: "aim", target: "ship" });
    expect(aimedAt(quiet, 0)).toBe(2);
    expect(shots(end(game))).toMatchObject([{ at: 2, by: "guns" }]);
  });
  it("turns into range of the side guns and fires them with every musket on ending", () => {
    const game = crowd([{ fighter: { at: { q: 0, r: 2 } } }], [{}], broadside);
    const me = fighterAt(battleOf(game), 0);
    me.facing = 1;
    expect(shotOdds(game, 0, 1, "hull", undefined, "guns")).toBeNull();
    fight(game, { do: "sail", path: ["port"] });
    expect(shots(end(game))).toMatchObject([
      { aim: "crew", shots: 8 },
      { aim: "hull", by: "guns", shots: 2 },
    ]);
    expect(me.acted).toBe(true);
  });
  it("never promises more rig than both weapons can take between them", () => {
    const game = crowd([{ ...beside, ship: { rig: 1 } }], [], broadside);
    const shots = volleyFor(game, 0, 1, "rig");
    const miss = shots.reduce((p, shot) => p * (1 - shot.chance) ** shot.shots, 1);
    expect(volleyDamage(game, 1, shots).rig).toBeCloseTo(1 - miss);
  });
  it("fires early at the rig, chaser and muskets together, then only moves", () => {
    const game = crowd([{ fighter: { at: { q: 3, r: 0 } } }], [{}], {
      ...broadside,
      ship: { gear: ["muskets", "chaser"] },
    });
    expect(shots(fight(game, { do: "fire", at: 1, aim: "rig" }))).toMatchObject([
      { aim: "rig", shots: 4 },
      { aim: "rig", by: "chaser", shots: 1 },
    ]);
    expect(fighterAt(battleOf(game), 0).target).toBe("rig");
    expect(fight(game, { do: "brace" })).toEqual([{ type: "refused", why: "not-now" }]);
    expect(shots(end(game))).toEqual([]);
  });
  it.each<BattleAct>([
    { do: "brace" },
    { do: "mend", part: "hull" },
    { do: "aim", target: "hold" },
    { do: "board", at: 1 },
  ])("doesn't fire after $do", (act) => {
    const game = crowd([{ fighter: { at: { q: 0, r: 1 } } }, {}], [{}], broadside);
    game.ship.hull = 30;
    expect(fight(game, act).some((e) => e.type === "refused")).toBe(false);
    expect(shots(end(game))).toEqual([]);
  });
  it("keeps the aim and the chosen enemy aboard each ship through save and reload", () => {
    const game = crowd(
      [beside, { fighter: { at: { q: 0, r: 3 } } }],
      [{ ship: { gear: ["muskets"] } }],
      broadside,
    );
    fight(game, { do: "aim", at: 2 });
    fight(game, { do: "aim", target: "rig" });
    const saved = parseSave(writeSave(game));
    expect(shots(end(saved))).toMatchObject([
      { aim: "rig", at: 2 },
      { aim: "rig", at: 2 },
    ]);
    expect(fighterAt(battleOf(saved), 3).target).toBe("ship");
    fight(saved, { do: "aim", target: "hold" });
    const again = parseSave(writeSave(saved));
    expect(shots(end(again), 3)).toEqual([]);
    expect(fighterAt(battleOf(again), 0)).toMatchObject({ target: "rig", enemy: 2 });
    expect(fighterAt(battleOf(again), 3).target).toBe("hold");
  });
  it("opens a fight already under way and defaults each ship to the ship", () => {
    const game = battleGame();
    const old = JSON.parse(writeSave(game));
    old.version = 29;
    for (const fighter of old.game.battle.fighters) delete fighter.target;
    const saved = parseSave(JSON.stringify(old));
    expect(saved.battle?.fighters.map((f) => f.target)).toEqual(["ship", "ship", "ship"]);
    expect(shots(end(saved))[0]?.aim).toBe("crew");
    const corrupt = JSON.parse(writeSave(game));
    const me = corrupt.game.battle.fighters[0];
    me.target = "bad";
    expect(() => parseSave(JSON.stringify(corrupt))).toThrow(/fighters/);
    me.target = "ship";
    for (const enemy of [0, corrupt.game.battle.fighters.length]) {
      me.enemy = enemy;
      expect(() => parseSave(JSON.stringify(corrupt))).toThrow(/fighters/);
    }
  });
  it("uses the same volley for the enemy and a captain left to it", () => {
    const armed: Entry = { ship: { gear: ["guns", "muskets"], kind: "cutter", hands: 8 } };
    const game = crowd(
      [{ ...armed, ...beside }],
      [{ ...armed, fighter: { at: { q: -2, r: 0 } } }],
      broadside,
    );
    fight(game, { do: "aim", target: "hold" });
    end(game);
    const events = fight(game, { do: "leave-to-them" });
    expect(shots(events, 2).map((n) => n.aim)).toEqual(["crew", "hull"]);
    const duel = crowd([{ ...armed, ...beside }], [], broadside);
    fight(duel, { do: "aim", target: "hold" });
    expect(shots(end(duel), 1).map((n) => n.aim)).toEqual(["crew", "hull"]);
  });
});
