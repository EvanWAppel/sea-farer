import { describe, expect, it } from "vitest";
import { ROLE_IDS } from "../../src/content/crew";
import type { Gear } from "../../src/content/goods";
import { HULL_IDS, HULLS, type HullId } from "../../src/content/hulls";
import { reachOf, startBattle } from "../../src/sim/battle";
import { barToFit, mostHands } from "../../src/sim/fittings";
import { type Game, type GameEvent, obey } from "../../src/sim/game";
import { next, pick, type Rng, seedRng } from "../../src/sim/rng";
import type { Ship } from "../../src/sim/sailing";
import { parseSave, writeSave } from "../../src/sim/save";
import type { Battle, BattleAct, Boat, Fighter, Person } from "../../src/sim/state";
import { meetAtSea } from "../helpers/battle";
import { ofType } from "../helpers/game";

// With the real people aboard, unlike arms.test.ts, which only checks that they are asked for.

const everybody = (): Person[] =>
  ROLE_IDS.map((role) => ({ name: `The ${role}`, role, trait: "brave", owed: 0 }));

/** A full crew, with whatever arms and plate fit in the order they come out of the hat. */
function anyShip(rng: Rng, kinds: readonly HullId[]): Partial<Ship> {
  const kind = pick(rng, kinds);
  const gear: Gear[] = [];
  const some: Gear[] = ["muskets", "guns", "guns", "guns", "chaser", "grapnels", "strakes"];
  while (some.length > 0) {
    const [id] = some.splice(some.indexOf(pick(rng, some)), 1) as [Gear];
    if (barToFit({ kind, gear }, id) === null) gear.push(id);
  }
  return { kind, gear, hands: mostHands({ kind, gear }), hull: 100, rig: 100 };
}

/** Anything a player might try, allowed or not. */
function anyAct(game: Game, rng: Rng): BattleAct {
  const ways = reachOf(game, 0).filter(({ path }) => path.length > 0);
  if (ways.length > 0 && next(rng) < 0.4) return { do: "sail", path: pick(rng, ways).path };
  return pick(rng, [
    { do: "fire", at: 1, aim: "crew" },
    { do: "fire", at: 1, aim: "hull", by: "guns" },
    { do: "fire", at: 1, aim: "rig", by: "chaser" },
    { do: "board", at: 1 },
    { do: "mend", part: "hull" },
    { do: "end" },
    { do: "end" },
  ] satisfies BattleAct[]);
}

/** Hands the player lost, by what was told. */
const losses = (events: GameEvent[]) =>
  ofType(events, "battle").reduce((sum, { note }) => {
    if (note.what === "fired" && note.at === 0)
      return sum + (note.aim === "crew" ? note.lost : (note.felled ?? 0));
    if (note.what !== "boarded") return sum;
    return sum + (note.who === 0 ? note.lost : note.felled);
  }, 0);

describe("a full company in a fight", () => {
  it("is never more people than hands, and can be saved after every act", () => {
    const ends = new Set<string>();
    let fallen = 0;
    for (let seed = 0; seed < 14; seed++) {
      const rng = seedRng(`fallen ${seed}`);
      const big = HULL_IDS.filter((kind) => HULLS[kind].maxHands >= ROLE_IDS.length);
      const [ours, theirs] = [anyShip(rng, big), anyShip(rng, HULL_IDS)];
      // Acting at random seldom does anything but lose, unless there is hardly anybody to stop it.
      if (seed % 2 === 0) theirs.hands = HULLS[theirs.kind as HullId].minHands;
      const game = meetAtSea(ours, theirs);
      game.people = everybody();
      game.rng = seedRng(`dice ${seed}`);
      let hands = game.ship.hands;
      let aboard = game.people.length;
      const check = (events: GameEvent[]) => {
        const over = ofType(events, "battle-over")[0]?.how;
        if (over) ends.add(over);
        const lost = ofType(events, "person-lost");
        fallen += lost.length;
        expect(parseSave(writeSave(game))).toEqual(game);
        // Losing the ship loses everybody, and starts again with somebody else's.
        if (over === "lost") return expect(game.people).toEqual([]);
        aboard -= lost.length;
        expect(game.people).toHaveLength(aboard);
        expect(game.ship.hands).toBe(hands - losses(events));
        expect(lost.length).toBeLessThanOrEqual(hands - game.ship.hands);
        hands = game.ship.hands;
      };
      check(startBattle(game, 1, next(rng) < 0.5 ? "you" : "them"));
      for (let i = 0; i < 150 && game.battle?.stage === "fight"; i++)
        check(obey(game, { type: "battle", act: anyAct(game, rng) }));
    }
    expect(fallen).toBeGreaterThan(10);
    expect(ends).toContain("lost");
    expect(ends.size).toBeGreaterThan(1);
  });
});

describe("a beaten ship", () => {
  it("can be sent home with some of them, and everything in it, once", () => {
    const game = meetAtSea({ kind: "cutter", hands: 10 }, { kind: "cutter", hands: 5 });
    game.people = everybody().slice(0, 3);
    const [boat] = game.boats as [Boat];
    boat.ship.hold.ore = 3;
    startBattle(game, boat.id, "you");
    const { battle } = game as { battle: Battle };
    battle.stage = "spoils";
    Object.assign(battle.fighters[1] as Fighter, { out: "struck" });
    const coin = game.coin + boat.coin;
    const events = obey(game, { type: "spoils", choose: "send", take: {} });
    expect(events).toEqual([{ type: "spoils", choose: "send", boat: boat.id }]);
    expect(game).toMatchObject({ coin, boats: [], battle: null });
    expect(game.laidUp).toMatchObject([{ called: boat.name, how: "coming" }]);
    expect(game.laidUp[0]?.ship.hold.ore).toBe(3);
    expect(game.ship.hands + (game.laidUp[0]?.ship.hands ?? 0)).toBe(10);
    expect(game.people).toHaveLength(3);
    expect(parseSave(writeSave(game))).toEqual(game);
  });
});
