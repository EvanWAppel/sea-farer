import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOARD,
  BRACE,
  CHASER,
  FIELD,
  GRAPNELS,
  GUNS,
  LOST_WRECKAGE,
  MEND,
  MUSKETS,
  WRECKAGE,
} from "../../src/content/battle";
import { ROLES } from "../../src/content/crew";
import { REFITS } from "../../src/content/drives";
import { FITTINGS } from "../../src/content/fittings";
import type { Gear } from "../../src/content/goods";
import { HULLS } from "../../src/content/hulls";
import { HULL } from "../../src/content/tuning";
import {
  boardOdds,
  canFlee,
  fight,
  mendable,
  movesFor,
  reachOf,
  shotOdds,
  spoilsRoom,
  startBattle,
  takeSpoils,
} from "../../src/sim/battle";
import { capacity, cargoWeight, noGoods } from "../../src/sim/cargo";
import type { Facing } from "../../src/sim/hex";
import { next } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Aim, Fighter, Game, GameEvent, Person, Refusal, Weapon } from "../../src/sim/state";
import { addBoat, fighterFor, hex, meetAtSea, setBattle } from "../helpers/battle";
import { ofType } from "../helpers/game";

// What people and the fleet make of it is tested where they are. Here, only that they are asked.
const asked = vi.hoisted(() => ({
  mourn: [] as [number, number][],
  send: [] as unknown[],
  answer: null as string | null,
}));
vi.mock("../../src/sim/people", async (real) => ({
  ...(await real<object>()),
  mourn: (game: Game, was: number) => {
    asked.mourn.push([was, game.ship.hands]);
    return [{ type: "unpaid" }];
  },
}));
vi.mock("../../src/sim/fleet", async (real) => ({
  ...(await real<object>()),
  sendHome: (_game: Game, boat: unknown): Refusal | null => {
    asked.send.push(boat);
    return asked.answer as Refusal | null;
  },
}));
beforeEach(() => Object.assign(asked, { mourn: [], send: [], answer: null }));

const at = (game: Game, who: number) => game.battle?.fighters[who] as Fighter;
const them = (game: Game) => game.boats[0]?.ship as Ship;
const notes = (events: GameEvent[]) => ofType(events, "battle").map((e) => e.note);
const why = (events: GameEvent[]) => ofType(events, "refused")[0]?.why;
const how = (events: GameEvent[]) => ofType(events, "battle-over")[0]?.how;
const person = (role: Person["role"], trait: Person["trait"] = "noble"): Person => ({
  name: "Ada Pell",
  role,
  trait,
  owed: 0,
});

const CUTTER = { kind: "cutter", hands: 10 } as const;

/** Two cutters, both side on to each other, with the wind blowing east. */
function facingOff(mine: Partial<Ship> = {}, theirs: Partial<Ship> = {}, apart = 2): Game {
  const game = meetAtSea({ ...CUTTER, ...mine }, { ...CUTTER, ...theirs });
  setBattle(game, { at: hex(0, 0), facing: 1 }, { at: hex(apart, 0), facing: 1 });
  return game;
}
const facing = (game: Game, way: Facing) => {
  at(game, 0).facing = way;
  return game;
};
const odds = (game: Game, aim: Aim, by: Weapon) => shotOdds(game, 0, 1, aim, undefined, by);

/** The first shot of the player's to be fired hits. */
const surely = (game: Game) => {
  for (let s = 0; ; s++) {
    if (next({ s }) > 0.3) continue;
    game.rng = { s };
    return game;
  }
};

describe("deck guns", () => {
  const armed = (n = 1, more: Partial<Ship> = {}) => ({
    gear: Array.from({ length: n }, (): Gear => "guns"),
    ...more,
  });

  it("must be fitted, and then muskets needn't be", () => {
    const without = facingOff({ gear: ["muskets"] });
    expect(odds(without, "hull", "guns")).toBeNull();
    expect(why(fight(without, { do: "fire", at: 1, aim: "hull", by: "guns" }))).toBe("unarmed");
    const game = facingOff(armed());
    expect(why(fight(game, { do: "fire", at: 1, aim: "crew" }))).toBe("unarmed");
    expect(why(fight(game, { do: "fire", at: 1, aim: "hull", by: "guns" }))).toBeUndefined();
  });

  it("bear to the sides only, and one hex farther than muskets", () => {
    const shots = (apart: number, way: Facing) =>
      odds(facing(facingOff(armed(), {}, apart), way), "hull", "guns")?.shots ?? 0;
    expect([0, 1, 2, 3, 4, 5].map((f) => shots(3, f as Facing))).toEqual([0, 2, 2, 0, 2, 2]);
    expect(GUNS.range).toBe(6);
    expect(shots(6, 1)).toBe(2);
    expect(shots(7, 1)).toBe(0);
    expect(MUSKETS.range).toBeLessThan(6);
    const hidden = facingOff(armed(), {}, 4);
    hidden.battle?.land.push(hex(2, 0));
    expect(odds(hidden, "hull", "guns")).toBeNull();
    expect(why(fight(hidden, { do: "fire", at: 1, aim: "hull", by: "guns" }))).toBe("too-far");
  });

  it("fire two for each fitting, and fewer if there aren't two hands to each", () => {
    const shots = (n: number, hands: number) =>
      odds(facingOff(armed(n, { hands, kind: "frigate" })), "hull", "guns")?.shots ?? 0;
    expect(shots(1, 40)).toBe(2);
    expect(shots(4, 40)).toBe(8);
    expect(shots(4, 9)).toBe(4);
    expect(shots(4, 1)).toBe(0);
    const alone = facingOff(armed(1, { hands: 1 }));
    expect(why(fight(alone, { do: "fire", at: 1, aim: "hull", by: "guns" }))).toBe("no-hands");
  });

  it("are for hulls and sails, as muskets are for sails and crews", () => {
    const game = facingOff({ gear: ["guns", "muskets"] });
    for (const [aim, by] of [
      ["crew", "guns"],
      ["hull", "muskets"],
    ] as const) {
      expect(odds(game, aim, by)).toBeNull();
      expect(why(fight(game, { do: "fire", at: 1, aim, by }))).toBe("not-now");
    }
    expect(odds(game, "rig", "guns")).not.toBeNull();
  });

  it("are one action, and say in the note what fired", () => {
    const game = facingOff({ gear: ["guns", "muskets"] });
    const [muskets, note] = notes(fight(game, { do: "fire", at: 1, aim: "hull", by: "guns" }));
    expect(muskets).toMatchObject({ what: "fired", aim: "crew" });
    expect(note).toMatchObject({ what: "fired", by: "guns", aim: "hull", shots: 2 });
    expect(why(fight(game, { do: "fire", at: 1, aim: "crew" }))).toBe("not-now");

    const plain = facingOff({ gear: ["guns", "muskets"] });
    const [quiet] = notes(fight(plain, { do: "fire", at: 1, aim: "rig" }));
    expect(quiet).not.toHaveProperty("by");
    const named = facingOff({ gear: ["guns", "muskets"] });
    const [same] = notes(fight(named, { do: "fire", at: 1, aim: "rig", by: "muskets" }));
    expect(same).toEqual(quiet);
  });

  it.each([
    ["hull", "guns", { hull: 100 }],
    ["hull", "guns", { hull: 12 }],
    ["rig", "guns", { rig: 100 }],
    ["rig", "guns", { rig: 100, kind: "brig", gear: ["storm", "strakes"] }],
    ["hull", "guns", { hull: 100, kind: "brig", gear: ["storm", "strakes"] }],
    ["hull", "chaser", { hull: 100 }],
  ] as const)("does to the %s with the %s what the odds say: %j", (aim, by, theirs) => {
    const gear: Gear[] = by === "guns" ? ["guns", "guns"] : ["chaser"];
    const game = facingOff(
      { gear },
      { ...theirs, gear: [...("gear" in theirs ? theirs.gear : [])] },
    );
    if (by === "chaser") facing(game, 0);
    const says = odds(game, aim, by);
    if (!says) throw new Error("no shot");
    const start = { ...them(game) };
    const fighting = structuredClone(game.battle);
    const tries = 2000;
    let [lost, hits, felled] = [0, 0, 0];
    for (let i = 0; i < tries; i++) {
      const [boat] = game.boats;
      if (!boat) throw new Error("no boat");
      const trial: Game = { ...game, battle: structuredClone(fighting) };
      trial.boats = [{ ...boat, ship: { ...start } }];
      trial.ship = { ...game.ship, hold: { ...game.ship.hold } };
      const [note] = notes(fight(trial, { do: "fire", at: 1, aim, by }));
      if (note?.what !== "fired") throw new Error("it didn't fire");
      lost += note.lost;
      hits += note.hits;
      felled += note.felled ?? 0;
      const left = trial.boats[0]?.ship;
      if (!left) continue;
      expect(left[aim]).toBeCloseTo(start[aim] - note.lost);
      expect(left.hands).toBe(start.hands - (note.felled ?? 0));
    }
    expect(hits / tries / says.shots).toBeCloseTo(says.chance, 1);
    expect(Math.abs(lost / tries / says.expect - 1)).toBeLessThan(0.05);
    // Splinters: now and then, a hand as well.
    if (aim === "rig") expect(felled).toBe(0);
    else expect(Math.abs(felled / hits - GUNS.fells)).toBeLessThan(0.03);
  });

  it("does about 14 to a hull and 18 to the sails of a skiff, and less to a tough one", () => {
    const each = (aim: "hull" | "rig", kind: Ship["kind"]) => {
      const says = odds(facingOff(armed(), { kind, hands: 3 }), aim, "guns");
      return says ? says.expect / says.shots / says.chance : 0;
    };
    expect(each("hull", "skiff")).toBeCloseTo(GUNS.hull);
    expect(each("rig", "skiff")).toBeCloseTo(GUNS.rig);
    expect(each("hull", "frigate")).toBeCloseTo(GUNS.hull / HULLS.frigate.tough);
  });
});

describe("a bow chaser", () => {
  it("is one gun, bears ahead only, and reaches farther than anything", () => {
    const shots = (apart: number, way: Facing) =>
      odds(facing(facingOff({ gear: ["chaser"] }, {}, apart), way), "hull", "chaser")?.shots ?? 0;
    expect([0, 1, 2, 3, 4, 5].map((f) => shots(3, f as Facing))).toEqual([1, 0, 0, 0, 0, 0]);
    expect(CHASER.range).toBe(8);
    expect(shots(8, 0)).toBe(1);
    expect(shots(9, 0)).toBe(0);
    const game = facing(facingOff({ gear: ["chaser"] }), 0);
    const [note] = notes(fight(game, { do: "fire", at: 1, aim: "rig", by: "chaser" }));
    expect(note).toMatchObject({ what: "fired", by: "chaser", aim: "rig", shots: 1 });
  });
});

describe("grapnels", () => {
  const hooked = (theirs: Partial<Ship> = {}, apart = 2) =>
    facingOff({ gear: ["muskets", "grapnels"] }, theirs, apart);

  it("board from a hex farther off, moving nobody", () => {
    expect(GRAPNELS.reach).toBe(2);
    expect(boardOdds(facingOff({}, {}, 2), 0, 1)).toBeNull();
    expect(boardOdds(hooked(), 0, 1)).toBeCloseTo(boardOdds(hooked({}, 1), 0, 1) as number);
    expect(boardOdds(hooked({}, 3), 0, 1)).toBeNull();
    const game = hooked({ hands: 4 });
    const [note] = notes(fight(game, { do: "board", at: 1 }));
    expect(note).toMatchObject({ what: "boarded", who: 0, at: 1 });
    expect([at(game, 0).at, at(game, 1).at]).toEqual([hex(0, 0), hex(2, 0)]);
  });

  it("don't reach over land", () => {
    const game = hooked();
    game.battle?.land.push(hex(1, 0));
    expect(boardOdds(game, 0, 1)).toBeNull();
  });

  it("keep whoever is alongside from leaving", () => {
    const edge = (gear: Gear[], apart = 1, out: Fighter["out"] = null) => {
      const game = facingOff({}, { gear }, 5);
      Object.assign(at(game, 0), { at: hex(-FIELD.radius, 0), facing: 3 });
      Object.assign(at(game, 1), { at: hex(-FIELD.radius + apart, 0), out });
      return game;
    };
    expect(canFlee(edge(["muskets"]), 0)).toBe(true);
    expect(canFlee(edge(["grapnels"]), 0)).toBe(false);
    expect(why(fight(edge(["grapnels"]), { do: "flee" }))).toBe("not-now");
    expect(canFlee(edge(["grapnels"], 2), 0)).toBe(true);
    // Hooks on a ship that is out of it hold nobody.
    for (const out of ["fled", "struck", "sunk"] as const)
      expect(canFlee(edge(["grapnels"], 1, out), 0)).toBe(true);
  });

  it("don't keep the ship that has them", () => {
    const game = hooked({}, 1);
    Object.assign(at(game, 0), { at: hex(-FIELD.radius, 0), facing: 3 });
    at(game, 1).at = hex(-FIELD.radius + 1, 0);
    expect(canFlee(game, 0)).toBe(true);
  });
});

describe("a ship with no hull left", () => {
  const sinking = (more: Partial<Ship> = {}, mine: Partial<Ship> = {}) =>
    surely(facingOff({ gear: ["guns"], ...mine }, { hull: 3, ...more }));
  const FIRE = { do: "fire", at: 1, aim: "hull", by: "guns" } as const;

  it("goes down, taking its coin and leaving half of what would float", () => {
    const game = sinking();
    const { coin } = game;
    const before = { ...game.ship.hold };
    const events = fight(game, FIRE);
    expect(notes(events).map((n) => n.what)).toEqual(["fired", "sank"]);
    expect(notes(events)[1]).toEqual({ what: "sank", who: 1 });
    expect(how(events)).toBe("they-sank");
    expect(game.battle).toBeNull();
    expect(game.boats).toEqual([]);
    expect(game.coin).toBe(coin);
    for (const [good, n] of WRECKAGE.cutter)
      expect(game.ship.hold[good] - before[good]).toBe(Math.floor(n * LOST_WRECKAGE));
    expect(LOST_WRECKAGE).toBeLessThan(1);
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("leaves the same when another of them has given up, before anything is decided about that one", () => {
    const game = sinking();
    const other = addBoat(game);
    const { battle } = game;
    if (!battle) throw new Error("no fight");
    battle.fighters.push({
      ...structuredClone(at(game, 1)),
      boat: other.id,
      at: hex(FIELD.radius, 0),
      out: "struck",
    });
    const before = { ...game.ship.hold };
    expect(how(fight(game, FIRE))).toBe("won");
    for (const [good, n] of WRECKAGE.cutter)
      expect(game.ship.hold[good] - before[good]).toBe(Math.floor(n * LOST_WRECKAGE));
  });

  it("leaves no more than there is room for", () => {
    const game = sinking({}, { hold: noGoods({ provisions: HULLS.cutter.hold + 18 - 3 }) });
    fight(game, FIRE);
    expect(cargoWeight(game.ship)).toBeLessThanOrEqual(capacity(game));
    expect(game.ship.hold.salvage).toBeGreaterThan(0);
    expect(game.ship.hold.salvage).toBeLessThan(Math.floor(4 * LOST_WRECKAGE) + 1);
  });

  it("loses the player theirs, like any other loss", () => {
    const game = facingOff({ hull: 1, hands: 2 }, { gear: ["guns"] }, 3);
    let events: GameEvent[] = [];
    for (let i = 0; i < 20 && game.battle; i++) events = fight(game, { do: "end" });
    expect(notes(events).at(-1)).toEqual({ what: "sank", who: 0 });
    expect(how(events)).toBe("lost");
    expect(game.losses).toBe(1);
    expect(game.battle).toBeNull();
    expect(game.ship).toMatchObject({ kind: "skiff", hull: 100 });
    expect(game.boats).toHaveLength(1);
  });

  it("is gone when the others are, whoever else is dealt with", () => {
    const game = sinking();
    const beaten = addBoat(game, { hands: 1 });
    game.battle?.fighters.push(fighterFor(game, beaten, { at: hex(3, 3), facing: 0 }));
    at(game, 2).out = "struck";
    const events = fight(game, FIRE);
    expect(how(events)).toBe("won");
    expect(game.battle?.stage).toBe("spoils");
    expect(parseSave(writeSave(game))).toEqual(game);
    expect(takeSpoils(game, "release", {})).toEqual([
      { type: "spoils", choose: "release", boat: beaten.id },
    ]);
    expect(game.boats.map((b) => b.id)).toEqual([beaten.id]);
    expect(game.battle).toBeNull();
  });

  it("is gone too if the player leaves the others to it", () => {
    const game = sinking();
    const other = addBoat(game);
    game.battle?.fighters.push(fighterFor(game, other, { at: hex(3, 3), facing: 0 }));
    expect(how(fight(game, FIRE))).toBeUndefined();
    Object.assign(at(game, 0), { at: hex(-FIELD.radius, 0), facing: 3, acted: false, moves: 4 });
    expect(how(fight(game, { do: "flee" }))).toBe("fled");
    expect(game.boats.map((b) => b.id)).toEqual([other.id]);
  });

  it("is out of everybody's way, and doesn't drift", () => {
    const game = facingOff({}, {}, 1);
    const other = addBoat(game, { gear: [], hands: 10 });
    game.battle?.fighters.push(fighterFor(game, other, { at: hex(0, 7), facing: 1 }));
    Object.assign(game.battle as object, { drift: { to: 0, every: 1 } });
    const reaches = () => {
      at(game, 0).facing = 0;
      return reachOf(game, 0).some((r) => r.at.q === 1 && r.at.r === 0);
    };
    expect(reaches()).toBe(false);
    at(game, 1).out = "sunk";
    expect(reaches()).toBe(true);
    const drifted = notes(fight(game, { do: "end" })).flatMap((n) =>
      n.what === "drifted" ? [n.who] : [],
    );
    expect(drifted).toContain(0);
    expect(drifted).not.toContain(1);
  });

  it("is slower well before that", () => {
    const moves = (hull: number) => {
      const game = facingOff({ kind: "sloop", hull });
      return movesFor(game, at(game, 0));
    };
    expect(moves(HULL.holed)).toBe(HULLS.sloop.moves);
    expect(moves(HULL.holed - 1)).toBe(Math.floor(HULLS.sloop.moves * HULL.drag));
  });
});

describe("what fittings and people do in a fight", () => {
  /** The same thing done to or by the player, plain and with a fitting or somebody aboard. */
  const compare = (
    measure: (game: Game) => number,
    change: { gear?: Gear; role?: Person["role"]; trait?: Person["trait"] },
    whose: "mine" | "theirs" = "mine",
  ) => {
    const base: Gear[] = ["muskets", "guns"];
    const game = (extra: Gear[]) =>
      facingOff(
        { gear: [...base, ...(whose === "mine" ? extra : [])], hull: 40, rig: 30 },
        { gear: [...base, ...(whose === "theirs" ? extra : [])] },
        1,
      );
    const changed = game(change.gear ? [change.gear] : []);
    if (change.role) changed.people = [person(change.role, change.trait)];
    return measure(changed) / measure(game([]));
  };
  const by = (who: number, aim: Aim, weapon: Weapon, what: "chance" | "expect") => (game: Game) =>
    shotOdds(game, who, 1 - who, aim, undefined, weapon)?.[what] as number;

  it("plate and storm canvas take the edge off a hit, for whoever has them", () => {
    const hurt = FITTINGS.strakes.effects.hurt;
    const torn = FITTINGS.storm.effects.rigHurt;
    // Big enough that nothing runs out.
    expect(compare(by(1, "hull", "guns", "expect"), { gear: "strakes" })).toBeCloseTo(hurt);
    expect(compare(by(0, "hull", "guns", "expect"), { gear: "strakes" }, "theirs")).toBeCloseTo(
      hurt,
    );
    expect(compare(by(0, "rig", "guns", "expect"), { gear: "storm" }, "theirs")).toBeCloseTo(torn);
    const muskets = (gear: Gear[]) => {
      const big = facingOff({ hands: 1 }, { kind: "frigate", hands: 30, gear });
      return shotOdds(big, 0, 1, "rig")?.expect as number;
    };
    expect(muskets(["storm"]) / muskets([])).toBeCloseTo(torn);
  });

  it("aim is the shooter's, dodging the target's", () => {
    const { aim, dodge } = FITTINGS.glass.effects;
    for (const weapon of ["muskets", "guns"] as const) {
      expect(compare(by(0, "rig", weapon, "chance"), { gear: "glass" })).toBeCloseTo(aim);
      expect(compare(by(1, "rig", weapon, "chance"), { gear: "glass" })).toBeCloseTo(dodge);
      expect(compare(by(0, "rig", weapon, "chance"), { gear: "glass" }, "theirs")).toBeCloseTo(
        dodge,
      );
    }
    expect(compare(by(0, "crew", "muskets", "chance"), { role: "gunner" })).toBeCloseTo(1.15);
    // Theirs is not on our side.
    expect(compare(by(1, "crew", "muskets", "chance"), { role: "gunner" })).toBeCloseTo(1);
  });

  it("a shot that can't miss is certain, and no more than that", () => {
    // A long gun from alongside, with the wind behind it and a gunner to it.
    const game = facing(facingOff({ gear: ["chaser"] }, {}, 1), 0);
    const before = odds(game, "hull", "chaser")?.chance as number;
    game.people = [person("gunner")];
    expect(before * ROLES.gunner.effects.aim).toBeGreaterThan(1);
    const says = odds(game, "hull", "chaser");
    expect(says).toMatchObject({ shots: 1, chance: 1 });
    expect(says?.expect).toBeCloseTo(CHASER.hull / HULLS.cutter.tough);
    for (let s = 0; s < 20; s++) {
      const trial = { ...structuredClone(game), rng: { s } };
      const [note] = notes(fight(trial, { do: "fire", at: 1, aim: "hull", by: "chaser" }));
      if (note?.what !== "fired") throw new Error("nothing was fired");
      expect(note.hits).toBe(1);
      expect(note.lost).toBeCloseTo(says?.expect as number);
    }
  });

  it("nets and the brave make a ship harder to board, not better at boarding", () => {
    const board = (who: number) => (game: Game) => {
      const p = boardOdds(game, who, 1 - who) as number;
      return ((1 - p) / p) ** (1 / BOARD.curve);
    };
    const { rail } = FITTINGS.netting.effects;
    expect(compare(board(1), { gear: "netting" })).toBeCloseTo(rail);
    expect(compare(board(0), { gear: "netting" })).toBeCloseTo(1);
    expect(compare(board(0), { gear: "netting" }, "theirs")).toBeCloseTo(rail);
    expect(compare(board(1), { role: "cook", trait: "brave" })).toBeCloseTo(1.06);
  });

  it("a carpenter mends more, and what is shown is what is done", () => {
    for (const part of ["hull", "rig"] as const) {
      const start = part === "hull" ? 40 : 30;
      const game = facingOff({ hull: 40, rig: 30, hands: 4 });
      const plain = mendable(game, 0, part);
      expect(plain).toBeCloseTo((4 * MEND.perHand[part]) / HULLS.cutter.tough);
      game.people = [person("carpenter")];
      const more = mendable(game, 0, part);
      expect(more).toBeCloseTo(plain * 1.5);
      const [note] = notes(fight(game, { do: "mend", part }));
      expect(note).toEqual({ what: "mended", who: 0, part, by: more });
      expect(game.ship[part]).toBeCloseTo(start + more);
    }
  });

  it("a surgeon keeps a third of the lost from being lost, by shot, splinter and sword", () => {
    const expects = (who: number) => by(who, "crew", "muskets", "expect");
    expect(compare(expects(1), { role: "surgeon" })).toBeCloseTo(0.67, 1);
    expect(compare(expects(0), { role: "surgeon" })).toBeCloseTo(1);
    const lost = (kind: "boarding" | "splinters", people: Person[]) => {
      let sum = 0;
      for (let s = 0; s < 800; s++) {
        const game = facingOff({ gear: ["muskets"] }, { gear: ["guns", "guns"] }, 1);
        Object.assign(game, { people, rng: { s: s * 7919 } });
        if (kind === "boarding") fight(game, { do: "board", at: 1 });
        else {
          game.battle = { ...(game.battle as NonNullable<Game["battle"]>), turn: 1 };
          fight(game, { do: "fire", at: 0, aim: "hull", by: "guns" });
        }
        sum += 10 - game.ship.hands;
      }
      return sum;
    };
    for (const kind of ["boarding", "splinters"] as const) {
      const share = lost(kind, [person("surgeon")]) / lost(kind, []);
      expect(share).toBeGreaterThan(0.5);
      expect(share).toBeLessThan(0.84);
    }
  });

  it("a bosun, or spare hands, let a short crew sail", () => {
    const moves = (mine: Partial<Ship>, people: Person[] = []) => {
      const game = facingOff({ kind: "brig", hands: 6, gear: [], ...mine });
      game.people = people;
      return movesFor(game, at(game, 0));
    };
    expect(moves({})).toBe(Math.floor((HULLS.brig.moves * 6) / 9));
    expect(moves({ gear: ["hands"] })).toBe(HULLS.brig.moves);
    expect(moves({}, [person("bosun")])).toBeGreaterThan(moves({}));
  });

  it("bracing helps against guns as it does against muskets", () => {
    const game = facingOff({ gear: ["guns"] });
    const open = odds(game, "hull", "guns")?.chance as number;
    at(game, 1).braced = true;
    expect(odds(game, "hull", "guns")?.chance).toBeCloseTo(open * BRACE.shelter);
  });
});

describe("the player's dead", () => {
  it("are mourned once for each loss, after it is told, and nobody else's are", () => {
    const seen = new Set<string>();
    for (let s = 0; s < 60; s++) {
      asked.mourn = [];
      const game = facingOff({ hands: 8 }, { gear: ["muskets", "guns"], hands: 8 }, 1);
      game.rng = { s: s * 7919 };
      const events = [
        ...fight(game, { do: "board", at: 1 }),
        ...(game.battle?.stage === "fight" ? fight(game, { do: "end" }) : []),
      ];
      let hands = 8;
      const losses = events.flatMap((e, i) => {
        if (e.type !== "battle") return [];
        const { note } = e;
        let lost = 0;
        if (note.what === "boarded") lost = note.who === 0 ? note.lost : note.felled;
        if (note.what === "fired" && note.at === 0)
          lost = note.aim === "crew" ? note.lost : (note.felled ?? 0);
        if (lost === 0) return [];
        expect(events[i + 1]).toEqual({ type: "unpaid" });
        seen.add(note.what === "fired" ? `${note.what} ${note.aim}` : note.what);
        hands -= lost;
        return [[hands + lost, hands]];
      });
      expect(asked.mourn).toEqual(losses);
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("are mourned when somebody else comes over the rail", () => {
    const game = facingOff({}, { hands: 10 }, 1);
    Object.assign(game.battle as object, { turn: 1 });
    const [note] = notes(fight(game, { do: "board", at: 0 }));
    if (note?.what !== "boarded") throw new Error("nobody came");
    expect(note.felled).toBeGreaterThan(0);
    expect(asked.mourn).toEqual([[10, 10 - note.felled]]);
  });

  it("are mourned when splinters find them", () => {
    const game = facingOff({}, { gear: ["guns"] }, 2);
    for (let s = 0; asked.mourn.length === 0; s++) {
      Object.assign(game, { rng: { s } });
      Object.assign(game.battle as object, { turn: 1 });
      at(game, 1).acted = false;
      game.ship.hull = 100;
      const events = fight(game, { do: "fire", at: 0, aim: "hull", by: "guns" });
      if (asked.mourn.length === 0) continue;
      const [note] = notes(events);
      expect(note).toMatchObject({ felled: 10 - game.ship.hands });
      expect(asked.mourn).toEqual([[10, game.ship.hands]]);
    }
  });
});

describe("the beaten ship", () => {
  function beat(mine: Partial<Ship> = {}, theirs: Partial<Ship> = {}): Game {
    const game = facingOff({ hands: 8, ...mine }, theirs, 1);
    at(game, 1).out = "struck";
    Object.assign(game.battle as object, { stage: "spoils" });
    return game;
  }

  it("keeps its name when taken, and its fittings, and the old one keeps its own", () => {
    const game = beat({ gear: ["muskets", "guns", "strakes"] }, { gear: ["guns", "sails"] });
    const { name } = game.boats[0] as { name: string };
    takeSpoils(game, "commandeer", {});
    expect(game.called).toBe(name);
    expect(game.ship.gear.toSorted()).toEqual(["guns", "muskets", "sails"]);
    expect(game.locker).toEqual([]);
  });

  it("leaves the old one its engine, but not what a nuclear one was made round", () => {
    const { part } = REFITS.nuclear;
    for (const [choose, saved] of [
      ["loot", []],
      ["commandeer", [part]],
    ] as const) {
      const game = beat({ drive: "nuclear" }, {});
      const events = ofType(takeSpoils(game, choose, {}), "part-saved");
      expect(events.map((e) => e.gear)).toEqual(saved);
      expect(game.locker).toEqual(saved);
    }
  });

  it("gets the muskets if there is a slot for them, and the locker does if there isn't", () => {
    const game = beat({ gear: ["muskets"] }, { gear: ["guns", "guns"] });
    takeSpoils(game, "commandeer", {});
    expect(game.ship.gear).toEqual(["guns", "guns"]);
    expect(game.locker).toEqual(["muskets"]);
    expect(parseSave(writeSave(game))).toEqual(game);
    const none = beat({ gear: [] }, { gear: ["guns", "guns"] });
    takeSpoils(none, "commandeer", {});
    expect(none.locker).toEqual([]);
  });

  it("is manned by those with names before the rest", () => {
    const people = [person("cook"), person("gunner")];
    const game = beat({}, { kind: "skiff", hands: 1 });
    game.people = people;
    takeSpoils(game, "commandeer", {});
    expect(game.ship.hands).toBe(HULLS.skiff.maxHands);
    expect(game.people).toEqual(people);
  });

  it("isn't taken if it hasn't berths for everybody with a name", () => {
    const game = beat({}, { kind: "skiff", hands: 1 });
    game.people = (["cook", "gunner", "pilot", "bosun", "surgeon", "forager"] as const).map(
      (role) => person(role),
    );
    const before = structuredClone(game);
    expect(why(takeSpoils(game, "commandeer", {}))).toBe("no-hands");
    expect(game).toEqual(before);
  });

  it("can be sent home, which is for the fleet to say", () => {
    const game = beat();
    const [boat] = game.boats;
    const { coin } = game;
    const old = game.ship;
    expect(spoilsRoom(game, "send")).toBe(0);
    expect(takeSpoils(game, "send", {})).toEqual([{ type: "spoils", choose: "send", boat: 1 }]);
    expect(asked.send).toEqual([boat]);
    expect(game.coin).toBe(coin + 25);
    expect(game.ship).toBe(old);
    expect(game.boats).toEqual([]);
    expect(game.battle).toBeNull();
  });

  it("stays where it is if there is nobody to send with it", () => {
    const game = beat();
    const before = structuredClone(game);
    asked.answer = "no-hands";
    expect(why(takeSpoils(game, "send", {}))).toBe("no-hands");
    expect(game).toEqual(before);
  });
});

it("is all still good for a fight started at sea", () => {
  const game = meetAtSea(
    { kind: "frigate", hands: 30, gear: ["muskets", "guns", "guns", "chaser", "strakes"] },
    { kind: "leviathan", hands: 60, gear: ["guns", "guns", "guns", "grapnels", "netting"] },
  );
  startBattle(game, 1, "them");
  for (let i = 0; i < 6 && game.battle?.stage === "fight"; i++) {
    expect(parseSave(writeSave(game))).toEqual(game);
    fight(game, { do: "end" });
  }
});
