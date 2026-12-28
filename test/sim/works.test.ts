import { describe, expect, it } from "vitest";
import { STRIKE } from "../../src/content/battle";
import { BOATS } from "../../src/content/boats";
import { CONTEST } from "../../src/content/hub";
import { boardOdds, fight, movesFor, reachOf, shotOdds } from "../../src/sim/battle";
import type { Facing } from "../../src/sim/hex";
import type { Ship } from "../../src/sim/sailing";
import type { Battle, BattleAct, Game, GameEvent } from "../../src/sim/state";
import { canTend, nextPush, pushesNow } from "../../src/sim/works";
import { hex } from "../helpers/battle";
import type { Entry } from "../helpers/company";
import { below, boatBehind, farFrom, fighterOf, MIDDLE } from "../helpers/hub";

const at = (q: number, r: number, facing: Facing = 0): Entry => ({
  fighter: { at: hex(q, r), facing },
});
/** Too far off, too worn and too short of guns to do anything about anything. */
const IDLE: Entry = { ship: { gear: [] }, fighter: { at: hex(8, 0), facing: 0 } };
const BESIDE = at(-2, 0);
const why = (events: GameEvent[]) => events.flatMap((e) => (e.type === "refused" ? [e.why] : []));
const how = (events: GameEvent[]) =>
  events.flatMap((e) => (e.type === "battle-over" ? [e.how] : []));
const notes = (events: GameEvent[], what: string) =>
  events.flatMap((e) => (e.type === "battle" && e.note.what === what ? [e.note] : []));
const works = (game: Game) => (game.battle as Battle).works;
const tend: BattleAct = { do: "tend" };

describe("working on the machine", () => {
  it("takes the action of a ship beside it, and gets it one further", () => {
    const game = below([IDLE], [], BESIDE);
    const events = fight(game, tend);
    expect(works(game)?.done).toBe(1);
    expect(fighterOf(game, 0).acted).toBe(true);
    expect(notes(events, "tended")).toEqual([
      { what: "tended", who: 0, done: 1, needs: CONTEST.needs[0] },
    ]);
    expect(why(fight(game, tend))).toEqual(["not-now"]);
    expect(works(game)?.done).toBe(1);
  });

  it("can't be done from farther off, nor in any other fight", () => {
    const game = below([IDLE], [], at(-3, 0));
    expect(why(fight(game, tend))).toEqual(["too-far"]);
    expect(works(game)?.done).toBe(0);
    const other = below([IDLE], [], BESIDE);
    delete (other.battle as Battle).works;
    expect(why(fight(other, tend))).toEqual(["not-now"]);
  });

  it("is the work of captains as much as of the player", () => {
    const game = below([IDLE, IDLE], [at(2, 0)], BESIDE);
    fight(game, tend);
    fight(game, { do: "end" });
    fight(game, tend);
    expect(works(game)?.done).toBe(2);
  });

  it("wins the fight once there has been enough of it, whoever is left", () => {
    const game = below([IDLE, IDLE], [at(2, 0)], BESIDE);
    Object.assign(works(game) as object, { done: CONTEST.needs[1] - 1 });
    const events = fight(game, tend);
    expect(how(events)).toEqual(["tended"]);
    expect(game.battle).toBeNull();
    expect(events.filter((e) => e.type === "captain-sunk")).toEqual([]);
  });

  it("takes more, the more there are to do it", () => {
    const needs = [1, 2, 3].map((n) => works(below([IDLE], Array(n - 1).fill({})))?.needs);
    expect(needs).toEqual([...CONTEST.needs]);
  });

  it("isn't the only way: putting every warden out wins as well", () => {
    const weak: Entry = { ship: { hull: 1 }, ...at(-2, -2) };
    const game = below([weak], [], {
      ship: { kind: "brig", hands: 24, gear: ["guns", "guns", "guns"] },
      ...at(-2, -1),
    });
    const events: GameEvent[] = [];
    while (game.battle) {
      Object.assign(fighterOf(game, 0), { acted: false });
      events.push(...fight(game, { do: "fire", at: 1, aim: "hull", by: "guns" }));
    }
    expect(how(events)).toEqual(["they-sank"]);
  });
});

describe("the machine", () => {
  it("is in the way of everybody", () => {
    const game = below([IDLE], [], BESIDE);
    expect(reachOf(game, 0).some((r) => farFrom(r.at) < 2)).toBe(false);
    expect(why(fight(game, { do: "sail", path: ["ahead"] }))).toEqual(["too-far"]);
  });

  /** End turns until the round is over. */
  const passRound = (game: Game) => {
    const events: GameEvent[] = [];
    const { round } = game.battle as Battle;
    while (game.battle?.round === round) events.push(...fight(game, { do: "end" }));
    return events;
  };

  it("moves everybody one away from it every so many rounds, on both sides", () => {
    const stuck: Entry = { ship: { gear: [], rig: 0, hands: 1 }, ...at(3, 0, 0) };
    const game = below([stuck], [], { ship: { gear: [] }, ...at(0, -2) });
    (game.battle as Battle).round = 1;
    const early = passRound(game);
    expect(notes(early, "pushed")).toEqual([]);
    // Whatever it did with its turn, it starts the next round from here.
    fighterOf(game, 1).at = hex(8, -8);
    const late = passRound(game);
    expect(CONTEST.pushes).toBe(2);
    expect(notes(late, "pushed")[0]).toMatchObject({ who: 0, from: hex(0, -2), to: hex(0, -3) });
    expect(fighterOf(game, 0).at).toEqual(hex(0, -3));
  });

  it("moves nobody over the edge, ashore, or into anybody", () => {
    const game = below([at(0, 3)], [at(8, 0)], at(0, 2));
    // The one farther out goes first, and makes room for the one behind it.
    expect(pushesNow(game.battle as Battle)).toEqual([
      { who: 1, from: hex(0, 3), to: hex(0, 4) },
      { who: 0, from: hex(0, 2), to: hex(0, 3) },
    ]);
    const hemmed = below([at(0, 3)], [], at(0, 2));
    (hemmed.battle as Battle).land.push(hex(0, 4));
    expect(pushesNow(hemmed.battle as Battle)).toEqual([]);
  });

  it("moves those that have struck as well, and has nothing to move of one that sank", () => {
    const game = below([at(0, 3)], [at(3, 0)], at(-3, 0));
    const moved = () => pushesNow(game.battle as Battle).map((p) => p.who);
    expect(moved()).toEqual([0, 1, 2]);
    fighterOf(game, 1).out = "sunk";
    fighterOf(game, 2).out = "struck";
    expect(moved()).toEqual([0, 2]);
  });

  it("can be seen coming", () => {
    const game = below([IDLE], [], BESIDE);
    const battle = game.battle as Battle;
    battle.round = 1;
    expect(nextPush(battle)).toBe(1);
    battle.round = CONTEST.pushes;
    expect(nextPush(battle)).toBe(0);
    delete battle.works;
    expect(nextPush(battle)).toBeNull();
    expect(pushesNow(battle)).toEqual([]);
  });
});

describe("a warden", () => {
  const armed: Entry = {
    ship: { kind: "brig", hands: 24, gear: ["muskets", "guns", "grapnels"] },
    ...at(-3, 0, 1),
  };
  const near: Entry = at(-4, 0);

  it("has nobody aboard to shoot at, or to take it from", () => {
    const game = below([near], [], armed);
    expect(shotOdds(game, 0, 1, "crew")).toBeNull();
    expect(shotOdds(game, 0, 1, "hull", undefined, "guns")?.expect).toBeGreaterThan(0);
    expect(shotOdds(game, 0, 1, "rig")?.expect).toBeGreaterThan(0);
    expect(boardOdds(game, 0, 1)).toBeNull();
    expect(why(fight(game, { do: "fire", at: 1, aim: "crew" }))).toEqual(["not-now"]);
    expect(why(fight(game, { do: "board", at: 1 }))).toEqual(["not-now"]);
  });

  it("loses no hands to a hit on the hull, and never gives up", () => {
    const game = below([{ ...near, ship: { kind: "leviathan", hands: 30 } }], [], armed);
    const { hands } = boatBehind(game, 1).ship;
    for (let i = 0; i < 12; i++) {
      Object.assign(fighterOf(game, 0), { acted: false });
      fight(game, { do: "fire", at: 1, aim: "hull", by: "guns" });
    }
    expect(game.boats[0]?.ship.hull).toBeLessThan(90);
    expect(game.boats[0]?.ship.hands).toBe(hands);
    expect(STRIKE.hands).toBeGreaterThan(0);
    expect(fighterOf(game, 1).out).toBeNull();
  });

  it("has nothing to do with the work", () => {
    const works = { at: MIDDLE, done: 0, needs: 6 };
    const beside = { q: 0, r: -2 };
    expect(canTend(works, { side: "you", at: beside })).toBe(true);
    expect(canTend(works, { side: "them", at: beside })).toBe(false);
  });

  it("has plate that keeps out some of what would hole anybody else", () => {
    const off = (kind: "warden" | "pirate") => {
      const game = below([near], [], armed);
      boatBehind(game, 1).kind = kind;
      return shotOdds(game, 0, 1, "hull", undefined, "guns")?.expect ?? 0;
    };
    expect(off("warden")).toBeCloseTo(off("pirate") * BOATS.warden.built.hurt, 6);
    expect(BOATS.warden.built.hurt).toBeLessThan(1);
  });

  it("is slower than a ship of its size", () => {
    const ship: Partial<Ship> = { kind: "sloop", hands: 12, gear: ["guns"] };
    const game = below([{ ship }], [], { ship });
    expect(movesFor(game, fighterOf(game, 1))).toBeLessThan(movesFor(game, fighterOf(game, 0)));
    expect(movesFor(game, fighterOf(game, 1))).toBeGreaterThan(0);
  });
});
