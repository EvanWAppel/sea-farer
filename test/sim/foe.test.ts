import { describe, expect, it } from "vitest";
import { FIELD, FOE } from "../../src/content/battle";
import { fight, reachOf, shotOdds } from "../../src/sim/battle";
import { chooseAct } from "../../src/sim/foe";
import { between, type Facing, hexDistance, isAbeam } from "../../src/sim/hex";
import type { Ship } from "../../src/sim/sailing";
import type { Battle, BattleAct, Fighter, Game } from "../../src/sim/state";
import { hex, meetAtSea, type Post, setBattle } from "../helpers/battle";
import { crowd } from "../helpers/company";
import { below } from "../helpers/hub";

/** A position with the computer (fighter 1) to move, on open water with the wind blowing east. */
function position(
  you: Post & { ship?: Partial<Ship> },
  them: Post & { ship?: Partial<Ship> },
  more: Partial<Battle> = {},
): Game {
  const game = meetAtSea(you.ship, them.ship);
  setBattle(game, you, them, { turn: 1, ...more });
  return game;
}
const me = (game: Game) => game.battle?.fighters[1] as Fighter;

/** Everything the computer does in one turn, by letting it move for both and stopping at the end. */
function turnOf(game: Game): BattleAct[] {
  const acts: BattleAct[] = [];
  for (;;) {
    const act = chooseAct(game, 1);
    acts.push(act);
    if (act.do === "end" || acts.length > FOE.acts) return acts;
    // The rules take acts for whoever's turn it is, whichever side that is.
    const events = fight(game, act);
    expect(events.filter((e) => e.type === "refused")).toEqual([]);
    if (game.battle?.stage !== "fight" || me(game).out) return acts;
  }
}
const did = (acts: BattleAct[], what: BattleAct["do"]) => acts.find((a) => a.do === what);

describe("the opponent", () => {
  it("passes up a clear shot on orders to hold fire", () => {
    const game = crowd(
      [{ fighter: { at: hex(-1, 2) } }],
      [
        {
          fighter: { at: hex(0, 0), facing: 0, moves: 0 },
          ship: { kind: "cutter", hands: 8, gear: ["guns", "muskets"] },
        },
      ],
      { fighter: { at: hex(-2, 0) } },
      { turn: 2 },
    );
    expect(chooseAct(game, 2).do).toBe("fire");
    fight(game, { do: "aim", target: "hold" });
    expect(chooseAct(game, 2).do).not.toBe("fire");
  });
  it("boards when that will win it", () => {
    const game = position(
      { at: hex(0, 0), facing: 1, ship: { hands: 1 } },
      { at: hex(2, 0), facing: 3, ship: { hands: 5 } },
    );
    expect(did(turnOf(game), "board")).toEqual({ do: "board", at: 0 });
  });

  it("doesn't board a crew that would throw it back", () => {
    const game = position(
      { at: hex(0, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(1, 0), facing: 1, ship: { hands: 3 } },
    );
    expect(did(turnOf(game), "board")).toBeUndefined();
  });

  it("turns its side to fire", () => {
    const game = position(
      { at: hex(0, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(3, 0), facing: 3, ship: { hands: 5 } },
    );
    const before = shotOdds(game, 1, 0, "crew")?.shots as number;
    const acts = turnOf(game);
    const fire = did(acts, "fire");
    expect(fire).toBeDefined();
    const sailed = acts.indexOf(fire as BattleAct);
    expect(sailed).toBeGreaterThan(0);
    const fired = game.battle?.log.find((n) => n.what === "fired");
    expect(fired).toMatchObject({ shots: 5 });
    expect(before).toBeLessThan(5);
  });

  it("closes when it is out of range", () => {
    const game = position({ at: hex(-7, 0), facing: 1 }, { at: hex(5, -2), facing: 2 });
    const before = hexDistance(me(game).at, hex(-7, 0));
    turnOf(game);
    expect(hexDistance(me(game).at, hex(-7, 0))).toBeLessThan(before);
  });

  it("doesn't end a turn with its bow in the wind for nothing", () => {
    for (const [q, r] of [
      [4, 0],
      [4, -3],
      [1, 4],
    ] as const)
      for (const facing of [0, 1, 2, 3, 4, 5] as Facing[]) {
        const game = position({ at: hex(-3, 0), facing: 1 }, { at: hex(q, r), facing });
        turnOf(game);
        expect(between(me(game).facing, 3)).not.toBe(0);
      }
  });

  it("braces when it is shot at and can't shoot back", () => {
    const game = position(
      { at: hex(0, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(4, 0), facing: 0, ship: { hands: 4, gear: [] } },
    );
    Object.assign(me(game), { moves: 0 });
    expect(chooseAct(game, 1)).toEqual({ do: "brace" });
  });

  it("mends sails in ribbons when it means to run and can't yet", () => {
    const game = position(
      { at: hex(-FIELD.radius, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(1, 0), facing: 0, ship: { hands: 2, rig: 5, gear: [] } },
    );
    Object.assign(me(game), { began: 5, moves: 1, most: 1 });
    expect(did(turnOf(game), "mend")).toEqual({ do: "mend", part: "rig" });
  });

  it("runs for the nearest way out when it is losing badly", () => {
    const beaten = { hands: 1, gear: ["muskets" as const] };
    const game = position(
      { at: hex(0, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(FIELD.radius - 5, 0), facing: 0, ship: beaten },
    );
    me(game).began = 4;
    turnOf(game);
    expect(me(game).at).toEqual(hex(FIELD.radius - 1, 0));
    Object.assign(me(game), { moves: 4, acted: false });
    expect(turnOf(game).at(-1)).toEqual({ do: "flee" });
    expect(game.battle).toBeNull();
  });

  it("finds its way out around land", () => {
    const wall = [-2, -1, 0, 1, 2].map((r) => hex(FIELD.radius - 2, r));
    const game = position(
      { at: hex(-2, 0), facing: 1, ship: { hands: 5 } },
      { at: hex(FIELD.radius - 3, 0), facing: 0, ship: { hands: 1 } },
      { land: wall },
    );
    me(game).began = 4;
    for (let i = 0; i < 8 && game.battle; i++) {
      Object.assign(me(game), { moves: 4, acted: false });
      turnOf(game);
    }
    expect(game.battle).toBeNull();
  });

  it("goes round a ship that has struck, instead of waiting behind it for ever", () => {
    const hulk = (q: number, r: number) => ({
      ship: { kind: "skiff" as const, hands: 0 },
      fighter: { at: hex(q, r), facing: 2 as const, out: "struck" as const },
    });
    const guns: Ship["gear"] = ["muskets", "guns", "guns", "guns"];
    const game = below(
      [{ ship: { kind: "sloop", hands: 6, rig: 50 }, fighter: { at: hex(-2, 0), facing: 0 } }],
      [hulk(6, -7), hulk(5, -6)],
      {
        ship: { kind: "frigate", hands: 44, gear: guns },
        fighter: { at: hex(7, -8), facing: 2, moves: 2, most: 2 },
      },
      { round: 60, wind: { to: 4, strength: 0.72 } },
    );
    expect(chooseAct(game, 0).do).toBe("sail");
  });

  it("runs from an equal if it is a trader, and stands if it is a pirate", () => {
    const start = () =>
      position({ at: hex(-3, 0), facing: 1 }, { at: hex(FIELD.radius, 0), facing: 0 });
    const pirate = start();
    expect(did(turnOf(pirate), "flee")).toBeUndefined();
    const trader = start();
    Object.assign(trader.boats[0] as object, { kind: "trader" });
    expect(chooseAct(trader, 1)).toEqual({ do: "flee" });
  });

  it("aims at the sails of a ship that is getting away", () => {
    const game = position(
      { at: hex(7, 0), facing: 0, ship: { hands: 1 } },
      { at: hex(0, 0), facing: 0, ship: { hands: 5 } },
    );
    expect(did(turnOf(game), "fire")).toMatchObject({ aim: "rig" });
  });

  it("always ends its turn, soon, and only ever asks for what is allowed", () => {
    for (let q = -4; q <= 4; q += 2)
      for (const facing of [0, 2, 4] as Facing[]) {
        const game = position({ at: hex(q, 3), facing: 1 }, { at: hex(0, 0), facing });
        expect(turnOf(game).length).toBeLessThanOrEqual(6);
      }
  });

  it("thinks without touching anything, and thinks the same twice", () => {
    const game = position({ at: hex(0, 0), facing: 1 }, { at: hex(3, 0), facing: 3 });
    const before = structuredClone(game);
    const act = chooseAct(game, 1);
    expect(chooseAct(game, 1)).toEqual(act);
    expect(game).toEqual(before);
  });

  it("can play the player's side as well", () => {
    const game = position(
      { at: hex(0, 0), facing: 3, ship: { hands: 5 } },
      { at: hex(1, 0), facing: 1, ship: { hands: 1 } },
      { turn: 0 },
    );
    Object.assign(game.battle?.fighters[0] as object, { moves: 0 });
    expect(chooseAct(game, 0)).toEqual({ do: "board", at: 1 });
    // Sideways to them, from wherever it goes to fire.
    const far = position(
      { at: hex(0, 0), facing: 3, ship: { hands: 5 } },
      { at: hex(3, 0), facing: 1, ship: { hands: 5 } },
      { turn: 0 },
    );
    const sail = chooseAct(far, 0);
    if (sail.do !== "sail") throw new Error("it stayed put");
    const place = reachOf(far, 0).find((r) => r.path.join() === sail.path.join());
    expect(place && isAbeam(place.at, place.facing, hex(3, 0))).toBe(true);
  });
});

describe("the opponent with more to choose from", () => {
  const cutter = (gear: Ship["gear"], more: Partial<Ship> = {}): Partial<Ship> => ({
    kind: "cutter",
    hands: 10,
    gear,
    ...more,
  });
  const fired = (acts: BattleAct[]) => did(acts, "fire");

  it("turns its side to fire its guns, into the hull", () => {
    for (const facing of [0, 2, 3, 5] as Facing[]) {
      const game = position(
        { at: hex(0, 0), facing: 1, ship: cutter(["muskets"]) },
        { at: hex(4, 0), facing, ship: cutter(["guns", "guns"]) },
      );
      expect(fired(turnOf(game))).toEqual({ do: "fire", at: 0, aim: "ship" });
      expect(isAbeam(me(game).at, me(game).facing, hex(0, 0))).toBe(true);
    }
  });

  it("stops with its side to them, near enough to hit something and no nearer", () => {
    const there = hex(3, -1);
    const game = position(
      { at: there, facing: 1, ship: cutter(["muskets"]) },
      { at: hex(-6, 2), facing: 0, ship: cutter(["guns", "guns"]) },
    );
    for (let i = 0; i < 5; i++) {
      Object.assign(me(game), { moves: 4, acted: true });
      turnOf(game);
      if (i < 2) continue;
      expect(isAbeam(me(game).at, me(game).facing, there)).toBe(true);
      expect(hexDistance(me(game).at, there)).toBe(FOE.broadside);
    }
  });

  it("gets down when guns could reach it, and not when there are none", () => {
    const facing = (theirs: Ship["gear"]) => {
      const game = position(
        { at: hex(-4, 0), facing: 1, ship: cutter(theirs) },
        { at: hex(2, 0), facing: 0, ship: cutter(["muskets"]) },
      );
      return turnOf(game);
    };
    expect(did(facing(["guns", "guns"]), "brace")).toBeDefined();
    expect(did(facing([]), "brace")).toBeUndefined();
  });

  it("fires at hull and crew together, whichever is nearer to giving out", () => {
    const against = (theirs: Partial<Ship>) => {
      const game = position(
        { at: hex(0, 0), facing: 1, ship: cutter(["muskets"], theirs) },
        { at: hex(3, 0), facing: 1, ship: cutter(["muskets", "guns"]) },
      );
      const battle = game.battle;
      turnOf(game);
      return battle?.log.filter((n) => n.what === "fired").map((n) => n.aim);
    };
    expect(against({ hull: 15 })).toEqual(["crew", "hull"]);
    expect(against({ hands: 5 })).toEqual(["crew", "hull"]);
  });

  it("uses a bow chaser on somebody it can't get its side to, or its muskets near", () => {
    const game = position(
      { at: hex(-7, 0), facing: 3, ship: cutter(["muskets"], { hands: 3 }) },
      { at: hex(0, 0), facing: 3, ship: cutter(["muskets", "chaser"]) },
    );
    Object.assign(me(game), { moves: 0 });
    expect(chooseAct(game, 1)).toMatchObject({ do: "fire" });
    expect(fight(game, chooseAct(game, 1))).toContainEqual(
      expect.objectContaining({ note: expect.objectContaining({ what: "fired", by: "chaser" }) }),
    );
  });

  it("mends its hull when it is about to go down, and not when nobody can hurt it", () => {
    const holed = (theirs: Ship["gear"]) =>
      position(
        { at: hex(-7, 0), facing: 1, ship: cutter(theirs) },
        { at: hex(6, 0), facing: 0, ship: cutter(["muskets"], { hull: 12 }) },
      );
    const sinking = holed(["guns", "guns"]);
    Object.assign(me(sinking), { moves: 0 });
    expect(chooseAct(sinking, 1)).toEqual({ do: "mend", part: "hull" });
    const safe = holed(["muskets"]);
    Object.assign(me(safe), { moves: 0 });
    expect(chooseAct(safe, 1)).not.toMatchObject({ do: "mend" });
  });

  it("boards from where its grapnels reach", () => {
    const game = position(
      { at: hex(0, 0), facing: 1, ship: cutter(["muskets"], { hands: 4 }) },
      { at: hex(2, 0), facing: 1, ship: cutter(["muskets", "grapnels"]) },
    );
    Object.assign(me(game), { moves: 0 });
    expect(chooseAct(game, 1)).toEqual({ do: "board", at: 0 });
    Object.assign(game.boats[0]?.ship as object, { gear: ["muskets"] });
    expect(chooseAct(game, 1)).not.toMatchObject({ do: "board" });
  });

  it("gets away from grapnels before it runs", () => {
    const edge = FIELD.radius;
    const game = position(
      { at: hex(edge - 1, 0), facing: 1, ship: cutter(["muskets", "grapnels"]) },
      { at: hex(edge, 0), facing: 0, ship: cutter(["muskets"], { hands: 3 }) },
    );
    expect(did(turnOf(game), "flee")).toBeUndefined();
    for (let i = 0; i < 4 && game.battle; i++) {
      Object.assign(me(game), { moves: 4, acted: false });
      turnOf(game);
    }
    expect(game.battle).toBeNull();
  });
});
