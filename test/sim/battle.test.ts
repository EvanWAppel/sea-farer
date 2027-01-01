import { describe, expect, it } from "vitest";
import {
  BOARD,
  BRACE,
  FIELD,
  LOG,
  MEND,
  MOVE,
  MUSKETS,
  STRIKE,
  WRECKAGE,
} from "../../src/content/battle";
import { TRAFFIC } from "../../src/content/boats";
import { DRIVE_IDS } from "../../src/content/drives";
import { HULLS } from "../../src/content/hulls";
import { LEVELS } from "../../src/content/levels";
import { HULL, RIG } from "../../src/content/tuning";
import {
  aheadCost,
  boardOdds,
  canFlee,
  fight,
  movesFor,
  placesFor,
  reachOf,
  shotOdds,
  spoilsRoom,
  startBattle,
  takeSpoils,
} from "../../src/sim/battle";
import { capacity, cargoWeight, noGoods } from "../../src/sim/cargo";
import { newGame, step } from "../../src/sim/game";
import { dist } from "../../src/sim/geometry";
import {
  ahead,
  FACINGS,
  type Facing,
  type Hex,
  hexDistance,
  hexKey,
  sameHex,
} from "../../src/sim/hex";
import { next, pick, type Rng, seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Battle, BattleAct, Boat, Fighter, Game, GameEvent, Step } from "../../src/sim/state";
import { ticksIn } from "../../src/sim/state";
import { strengthOf } from "../../src/sim/strength";
import { addBoat, fighterFor, hex, meetAtSea, setBattle } from "../helpers/battle";
import { command } from "../helpers/captains";
import { noPowers, ofType } from "../helpers/game";
import { luckyRng } from "../helpers/rng";

const copy = <T>(value: T): T => structuredClone(value);
const at = (game: Game, who: number) => game.battle?.fighters[who] as Fighter;
const foe = (game: Game) => {
  const boat = game.boats[0];
  if (!boat) throw new Error("no boat");
  return boat;
};
const notes = (events: GameEvent[]) => ofType(events, "battle").map((e) => e.note);
const why = (events: GameEvent[]) => ofType(events, "refused")[0]?.why;
const how = (events: GameEvent[]) => ofType(events, "battle-over")[0]?.how;

type Pose = Pick<Fighter, "at" | "facing">;
const posesOf = (game: Game): Pose[] =>
  (game.battle?.fighters ?? []).map(({ at: place, facing }) => ({ at: place, facing }));

/** Follow the notes, as the page does, changing the poses it was given. */
function playBack(poses: Pose[], events: GameEvent[]): void {
  for (const note of notes(events)) {
    if (note.what === "turned") (poses[note.who] as Pose).facing = note.facing;
    if (note.what !== "moved" && note.what !== "drifted") continue;
    expect(note.from).toEqual(poses[note.who]?.at);
    (poses[note.who] as Pose).at = note.to;
  }
}

/** Two ships a few hexes apart, both broadside on, with the wind blowing east. */
function facingOff(mine = {}, theirs = {}, apart = 2): Game {
  const game = meetAtSea(mine, theirs);
  setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(apart, 0), facing: 1 });
  return game;
}

describe("starting a fight", () => {
  it("puts both ships on a map, facing as they were, and ends the meeting", () => {
    const game = meetAtSea({ heading: Math.PI / 3 }, { heading: -Math.PI / 3 });
    game.meeting = { boat: 1, by: "you", toll: null, talked: false, demanded: false };
    const events = startBattle(game, 1, "you");
    expect(events[0]).toMatchObject({ type: "battle-joined", boat: 1, first: "you" });
    const [joined] = ofType(events, "battle-joined");
    expect(joined?.start).toEqual({ ...game.battle, log: [] });
    const [boat] = game.boats as [Boat];
    expect(joined?.ships).toEqual([
      { ship: game.ship, boat: null },
      { ship: boat.ship, boat: { name: boat.name, kind: boat.kind } },
    ]);
    expect(notes(events)).toEqual([{ what: "round", round: 1 }]);
    expect(game.meeting).toBeNull();
    expect(game.battle?.stage).toBe("fight");
    expect(at(game, 0)).toMatchObject({ side: "you", boat: null, facing: 1, began: 3 });
    expect(at(game, 1)).toMatchObject({ side: "them", boat: 1, facing: 5, out: null });
    expect(hexDistance(at(game, 0).at, at(game, 1).at)).toBe(FIELD.apart);
    expect(at(game, 0).moves).toBe(movesFor(game, at(game, 0)));
  });

  it("lets the other side go first, all at once, and then it is the player's turn", () => {
    const game = meetAtSea();
    const events = startBattle(game, 1, "them");
    expect(notes(events).some((n) => "who" in n && n.who === 1)).toBe(true);
    expect(game.battle?.turn).toBe(0);
    expect(game.battle?.round).toBe(1);
    expect(at(game, 0)).toMatchObject({ acted: false, braced: false });
  });

  it("says where everybody started, so that every move since can be played back", () => {
    for (let seed = 0; seed < 5; seed++) {
      const game = meetAtSea({ heading: seed });
      const events = startBattle(game, 1, "them");
      const [joined] = ofType(events, "battle-joined");
      const poses = (joined?.start.fighters ?? []).map(({ at: place, facing }) => ({
        at: place,
        facing,
      }));
      expect(events[0]).toBe(joined);
      expect(hexDistance((poses[0] as Fighter).at, (poses[1] as Fighter).at)).toBe(FIELD.apart);
      playBack(poses, events);
      if (game.battle) expect(poses).toEqual(posesOf(game));
    }
  });

  it("hands over copies, which nothing that happens afterwards can change", () => {
    let hurt = 0;
    for (let seed = 0; seed < 12; seed++) {
      const game = meetAtSea({ heading: seed }, { kind: "cutter", hands: 10, heading: seed + 2 });
      const before = structuredClone(game.ship);
      const [joined] = ofType(startBattle(game, 1, "them"), "battle-joined");
      if (game.ship.rig < before.rig || game.ship.hands < before.hands) hurt++;
      const { hull, rig, hands } = before;
      expect(joined?.ships[0]?.ship).toMatchObject({ hull, rig, hands });
      expect(joined?.start).toMatchObject({ round: 1, stage: "fight", log: [] });
      const [mine] = joined?.ships ?? [];
      expect(mine?.ship.hold).not.toBe(game.ship.hold);
      expect(mine?.ship.gear).not.toBe(game.ship.gear);
    }
    expect(hurt).toBeGreaterThan(0);
  });

  it("finds whoever goes second already braced", () => {
    const game = meetAtSea();
    startBattle(game, 1, "you");
    expect(at(game, 0).braced).toBe(false);
    expect(at(game, 1).braced).toBe(true);
  });

  it("weighs anchor and stops work, so nothing is left running", () => {
    const game = meetAtSea({ anchored: true, sail: 2, speed: 40 });
    game.work = { site: 0, progress: 0.5 };
    startBattle(game, 1, "you");
    expect(game.work).toBeNull();
    expect(game.ship).toMatchObject({ anchored: false, sail: 0, speed: 0 });
  });
});

describe("movement in a turn", () => {
  it("follows the hull, the rig, the hands and the wind, and is never less than one", () => {
    const game = facingOff();
    const battle = game.battle as NonNullable<Game["battle"]>;
    const moves = (rig: number, hands: number, strength: number, kind: "skiff" | "cutter") => {
      Object.assign(game.ship, { rig, hands, kind });
      battle.wind.strength = strength;
      return movesFor(game, at(game, 0));
    };
    expect(moves(100, 3, 1, "skiff")).toBe(HULLS.skiff.moves);
    expect(moves(50, 3, 1, "skiff")).toBeLessThan(HULLS.skiff.moves);
    expect(moves(100, 3, 0.6, "skiff")).toBeLessThan(HULLS.skiff.moves);
    expect(moves(100, 1, 1, "cutter")).toBeLessThan(HULLS.cutter.moves);
    expect(moves(0, 1, 0.6, "cutter")).toBe(1);
  });

  it("costs one to turn, one to run or reach, two close to the wind", () => {
    // Blowing east: facing 0 runs before it, 3 is dead into it.
    const cost = (facing: Facing, path: Step[]) => {
      const game = facingOff({}, {}, 5);
      at(game, 0).facing = facing;
      expect(why(fight(game, { do: "sail", path }))).toBeUndefined();
      return 4 - at(game, 0).moves;
    };
    expect(cost(0, ["port"])).toBe(1);
    expect(cost(0, ["starboard", "starboard"])).toBe(2);
    expect(cost(0, ["ahead"])).toBe(1);
    expect(cost(1, ["ahead"])).toBe(1);
    expect(cost(5, ["ahead"])).toBe(1);
    expect(cost(2, ["ahead"])).toBe(2);
    expect(cost(4, ["ahead"])).toBe(2);
  });

  it("can't be sailed into the wind, only rowed: one hex, for the whole turn", () => {
    const game = facingOff();
    at(game, 0).facing = 3;
    fight(game, { do: "sail", path: ["ahead"] });
    expect(at(game, 0)).toMatchObject({ at: hex(-1, 0), moves: 0 });

    const turnedFirst = facingOff();
    at(turnedFirst, 0).facing = 2;
    expect(why(fight(turnedFirst, { do: "sail", path: ["starboard", "ahead"] }))).toBe("too-far");
    expect(at(turnedFirst, 0)).toMatchObject({ at: hex(0, 0), facing: 2, moves: 4 });
  });

  describe("with an engine", () => {
    const ENGINES = DRIVE_IDS.filter((id) => id !== "sail");
    const RUNNING = { charge: 1, hold: noGoods({ coal: 9, oil: 9, provisions: 9 }) };
    /** The moves it has in a turn in this wind, for the player's ship or the other one. */
    const moves = (mine: Partial<Ship>, theirs: Partial<Ship>, who: number, strength: number) => {
      const game = facingOff(mine, theirs);
      Object.assign(game.battle as Battle, { wind: { to: 0, strength } });
      return movesFor(game, at(game, who));
    };

    it.each(ENGINES)("goes ahead for one on any heading, whoever's it is: %s", (drive) => {
      for (const facing of FACINGS) {
        const game = facingOff({ drive, ...RUNNING }, { drive }, 5);
        const battle = game.battle as Battle;
        for (const who of [0, 1]) {
          expect(aheadCost(battle, facing, { drive })).toBe(MOVE.engine);
          Object.assign(at(game, who), { facing });
          const next = ahead(at(game, who).at, facing);
          const there = placesFor(game, who, at(game, who)).find(
            (p) => p.facing === facing && hexKey(p.at) === hexKey(next),
          );
          expect(there?.cost).toBe(MOVE.engine);
        }
      }
    });

    it.each(ENGINES)("has as many moves in any wind as a sail has in a good one: %s", (drive) => {
      const best = HULLS.skiff.moves;
      for (const strength of [0.3, 0.6, 1]) {
        expect(moves({ drive, ...RUNNING }, {}, 0, strength)).toBe(best);
        expect(moves({}, { drive }, 1, strength)).toBe(best);
      }
      expect(moves({ drive, ...RUNNING, rig: 30 }, {}, 0, 1)).toBeLessThan(best);
    });

    it.each(["steam", "diesel", "solar"] as const)(
      "is rowed once there is nothing to run on, on any heading, and is never stuck: %s",
      (drive) => {
        for (const facing of FACINGS) {
          const game = facingOff({ drive, charge: 0, fire: 0, hold: noGoods() }, {}, 5);
          expect(movesFor(game, at(game, 0))).toBe(1);
          Object.assign(at(game, 0), { facing, moves: 1, most: 1 });
          expect(why(fight(game, { do: "sail", path: ["ahead"] }))).toBeUndefined();
          expect(at(game, 0).at).toEqual(ahead(hex(0, 0), facing));
        }
        // Nobody else has any fuel to be out of.
        expect(moves({}, { drive, charge: 0, fire: 0 }, 1, 1)).toBe(HULLS.skiff.moves);
      },
    );

    it("leaves the edge into the wind for what a hex takes", () => {
      const game = facingOff({ drive: "steam", ...RUNNING }, {}, 5);
      Object.assign(at(game, 0), {
        at: hex(-FIELD.radius, 0),
        facing: 3,
        moves: MOVE.engine,
        most: 4,
      });
      expect(canFlee(game, 0)).toBe(true);
      game.ship.drive = "sail";
      expect(canFlee(game, 0)).toBe(false);
    });
  });

  it("lets a ship with a single move row in any direction, so nobody is trapped", () => {
    for (const facing of FACINGS) {
      const game = facingOff({}, {}, 5);
      Object.assign(at(game, 0), { facing, moves: 1, most: 1 });
      expect(why(fight(game, { do: "sail", path: ["ahead"] }))).toBeUndefined();
      expect(at(game, 0).at).toEqual(ahead(hex(0, 0), facing));
    }
  });

  it("stops at land, at other ships and at the edge", () => {
    const sail = (change: (game: Game) => void) => {
      const game = facingOff({}, {}, 1);
      at(game, 0).facing = 0;
      change(game);
      return why(fight(game, { do: "sail", path: ["ahead"] }));
    };
    expect(sail(() => {})).toBe("too-far");
    expect(sail((g) => Object.assign(at(g, 1), { at: hex(3, 0) }))).toBeUndefined();
    expect(
      sail((g) => {
        at(g, 1).at = hex(3, 0);
        g.battle?.land.push(hex(1, 0));
      }),
    ).toBe("too-far");
    expect(sail((g) => Object.assign(at(g, 0), { at: hex(FIELD.radius, 0) }))).toBe("too-far");
  });

  it("can be split around the action", () => {
    const game = facingOff({}, {}, 3);
    at(game, 0).facing = 0;
    expect(why(fight(game, { do: "sail", path: ["ahead"] }))).toBeUndefined();
    expect(why(fight(game, { do: "fire", at: 1, aim: "rig" }))).toBeUndefined();
    expect(why(fight(game, { do: "sail", path: ["port"] }))).toBeUndefined();
    expect(at(game, 0)).toMatchObject({ at: hex(1, 0), facing: 5, moves: 2, acted: true });
  });
});

describe("what is in reach", () => {
  const awkward = () => {
    const game = facingOff({}, {}, 2);
    game.battle?.land.push(hex(0, 1), hex(1, -1));
    return game;
  };

  it("is exactly what can be sailed, at the least cost", () => {
    const game = awkward();
    const best = new Map<string, number>();
    const steps: Step[] = ["ahead", "port", "starboard"];
    const paths: Step[][] = [[]];
    for (const path of paths) {
      const trial = copy(game);
      if (path.length > 0 && why(fight(trial, { do: "sail", path }))) continue;
      const { at: to, facing, moves } = at(trial, 0);
      const key = `${to.q},${to.r},${facing}`;
      best.set(key, Math.min(best.get(key) ?? 99, 4 - moves));
      if (path.length < 4) paths.push(...steps.map((s) => [...path, s]));
    }
    const reach = reachOf(game, 0);
    const found = new Map(reach.map((r) => [`${r.at.q},${r.at.r},${r.facing}`, r.cost]));
    expect(found).toEqual(best);
    expect(reach).toHaveLength(best.size);
    expect(reach[0]).toMatchObject({ at: hex(0, 0), cost: 0, path: [] });
  });

  it("comes with a path that gets there for that cost, and the same one every time", () => {
    const game = awkward();
    expect(reachOf(copy(game), 0)).toEqual(reachOf(game, 0));
    for (const place of reachOf(game, 0)) {
      const trial = copy(game);
      fight(trial, { do: "sail", path: place.path });
      expect(at(trial, 0)).toMatchObject({
        at: place.at,
        facing: place.facing,
        moves: 4 - place.cost,
      });
    }
  });
});

describe("firing", () => {
  it("needs muskets, range and a clear view", () => {
    expect(shotOdds(facingOff({ gear: [] }), 0, 1, "crew")).toBeNull();
    expect(why(fight(facingOff({ gear: [] }), { do: "fire", at: 1, aim: "crew" }))).toBe("unarmed");
    expect(shotOdds(facingOff({}, {}, MUSKETS.range), 0, 1, "crew")).not.toBeNull();
    const far = facingOff({}, {}, MUSKETS.range + 1);
    expect(shotOdds(far, 0, 1, "crew")).toBeNull();
    expect(why(fight(far, { do: "fire", at: 1, aim: "crew" }))).toBe("too-far");
    const hidden = facingOff({}, {}, 3);
    hidden.battle?.land.push(hex(1, 0));
    expect(shotOdds(hidden, 0, 1, "crew")).toBeNull();
  });

  it("sees past land when the line runs along its edge, unless there is land on both sides", () => {
    const game = facingOff();
    at(game, 1).at = hex(1, 1);
    game.battle?.land.push(hex(1, 0));
    expect(shotOdds(game, 0, 1, "crew")).not.toBeNull();
    game.battle?.land.push(hex(0, 1));
    expect(shotOdds(game, 0, 1, "crew")).toBeNull();
  });

  it("uses every hand to the side and only some past the bow or stern", () => {
    const game = facingOff({ hands: 5 });
    expect(shotOdds(game, 0, 1, "crew")?.shots).toBe(5);
    at(game, 0).facing = 0;
    expect(shotOdds(game, 0, 1, "crew")?.shots).toBe(Math.floor(5 * MUSKETS.ends));
    at(game, 0).facing = 3;
    expect(shotOdds(game, 0, 1, "crew")?.shots).toBe(Math.floor(5 * MUSKETS.ends));
    // Asked about somewhere else, it answers for there.
    const from = { at: hex(1, 0), facing: 1 as Facing };
    expect(shotOdds(game, 0, 1, "crew", from)?.shots).toBe(5);
  });

  it("is better near, downwind and at a crew that isn't braced", () => {
    const chance = (apart: number, change = (_: Game) => {}) => {
      const game = facingOff({}, {}, apart);
      change(game);
      return shotOdds(game, 0, 1, "crew")?.chance as number;
    };
    expect(chance(1)).toBeCloseTo((MUSKETS.chance[0] as number) + MUSKETS.smoke);
    expect(chance(3)).toBeLessThan(chance(2));
    const upwind = chance(2, (g) => Object.assign(g.battle?.wind as object, { to: 3 }));
    expect(chance(2) - upwind).toBeCloseTo(2 * MUSKETS.smoke);
    const braced = chance(2, (g) => Object.assign(at(g, 1), { braced: true }));
    expect(braced).toBeCloseTo(chance(2) * BRACE.shelter);
  });

  it.each([
    ["crew", { hands: 5 }, { hands: 5 }],
    ["crew", { hands: 5 }, { hands: 2 }],
    ["rig", { hands: 5 }, { rig: 100 }],
    ["rig", { hands: 5 }, { rig: 45 }],
    ["rig", { hands: 5 }, { rig: 100, kind: "cutter" }],
  ] as const)("does to the %s what the odds say: %j at %j", (aim, mine, theirs) => {
    const game = facingOff(mine, theirs, 1);
    const odds = shotOdds(game, 0, 1, aim);
    if (!odds) throw new Error("no shot");
    const start = { ...foe(game).ship };
    const tries = 3000;
    let hits = 0;
    let lost = 0;
    for (let i = 0; i < tries; i++) {
      Object.assign(foe(game).ship, start);
      // Winning this over and over would teach them something.
      game.ship.xp = 0;
      Object.assign(at(game, 1), { out: null });
      Object.assign(game.battle as object, { stage: "fight" });
      at(game, 0).acted = false;
      const fired = notes(fight(game, { do: "fire", at: 1, aim })).find((n) => n.what === "fired");
      if (fired?.what !== "fired") throw new Error("it didn't fire");
      expect(fired.shots).toBe(odds.shots);
      const took =
        aim === "crew" ? start.hands - foe(game).ship.hands : start.rig - foe(game).ship.rig;
      expect(fired.lost).toBeCloseTo(took);
      hits += fired.hits;
      lost += took;
    }
    expect(hits / tries / odds.shots).toBeCloseTo(odds.chance, 1);
    expect(Math.abs(lost / tries / odds.expect - 1)).toBeLessThan(0.08);
  });

  it("tears up a big hull's sails less", () => {
    const at1 = (kind: "skiff" | "cutter") =>
      shotOdds(facingOff({ hands: 1 }, { kind }), 0, 1, "rig")?.expect as number;
    expect(at1("skiff") / at1("cutter")).toBeCloseTo(HULLS.cutter.tough);
  });

  it("is one action a turn, at an enemy still fighting", () => {
    const game = facingOff();
    expect(why(fight(game, { do: "fire", at: 0, aim: "crew" }))).toBe("not-now");
    fight(game, { do: "brace" });
    for (const act of [
      { do: "fire", at: 1, aim: "rig" },
      { do: "brace" },
      { do: "mend", part: "rig" },
      { do: "board", at: 1 },
      { do: "flee" },
    ] as BattleAct[])
      expect(why(fight(game, act))).toBe("not-now");
  });
});

describe("mending", () => {
  it("does more with more hands, less on a bigger hull, and only so much", () => {
    const mend = (ship: object, part: "hull" | "rig" = "rig") => {
      const game = facingOff(ship);
      const events = fight(game, { do: "mend", part });
      return why(events) ?? game.ship[part];
    };
    expect(mend({ rig: 20, hands: 3 })).toBe(20 + 3 * MEND.perHand.rig);
    expect(mend({ hull: 20, hands: 3 }, "hull")).toBe(20 + 3 * MEND.perHand.hull);
    expect(mend({ rig: 20, hands: 3, kind: "cutter" })).toBeCloseTo(
      20 + (3 * MEND.perHand.rig) / HULLS.cutter.tough,
    );
    expect(mend({ rig: MEND.upTo - 1 })).toBe(MEND.upTo);
    expect(mend({ rig: MEND.upTo })).toBe("not-now");
  });
});

describe("boarding", () => {
  it("needs to be alongside", () => {
    expect(boardOdds(facingOff({}, {}, 2), 0, 1)).toBeNull();
    expect(why(fight(facingOff({}, {}, 2), { do: "board", at: 1 }))).toBe("too-far");
    expect(boardOdds(facingOff({}, {}, 1), 0, 1)).toBeGreaterThan(0);
  });

  it("goes by hands, arms and whether they are braced", () => {
    const odds = (mine = {}, theirs = {}, braced = false) => {
      const game = facingOff(mine, theirs, 1);
      at(game, 1).braced = braced;
      return boardOdds(game, 0, 1) as number;
    };
    expect(odds()).toBeCloseTo(1 / (1 + BOARD.climb ** BOARD.curve));
    expect(odds({ hands: 5 })).toBeGreaterThan(odds());
    expect(odds({ gear: [] })).toBeLessThan(odds());
    expect(odds({}, { gear: [] })).toBeGreaterThan(odds());
    expect(odds({}, {}, true)).toBeLessThan(odds());
  });

  it("works as often as the odds say, and costs both sides hands either way", () => {
    const tries = 4000;
    const start = facingOff({ hands: 5 }, { hands: 4 }, 1);
    const odds = boardOdds(start, 0, 1) as number;
    let won = 0;
    const lost = { won: 0, beaten: 0 };
    for (let i = 0; i < tries; i++) {
      const game = i === 0 ? start : { ...start, ship: { ...start.ship, hands: 5 } };
      const boat = foe(start);
      game.boats = [{ ...boat, ship: { ...boat.ship, hands: 4 } }];
      game.battle = copy(game.battle);
      Object.assign(at(game, 1), { out: null });
      Object.assign(at(game, 0), { acted: false });
      Object.assign(game.battle as object, { stage: "fight" });
      const note = notes(fight(game, { do: "board", at: 1 }))[0];
      if (note?.what !== "boarded") throw new Error("nobody boarded");
      expect(game.ship.hands).toBe(5 - note.lost);
      expect(foe(game).ship.hands).toBe(4 - note.felled);
      if (note.won) {
        won++;
        lost.won += note.lost;
        expect(at(game, 1).out).toBe("struck");
        expect(game.battle?.stage).toBe("spoils");
      } else lost.beaten += note.lost;
    }
    expect(Math.abs(won / tries - odds)).toBeLessThan(0.03);
    expect(lost.won / won / 5).toBeCloseTo(BOARD.winner, 1);
    expect(lost.beaten / (tries - won) / 5).toBeCloseTo(BOARD.loser, 1);
  });
});

const allLow = (n: number) =>
  luckyRng((rng) => Array.from({ length: n }, () => next(rng)).every((v) => v < 0.2));

describe("giving up", () => {
  it("is what a crew cut down far enough does, and that is a win", () => {
    const game = facingOff({ hands: 1 }, { hands: 3, kind: "cutter" }, 1);
    at(game, 1).began = 10;
    game.rng = allLow(2);
    const events = fight(game, { do: "fire", at: 1, aim: "crew" });
    expect(foe(game).ship.hands).toBe(10 * STRIKE.hands);
    expect(notes(events).at(-1)).toEqual({ what: "struck", who: 1 });
    expect(how(events)).toBe("won");
    expect(game.battle?.stage).toBe("spoils");
    expect(why(fight(game, { do: "end" }))).toBe("not-now");
  });

  it("earns experience, and more for beating somebody who began stronger", () => {
    const beaten = (began: number) => {
      const game = facingOff({ hands: 1 }, { hands: 3, kind: "cutter" }, 1);
      at(game, 1).began = began;
      game.rng = allLow(2);
      const had = game.xp;
      const events = fight(game, { do: "fire", at: 1, aim: "crew" });
      expect(how(events)).toBe("won");
      const { ship } = foe(game);
      const strength = strengthOf({ ...ship, hands: began, hull: HULL.max, rig: RIG.max });
      expect(game.xp - had).toBeCloseTo(LEVELS.earns.won + LEVELS.earns.wonBy * strength, 6);
      // Nothing more for what is done with them afterwards.
      const won = game.xp;
      takeSpoils(game, "release", {});
      expect(game.xp).toBe(won);
      return won - had;
    };
    expect(beaten(20)).toBeGreaterThan(beaten(10));
    expect(beaten(10)).toBeGreaterThan(LEVELS.earns.won);
  });

  it("is never done for the player, who goes on with one hand left", () => {
    let thrownBack = 0;
    for (let s = 0; s < 40; s++) {
      const game = facingOff({ hands: 2 }, { hands: 5 }, 1);
      at(game, 0).began = 10;
      game.rng = { s };
      const events = fight(game, { do: "board", at: 1 });
      if (game.battle?.stage !== "fight" || game.ship.hands !== 1) continue;
      thrownBack++;
      expect(how(events)).toBeUndefined();
      expect(at(game, 0).out).toBeNull();
    }
    expect(thrownBack).toBeGreaterThan(5);
  });

  it("costs the player the ship when nobody is left, and the victor sails on", () => {
    // The computer has every reason to shoot at one hand from alongside.
    const game = facingOff({ hands: 1 }, { hands: 5 }, 1);
    let events: GameEvent[] = [];
    for (let i = 0; i < 20 && game.battle; i++) events = fight(game, { do: "end" });
    expect(how(events)).toBe("lost");
    expect(game.losses).toBe(1);
    expect(game.battle).toBeNull();
    expect(game.ship.gear).toEqual([]);
    expect(foe(game).shy).toBe(game.tick + ticksIn(TRAFFIC.shy));
  });
});

describe("boarding with next to nobody", () => {
  it("leaves somebody standing on the side that won", () => {
    let won = 0;
    for (let s = 0; s < 200; s++) {
      const game = facingOff({ hands: 1 }, { hands: 1, gear: [] }, 1);
      game.rng = { s };
      const [note] = notes(fight(game, { do: "board", at: 1 }));
      if (note?.what !== "boarded" || !note.won) continue;
      won++;
      expect(game.ship.hands).toBe(1);
    }
    expect(won).toBeGreaterThan(20);
  });

  it("can cost the other side so many, even in throwing it back, that they give up", () => {
    let gaveUp = 0;
    for (let s = 0; s < 200; s++) {
      const game = facingOff({ hands: 5 }, { hands: 3 }, 1);
      at(game, 1).began = 10;
      game.rng = { s };
      const events = fight(game, { do: "board", at: 1 });
      const [note] = notes(events);
      if (note?.what !== "boarded" || note.won || foe(game).ship.hands > 2) continue;
      gaveUp++;
      expect(how(events)).toBe("won");
    }
    expect(gaveUp).toBeGreaterThan(3);
  });
});

describe("leaving over the edge", () => {
  const atTheEdge = (more: Partial<Fighter> = {}) => {
    const game = facingOff({}, {}, 5);
    Object.assign(at(game, 0), { at: hex(-FIELD.radius, 0), facing: 3, ...more });
    return game;
  };

  it("takes the movement a hex takes, or a whole turn at the oars against the wind", () => {
    // The wind blows east, so this ship is pointing straight into it.
    const against = atTheEdge({ moves: 2, most: 4 });
    expect(canFlee(against, 0)).toBe(false);
    expect(why(fight(against, { do: "flee" }))).toBe("not-now");
    expect(canFlee(atTheEdge({ moves: 4, most: 4 }), 0)).toBe(true);
    const across = atTheEdge({ moves: 1, most: 4 });
    Object.assign(across.battle as object, { wind: { to: 3, strength: 1 } });
    expect(canFlee(across, 0)).toBe(true);
    // A crawling ship has fewer moves in all than a hex takes, and can still be rowed out.
    const slow = (moves: number) => {
      const game = atTheEdge({ moves, most: 1 });
      const facing = game.battle?.fighters[0]?.facing as Facing;
      const to = FACINGS.find((f) => {
        const cost = aheadCost(
          { ...game.battle, wind: { to: f, strength: 1 } } as Battle,
          facing,
          game.ship,
        );
        return cost !== null && cost > 1;
      });
      if (to === undefined) throw new Error("every hex takes one move");
      Object.assign(game.battle as Battle, { wind: { to, strength: 1 } });
      return canFlee(game, 0);
    };
    expect([slow(1), slow(0)]).toEqual([true, false]);
  });

  it("takes the edge, the right heading, a move and the action", () => {
    const can = (more: Partial<Fighter>) => {
      const game = atTheEdge(more);
      const { battle } = game;
      return battle && canFlee(game, 0);
    };
    expect(can({})).toBe(true);
    expect(can({ facing: 0 })).toBe(false);
    expect(can({ at: hex(-FIELD.radius + 1, 0) })).toBe(false);
    expect(can({ moves: 0 })).toBe(false);
    expect(can({ acted: true })).toBe(false);
    expect(why(fight(atTheEdge({ facing: 0 }), { do: "flee" }))).toBe("not-now");
  });

  it("ends the fight with real sea between the ships", () => {
    const game = atTheEdge();
    const had = game.xp;
    const events = fight(game, { do: "flee" });
    expect(notes(events)).toEqual([{ what: "fled", who: 0 }]);
    expect(how(events)).toBe("fled");
    // Running away earns nothing, and nobody is told of a level for it.
    expect(game.xp).toBe(had);
    expect(ofType(events, "level")).toEqual([]);
    expect(game.battle).toBeNull();
    expect(dist(game.ship, foe(game).ship)).toBeGreaterThanOrEqual(FIELD.part - 1);
    expect(foe(game).shy).toBe(game.tick + ticksIn(TRAFFIC.shy));
    expect(game.ship).toMatchObject({ sail: 0, anchored: false, aground: null });
  });

  it("is open to the other side too", () => {
    const game = facingOff({ hands: 5 }, { hands: 1 }, 5);
    Object.assign(at(game, 1), { at: hex(FIELD.radius, 0), facing: 0, began: 5 });
    foe(game).ship.hands = 1;
    foe(game).kind = "trader";
    const had = game.xp;
    const events = fight(game, { do: "end" });
    expect(how(events)).toBe("they-fled");
    // Seeing somebody off teaches nobody anything.
    expect(game.xp).toBe(had);
    expect(game.battle).toBeNull();
    expect(dist(game.ship, foe(game).ship)).toBeGreaterThanOrEqual(FIELD.part - 1);
  });
});

describe("the turn", () => {
  it("passes to the other side and back in one go, with a new round", () => {
    const game = facingOff({}, {}, 5);
    fight(game, { do: "brace" });
    fight(game, { do: "sail", path: ["port"] });
    const events = fight(game, { do: "end" });
    expect(notes(events).at(-1)).toEqual({ what: "round", round: 2 });
    expect(game.battle).toMatchObject({ turn: 0, round: 2 });
    const { moves, most, acted, braced } = at(game, 0);
    expect({ moves, acted, braced }).toEqual({ moves: most, acted: false, braced: false });
  });

  it("keeps a brace up through the enemy's turn", () => {
    const game = facingOff({}, {}, 5);
    fight(game, { do: "brace" });
    const fired = shotOdds(game, 1, 0, "crew") as { chance: number };
    at(game, 0).braced = false;
    const open = shotOdds(game, 1, 0, "crew") as { chance: number };
    expect(fired.chance).toBeCloseTo(open.chance * BRACE.shelter);
  });

  it("refuses orders when there is no fight", () => {
    expect(why(fight(meetAtSea(), { do: "end" }))).toBe("not-now");
  });

  it("keeps the newest of what happened, in order", () => {
    const game = facingOff({}, {}, 5);
    const told = [];
    for (let i = 0; i < 40 && game.battle?.stage === "fight"; i++) {
      told.push(...notes(fight(game, { do: "sail", path: ["port", "port", "starboard"] })));
      const events = fight(game, { do: "end" });
      told.push(...notes(events));
      if (game.battle) expect(game.battle.log).toEqual(told.slice(-LOG));
    }
    expect(told.length).toBeGreaterThan(LOG);
  });
});

describe("the current", () => {
  it("moves every ship one hex each so many rounds, even bow to stern", () => {
    for (const to of [0, 3] as Facing[]) {
      const game = facingOff({}, {}, 1);
      // The one alongside is beaten, and lies there. The one it came with is too far off to matter.
      const far = addBoat(game, { gear: [] });
      game.battle?.fighters.splice(
        1,
        0,
        fighterFor(game, far, { at: hex(0, FIELD.radius - 1), facing: 1 }),
      );
      at(game, 2).out = "struck";
      Object.assign(game.battle as object, { drift: { to, every: 2 } });
      const drifted = () =>
        notes(fight(game, { do: "end" })).flatMap((n) =>
          n.what === "drifted" && n.who !== 1 ? [[n.who, n.to]] : [],
        );
      expect(drifted()).toEqual([]);
      const moved = [
        [0, ahead(hex(0, 0), to)],
        [2, ahead(hex(1, 0), to)],
      ];
      expect(drifted().toSorted()).toEqual(moved);
    }
  });

  it("doesn't carry a ship ashore, onto another or off the map, or do anything else to it", () => {
    const game = facingOff({}, { gear: [] }, 5);
    Object.assign(game.battle as object, { drift: { to: 3, every: 1 }, land: [hex(-1, 0)] });
    const before = copy(game.ship);
    const drifted = notes(fight(game, { do: "end" })).filter((n) => n.what === "drifted");
    expect(at(game, 0).at).toEqual(hex(0, 0));
    expect(drifted.every((n) => n.who === 1)).toBe(true);
    expect(game.ship).toEqual(before);
    at(game, 0).at = hex(-FIELD.radius, 0);
    fight(game, { do: "end" });
    if (game.battle) expect(at(game, 0).at).toEqual(hex(-FIELD.radius, 0));
  });
});

describe("the end of a fight", () => {
  it("leaves the boat in no hurry", () => {
    const game = facingOff({}, {}, 5);
    foe(game).mood = "chasing";
    Object.assign(at(game, 0), { at: hex(-FIELD.radius, 0), facing: 3 });
    expect(how(fight(game, { do: "flee" }))).toBe("fled");
    expect(foe(game).mood).toBe("sailing");
  });
});

describe("the beaten ship", () => {
  function beat(mine = {}, theirs = {}): Game {
    const game = facingOff(
      { hands: 4, ...mine },
      { kind: "cutter", hands: 1, hold: noGoods({ ore: 6, glow: 2 }), ...theirs },
      1,
    );
    at(game, 1).out = "struck";
    Object.assign(game.battle as object, { stage: "spoils" });
    return game;
  }

  it("sinks, and leaves what floats, as far as there is room", () => {
    const game = beat();
    expect(takeSpoils(game, "sink", {})).toEqual([{ type: "spoils", choose: "sink", boat: 1 }]);
    for (const [good, n] of WRECKAGE.cutter) {
      const fits = game.ship.hold[good];
      expect(fits).toBeLessThanOrEqual(n);
    }
    expect(game.ship.hold.salvage).toBe(4);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(capacity(game));
    expect(game.boats).toEqual([]);
    expect(game.battle).toBeNull();
    expect(game.coin).toBe(10);

    const full = beat({ hold: noGoods({ provisions: 55 }) });
    takeSpoils(full, "sink", {});
    expect(full.ship.hold.salvage).toBe(1);
    expect(cargoWeight(full.ship)).toBeLessThanOrEqual(capacity(full));
  });

  it("can take fuel into an empty bunker with a full hold, but never a ninth unit", () => {
    const game = beat(
      { drive: "steam", hold: noGoods({ provisions: 58 }) },
      { hold: noGoods({ timber: 6, coal: 3 }) },
    );
    expect(takeSpoils(game, "loot", { timber: 6, coal: 3 })).toMatchObject([
      { type: "refused", why: "hold-full" },
    ]);
    expect(takeSpoils(game, "loot", { timber: 5, coal: 3 })).toMatchObject([{ type: "spoils" }]);
    expect(game.ship.hold).toMatchObject({ provisions: 58, timber: 5, coal: 3 });
  });

  it("gives up its coin and what is chosen from its hold, and sails off", () => {
    const game = beat();
    takeSpoils(game, "loot", { glow: 2, ore: 1 });
    expect(game.coin).toBe(35);
    expect(foe(game).coin).toBe(0);
    expect(game.ship.hold).toMatchObject({ glow: 2, ore: 1 });
    expect(foe(game).ship.hold).toMatchObject({ glow: 0, ore: 5 });
    expect(dist(game.ship, foe(game).ship)).toBeGreaterThanOrEqual(FIELD.part - 1);
    expect(foe(game).shy).toBeGreaterThan(game.tick);
    expect(game.battle).toBeNull();
  });

  it("is let go with everything it had", () => {
    const game = beat({}, { hands: 0 });
    const before = copy(foe(game));
    takeSpoils(game, "release", {});
    expect(foe(game)).toMatchObject({ coin: before.coin, ship: { hold: before.ship.hold } });
    expect(foe(game).ship.hands).toBe(1);
    expect(game.coin).toBe(10);
  });

  it("the ship comes with whatever coin was aboard", () => {
    const game = beat({}, {});
    const had = game.coin;
    foe(game).coin = 23;
    takeSpoils(game, "commandeer", {});
    expect(game.coin).toBe(had + 23);
  });

  it("lets a level one player command a captured brig with an engine", () => {
    const game = beat({ hands: 4 }, { kind: "brig", drive: "diesel" });
    game.xp = 0;
    game.ship.departure = 4;
    takeSpoils(game, "commandeer", {});
    expect(game.ship).toMatchObject({ kind: "brig", drive: "diesel", departure: 4 });
  });

  it("can be taken, with the crew, the muskets and what fits", () => {
    const game = beat(
      { hold: noGoods({ timber: 10 }), gear: ["muskets", "sails"], hands: 4, meal: 0.5 },
      { gear: ["hold"], hull: 60, rig: 20 },
    );
    game.trades = [{ id: "gull", until: 99_999_999, to: null }];
    const { x, y } = game.ship;
    takeSpoils(game, "commandeer", { timber: 8 });
    expect(game.ship).toMatchObject({ kind: "cutter", hands: 4, hull: 60, rig: 20, meal: 0.5 });
    expect(game.ship.gear.toSorted()).toEqual(["hold", "muskets"]);
    expect(game.ship.hold).toMatchObject({ timber: 8, ore: 6, glow: 2 });
    expect(game.boats).toEqual([]);
    expect(game.trades).toHaveLength(1);
    expect(dist(game.ship, { x, y })).toBeLessThan(1);
    expect(game.ship).toMatchObject({ sail: 0, anchored: false, aground: null });
    expect(step(game, []).filter((e) => e.type === "aground")).toEqual([]);
  });

  it("brings hunger and strange trades along", () => {
    const game = beat(
      { hungry: true, meal: 0.9, hold: noGoods({ ore: 15 }) },
      { hungry: false, meal: 0, hold: noGoods() },
    );
    game.trades = [{ id: "debt", until: null, to: null }];
    const extra = capacity(game) - HULLS.skiff.hold;
    expect(extra).not.toBe(0);
    expect(spoilsRoom(game, "commandeer")).toBe(HULLS.cutter.hold + extra);
    takeSpoils(game, "commandeer", {});
    expect(game.ship).toMatchObject({ hungry: true, meal: 0.9 });
  });

  it("hands over whole things, and doesn't take any", () => {
    const game = beat();
    const before = copy(game);
    for (const glow of [-1, 0.5, Number.NaN])
      expect(why(takeSpoils(game, "loot", { glow }))).toBe("not-now");
    expect(game).toEqual(before);
  });

  it("only takes as many hands as it has room for", () => {
    const game = beat({ kind: "cutter", hands: 9 }, { kind: "skiff" });
    takeSpoils(game, "commandeer", {});
    expect(game.ship).toMatchObject({ kind: "skiff", hands: HULLS.skiff.maxHands });
  });

  it("can't be asked for more than it has, or than there is room for", () => {
    const game = beat({ hold: noGoods({ provisions: 56 }) });
    const before = copy(game);
    expect(spoilsRoom(game, "loot")).toBe(2);
    expect(spoilsRoom(game, "commandeer")).toBe(HULLS.cutter.hold - 20);
    expect(spoilsRoom(game, "sink")).toBe(0);
    expect(why(takeSpoils(game, "loot", { glow: 3 }))).toBe("short");
    expect(why(takeSpoils(game, "loot", { ore: 1 }))).toBe("hold-full");
    expect(why(takeSpoils(game, "release", { glow: 1 }))).toBe("hold-full");
    expect(why(takeSpoils(game, "commandeer", { provisions: 57 }))).toBe("short");
    expect(game).toEqual(before);
    expect(why(takeSpoils(game, "loot", { glow: 2 }))).toBeUndefined();
  });

  it("is dealt with only once it is beaten", () => {
    expect(why(takeSpoils(facingOff(), "sink", {}))).toBe("not-now");
  });
});

describe("near a coast", () => {
  it("leaves the player afloat and clear of it, whichever ship they leave in", () => {
    const game = meetAtSea({ hands: 4 }, { kind: "cutter" });
    const home = game.world.islands[0];
    if (!home) throw new Error("no island");
    Object.assign(home, { x: 3060, y: 0, coast: home.coast.map(() => 50), reach: 50 });
    Object.assign(game.ship, { x: 2998, aground: home.id });
    setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(1, 0), facing: 1 });
    at(game, 1).out = "struck";
    Object.assign(game.battle as object, { stage: "spoils" });
    takeSpoils(game, "commandeer", {});
    const events = Array.from({ length: 30 }, () => step(game, [])).flat();
    expect(events.filter((e) => e.type === "aground")).toEqual([]);
  });
});

describe("more than one a side", () => {
  /** Two of theirs, and a boat on the player's side. */
  function crowd(): Game {
    const game = facingOff({ hands: 5 }, { hands: 2 }, 1);
    const second = addBoat(game, { hands: 2 });
    const friend = addBoat(game, { hands: 5 }, "patrol");
    friend.captain = command(game, { hands: 5 }).id;
    game.battle?.fighters.push(fighterFor(game, second, { at: hex(-1, 0), facing: 1 }));
    game.battle?.fighters.push({
      ...fighterFor(game, friend, { at: hex(-2, 0), facing: 1 }),
      side: "you",
    });
    return game;
  }

  it("gives each ship on the player's side a turn before the enemy", () => {
    const game = crowd();
    expect(notes(fight(game, { do: "end" }))).toMatchObject([
      { what: "fired", who: 0, at: 1, aim: "crew", shots: 5 },
    ]);
    expect(game.battle?.turn).toBe(3);
    const events = fight(game, { do: "end" });
    expect(notes(events).at(-1)).toEqual({ what: "round", round: 2 });
  });

  it("doesn't let a ship fire on its own side", () => {
    expect(why(fight(crowd(), { do: "fire", at: 3, aim: "crew" }))).toBe("not-now");
  });

  it("is won when the last of them is beaten, and each is dealt with in turn", () => {
    const game = crowd();
    at(game, 2).out = "struck";
    foe(game).ship.hands = 1;
    at(game, 1).began = 5;
    game.rng = luckyRng((rng) => next(rng) < 0.2);
    // Any hit on a crew of one is the end of it; keep trying until there is one.
    let events: GameEvent[] = [];
    for (let i = 0; i < 50 && how(events) === undefined; i++) {
      at(game, 0).acted = false;
      events = fight(game, { do: "fire", at: 1, aim: "crew" });
    }
    expect(how(events)).toBe("won");
    Object.assign(game.battle as object, { turn: 3 });
    takeSpoils(game, "sink", {});
    expect(game.battle).toMatchObject({ stage: "spoils", turn: 0 });
    takeSpoils(game, "loot", {});
    expect(game.battle).toBeNull();
    expect(game.boats.map((b) => b.id)).toEqual([2, 3]);
  });
});

type Mood = "leaving" | "angry" | undefined;

/** Anything the player could legally do now, at random, or with something in mind. */
function anyAct(game: Game, rng: Rng, mood?: Mood): BattleAct {
  const battle = game.battle as NonNullable<Game["battle"]>;
  const me = at(game, battle.turn);
  if (canFlee(game, battle.turn) && next(rng) < 0.5) return { do: "flee" };
  const out = (r: { at: Hex; facing: Facing }) =>
    hexDistance(ahead(r.at, r.facing), hex(0, 0)) + hexDistance(r.at, hex(0, 0));
  const acts: BattleAct[] = [{ do: "end" }];
  const places = reachOf(game, battle.turn).filter((r) => r.path.length > 0);
  if (places.length > 0)
    acts.push(...[0, 1].map(() => ({ do: "sail", path: pick(rng, places).path }) as const));
  if (mood === "leaving") {
    const best = places.toSorted((a, b) => out(b) - out(a))[0];
    return best && out(best) > out(me) ? { do: "sail", path: best.path } : { do: "end" };
  }
  if (!me.acted) {
    acts.push({ do: "brace" });
    for (const part of ["hull", "rig"] as const)
      if (game.ship[part] < MEND.upTo) acts.push({ do: "mend", part });
    for (const aim of ["crew", "rig"] as const)
      if (shotOdds(game, battle.turn, 1, aim)) acts.push({ do: "fire", at: 1, aim });
    if (boardOdds(game, battle.turn, 1) !== null) acts.push({ do: "board", at: 1 });
  }
  const prey = at(game, 1).at;
  const near = (r: { at: Hex }) => hexDistance(r.at, prey);
  const closer = places.toSorted((a, b) => near(a) - near(b))[0];
  if (mood === "angry" && closer && near(closer) < near(me) && near(me) > 2)
    return { do: "sail", path: closer.path };
  const violence = acts.filter((a) => a.do === "fire" || a.do === "board");
  return pick(rng, mood === "angry" && violence.length > 0 ? violence : acts);
}

describe("any legal play", () => {
  const planet = newGame("random play");
  noPowers(planet);

  /** A fight off a random island, between two random ships. */
  function anyFight(seed: number): { game: Game; rng: Rng } {
    const rng = seedRng(`legal ${seed}`);
    const island = pick(rng, planet.world.islands);
    // Only the islands nearby, to keep copies of the game small.
    const islands = planet.world.islands.filter(
      (i) => i.id === planet.home || dist(i, island) < 1500,
    );
    const ports = planet.world.ports.filter((p) => islands.some((i) => i.id === p.island));
    const world = { ...planet.world, islands, ports, sites: [], landmarks: [] };
    const lit = planet.neon.islands.filter((id) => islands.some((i) => i.id === id));
    const neon = { ...planet.neon, islands: lit };
    const dice = seedRng(`dice ${seed}`);
    const game: Game = { ...planet, world, neon, rng: dice, boats: [], nextBoat: 1 };
    const place = { x: island.x + island.reach + 60, y: island.y };
    const ship = () => {
      const kind = pick(rng, ["skiff", "cutter"] as const);
      const { maxHands } = HULLS[kind];
      return {
        kind,
        hands: 1 + Math.floor(next(rng) * maxHands),
        hull: 1 + next(rng) * 99,
        rig: next(rng) * 100,
        gear: next(rng) < 0.7 ? ["muskets" as const] : [],
        heading: next(rng) * 6 - 3,
      };
    };
    game.ship = { ...copy(planet.ship), ...place, ...ship() };
    addBoat(
      game,
      { ...place, y: place.y + 150, ...ship() },
      pick(rng, ["trader", "pirate"] as const),
    );
    return { game, rng };
  }

  const sound = (game: Game) => {
    const saved = writeSave(game);
    expect(writeSave(parseSave(saved))).toBe(saved);
    for (const ship of [game.ship, ...game.boats.map((b) => b.ship)]) {
      expect(ship.hands).toBeGreaterThanOrEqual(0);
      expect(ship.hands).toBeLessThanOrEqual(HULLS[ship.kind].maxHands);
      expect(Number.isInteger(ship.hands)).toBe(true);
      for (const part of ["hull", "rig"] as const) {
        expect(ship[part]).toBeGreaterThanOrEqual(0);
        expect(ship[part]).toBeLessThanOrEqual(100);
      }
    }
    const { battle } = game;
    if (!battle) return;
    const afloat = battle.fighters.filter((f) => f.out !== "fled").map((f) => f.at);
    for (const [i, place] of afloat.entries()) {
      expect(battle.land.some((h: Hex) => sameHex(h, place))).toBe(false);
      expect(afloat.findIndex((h) => sameHex(h, place))).toBe(i);
    }
  };

  const conditions = (game: Game) =>
    [game.ship, ...game.boats.map((b) => b.ship)].map(({ hull, rig, hands }) => ({
      hull,
      rig,
      hands,
    }));

  /** What the notes say the ships should have come to. */
  function told(from: ReturnType<typeof conditions>, events: GameEvent[]) {
    const ships = from as [(typeof from)[number], (typeof from)[number]];
    for (const n of notes(events)) {
      if (n.what === "mended") (ships[n.who] as (typeof from)[number])[n.part] += n.by;
      if (n.what === "fired")
        (ships[n.at] as (typeof from)[number])[n.aim === "crew" ? "hands" : "rig"] -= n.lost;
      if (n.what !== "boarded") continue;
      (ships[n.who] as (typeof from)[number]).hands -= n.lost;
      (ships[n.at] as (typeof from)[number]).hands -= n.felled;
    }
    return ships;
  }

  it("never throws, is never refused, and keeps every number in bounds", () => {
    const ends = new Set<string>();
    const moods: Mood[] = [undefined, "leaving", "angry"];
    for (let seed = 0; seed < 24; seed++) {
      const { game, rng } = anyFight(seed);
      // Random play seldom wins, so give it a crew that can, and somebody who will stand and fight.
      if (moods[seed % 3] === "angry") {
        const fit = { kind: "cutter", rig: 100, hull: 100, gear: ["muskets"] };
        Object.assign(game.ship, fit, { hands: 10 });
        Object.assign(foe(game), { kind: "pirate" });
        Object.assign(foe(game).ship, structuredClone(fit), { hands: 6 });
      }
      let events = startBattle(game, 1, next(rng) < 0.5 ? "you" : "them");
      sound(game);
      for (let i = 0; i < 400 && game.battle?.stage === "fight"; i++) {
        const poses = posesOf(game);
        const before = conditions(game);
        events = fight(game, anyAct(game, rng, moods[seed % 3]));
        if (game.battle) {
          playBack(poses, events);
          expect(poses).toEqual(posesOf(game));
          expect(conditions(game)).toEqual(told(before, events));
        }
        expect(why(events)).toBeUndefined();
        sound(game);
      }
      ends.add(how(events) ?? "unfinished");
      if (game.battle?.stage === "spoils") {
        takeSpoils(game, pick(rng, ["sink", "loot", "release", "commandeer"] as const), {});
        sound(game);
        expect(game.battle).toBeNull();
      }
    }
    expect(ends).toEqual(new Set(["won", "lost", "fled", "they-fled"]));
  });

  it("goes on exactly the same after a trip through a file", () => {
    for (let seed = 0; seed < 10; seed++) {
      const { game, rng } = anyFight(seed);
      startBattle(game, 1, "them");
      let saved = parseSave(writeSave(game));
      for (let i = 0; i < 40 && game.battle?.stage === "fight"; i++) {
        const act = anyAct(game, rng);
        expect(fight(saved, act)).toEqual(fight(game, act));
        expect(saved).toEqual(game);
        saved = parseSave(writeSave(saved));
      }
    }
  });
});
