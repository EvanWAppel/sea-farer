import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { SPOILS_WORDS } from "../../src/content/fight-words";
import type { HullId } from "../../src/content/hulls";
import { STANDING_WORDS, STANDINGS, type Standing } from "../../src/content/standing";
import { newGame } from "../../src/sim/game";
import type { BattleAct, Fighter, Game, Person } from "../../src/sim/state";
import { goAbroad } from "../helpers/deeps";
import { addBoat, joinBattle } from "../helpers/fight";
import { another } from "../helpers/routes";

const person = (name: string, role: Person["role"]): Person => ({
  name,
  role,
  trait: "tidy",
  owed: 0,
});

/** The player in a cutter with people aboard, broadside to a boat two hexes off, both with guns. */
function setUp(theirs: object = {}, them: Partial<Fighter> = {}, kind: HullId = "cutter"): Game {
  const game = newGame("fighting");
  Object.assign(game.ship, { kind, hands: 6, gear: ["muskets", "guns"] });
  game.people = [person("Ada Marrow", "gunner"), person("Hob Pell", "cook")];
  const boat = addBoat(game, "pirate", { kind: "cutter", hands: 8, gear: ["guns"], ...theirs });
  return joinBattle(
    game,
    boat,
    { at: { q: 0, r: 0 } },
    { at: { q: -1, r: 2 }, ...them },
    { land: [] },
  );
}

/** Play an order with the luck that leads to `until`. */
function playUntil(make: () => Game, act: BattleAct, until: (s: Session) => boolean): Session {
  const game = make();
  for (let s = 0; s < 2000; s++) {
    const session = new Session(another(game, { s }));
    session.order({ type: "battle", act });
    session.showRest();
    if (until(session)) return session;
  }
  throw new Error("no luck will do it");
}

const saidIn = (session: Session) => session.scene?.log.flatMap((n) => n.what) ?? [];
const sinking: BattleAct = { do: "fire", at: 1, aim: "hull", by: "guns" };

describe("a fight as it is told", () => {
  it("says what was picked up when they sink, and no more than went into the hold", () => {
    const session = playUntil(
      () => setUp({ hull: 1 }),
      sinking,
      (s) => s.ended === "they-sank",
    );
    const { hold } = session.game.ship;
    expect(saidIn(session).at(-1)).toBe("sank");
    expect(session.salvaged.salvage).toBe(2);
    const before = setUp().ship.hold;
    for (const good of ["salvage", "metal", "planks", "canvas"] as const)
      expect(session.salvaged[good]).toBe(hold[good] - before[good]);
    session.leaveFight();
    expect(session.ended).toBeNull();
  });

  it("says that the crew has got better at it once the fight is over, and not before", () => {
    const able = STANDINGS[1] as Standing;
    const nearly = () => {
      const game = setUp({ hull: 1 });
      game.ship.xp = able.from - 1;
      return game;
    };
    const session = playUntil(nearly, sinking, (s) => s.ended === "they-sank");
    const text = STANDING_WORDS.reached(able.name, able.about);
    expect(session.notices.map((n) => n.text)).not.toContain(text);
    session.leaveFight();
    expect(session.notices.map((n) => n.text)).toContain(text);
  });

  describe("and moving into the beaten ship", () => {
    const [green, able] = STANDINGS as readonly [Standing, Standing];
    /** A beaten ship to see to, and how the player's crew counts before it is taken. */
    const taking = (xp: number, prepare = (_: Game) => {}) => {
      const game = setUp({ hands: 1 }, { out: "struck" });
      game.ship.xp = xp;
      prepare(game);
      const session = new Session(game);
      session.notices = [];
      session.order({ type: "battle", act: { do: "brace" } });
      session.showRest();
      session.order({ type: "spoils", choose: "commandeer", take: {} });
      expect(session.game.called).toBe("Civil Apology");
      return session.notices.map((n) => n.text);
    };
    const { startedAgain, after } = SPOILS_WORDS;

    it("says that a crew that was better than green starts again, and says it once", () => {
      const said = `${startedAgain(green.name)} ${after.commandeer}`;
      expect(taking(able.from)).toEqual([said]);
      // Not that it got better either, in a ship that is gone.
      expect(taking(able.from - 1)).toEqual([said]);
    });

    it("says nothing of a green one", () => {
      expect(taking(0)).toEqual([after.commandeer]);
    });

    it("warns first about battering on the way home, if the old ship could", () => {
      const there = (kind: HullId) => (game: Game) => {
        goAbroad(game, "deep");
        game.ship.kind = kind;
      };
      const [said] = taking(able.from, there("sloop"));
      expect(said).toMatch(
        /^This ship is one step short\. It will be battered\. Your crew counts as green in this one/,
      );
      expect(taking(0, there("sloop"))[0]).toMatch(
        /^This ship is one step short\. It will be battered\. You move/,
      );
      // No better off in the old one.
      expect(taking(0, there("cutter"))).toEqual([after.commandeer]);
    });
  });

  it("says that the crew has got worse at it once the fight is over, if it wasn't won", () => {
    const able = STANDINGS[1] as Standing;
    const thinned = () => {
      const game = setUp({ hull: 1 }, { out: "fled" });
      Object.assign(game.ship, { xp: able.from, hands: 3 });
      for (const f of game.battle?.fighters ?? []) f.began = 6;
      return game;
    };
    const session = playUntil(thinned, { do: "brace" }, (s) => s.ended === "they-fled");
    session.leaveFight();
    expect(session.notices.map((n) => n.text)).toEqual([STANDING_WORDS.fell("Green")]);
  });

  it("names whoever is lost as it happens, and again at the end", () => {
    const hurt = () => setUp({ gear: ["muskets"], hands: 10, kind: "sloop" });
    const session = playUntil(hurt, { do: "end" }, (s) => s.game.people.length === 1);
    const [left] = session.game.people;
    const gone = left?.name === "Ada Marrow" ? "Hob Pell" : "Ada Marrow";
    expect(saidIn(session)).toContain("lost");
    expect(session.missing).toEqual([gone]);
  });

  it("puts everybody lost to the same thing in one note", () => {
    const hurt = () => setUp({ gear: ["muskets"], hands: 16, kind: "sloop" });
    const session = playUntil(
      hurt,
      { do: "end" },
      (s) => s.ended === null && s.game.people.length === 0,
    );
    const lost = session.scene?.log.filter((n) => n.what === "lost") ?? [];
    expect(lost.flatMap((n) => n.names).sort()).toEqual(["Ada Marrow", "Hob Pell"]);
    expect(lost).toHaveLength(1);
  });

  it("counts everybody who was aboard as missing when the ship is lost, each once", () => {
    const wreck = () => {
      const game = setUp({ kind: "sloop", hands: 12 }, { facing: 0 });
      game.ship.hull = 1;
      return game;
    };
    const session = playUntil(wreck, { do: "end" }, (s) => s.ended === "lost");
    expect(session.scene?.fighters[0]?.out).toBe("sunk");
    expect([...session.missing].sort()).toEqual(["Ada Marrow", "Hob Pell"]);
  });
});
