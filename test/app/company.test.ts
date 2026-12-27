import { afterEach, describe, expect, it, vi } from "vitest";
import { Session } from "../../src/app/session";
import { BATTLE, MEETING, SPOILS_WORDS } from "../../src/content/fight-words";
import { MARKET, NOTICE, REFUSED } from "../../src/content/text";
import { type Game, type GameEvent, newGame } from "../../src/sim/game";
import type { BattleNote } from "../../src/sim/state";
import { addBoat, joinBattle, meet } from "../helpers/fight";

// What the simulation answers is up to each test: this is about what the player gets to see of it.
const sim = vi.hoisted(() => ({
  obey: null as ((game: Game) => GameEvent[]) | null,
}));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    obey: (...args: Parameters<typeof real.obey>) =>
      sim.obey ? sim.obey(args[0]) : real.obey(...args),
  };
});
vi.mock("../../src/sim/boats", async (original) => ({
  ...(await original<typeof import("../../src/sim/boats")>()),
  boatsInSight: (game: Game) => game.boats,
}));
afterEach(() => {
  sim.obey = null;
});

const FRAME = 1000 / 60;
const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(FRAME);
};
const said = (s: Session) => s.notices.map((n) => n.text);
/** Give an order that the simulation answers like this. */
const answer = (
  s: Session,
  command: Parameters<Session["order"]>[0],
  events: GameEvent[],
  change: (game: Game) => void = () => {},
) => {
  sim.obey = (game) => {
    change(game);
    return events;
  };
  s.order(command);
  sim.obey = null;
};

const at = { q: 0, r: 0 };
const shot = (who: number, lost: number): BattleNote => ({
  what: "fired",
  who,
  at: 1 - who,
  aim: "rig",
  shots: 3,
  hits: 2,
  lost,
});
const note = (n: BattleNote): GameEvent => ({ type: "battle", note: n });

/** A session already in a fight. */
const inFight = () => {
  const game = newGame("company");
  const boat = addBoat(game, "pirate");
  joinBattle(game, boat);
  return new Session(game);
};
const act = (what: "brace" | "end") =>
  ({ type: "battle", act: { do: what } }) as Parameters<Session["order"]>[0];

describe("company at sea", () => {
  it("says once that a pirate is after you, and stops hurrying", () => {
    const s = new Session(newGame("chase"));
    const pirate = addBoat(s.game, "pirate", {}, { mood: "chasing" });
    const told = () => said(s).filter((t) => t === NOTICE.chased(pirate.name)).length;
    s.setSpeed(4);
    play(s, 0.2);
    expect([told(), s.speed]).toEqual([1, 1]);
    s.setSpeed(4);
    s.notices = [];
    play(s, 1);
    expect([told(), s.speed]).toEqual([0, 4]);
    // Shaken off, and back again.
    pirate.mood = "sailing";
    play(s, 0.2);
    pirate.mood = "chasing";
    play(s, 0.2);
    expect([told(), s.speed]).toEqual([1, 1]);
  });

  it("draws other boats between their last two positions", () => {
    const s = new Session(newGame("between"));
    const boat = addBoat(s.game, "trader");
    s.frame(1);
    s.frame(1000 / 30);
    const from = s.boatsNow()[0]?.ship.x as number;
    boat.ship.x += 40;
    expect(s.boatsNow()[0]?.ship.x).toBeGreaterThan(from);
    expect(s.boatsNow()[0]?.ship.x).toBeLessThan(boat.ship.x);
    expect(boat.ship.x).not.toBe(s.boatsNow()[0]?.ship.x);
  });

  it("slows down when somebody hails, and time waits for the talking to end", () => {
    const s = new Session(newGame("hailed"));
    const boat = addBoat(s.game, "trader");
    s.setSpeed(4);
    answer(
      s,
      { type: "hail", boat: boat.id },
      [{ type: "hailed", boat: boat.id, toll: null }],
      (g) => meet(g, boat),
    );
    expect(s.speed).toBe(1);
    const { tick } = s.game;
    play(s, 1);
    expect(s.game.tick).toBe(tick);
  });

  it("puts words in the dialog that is open, not behind it", () => {
    const s = new Session(newGame("aside"));
    meet(s.game, addBoat(s.game, "trader"));
    s.notices = [];
    const sold: GameEvent = { type: "sold", good: "timber", amount: 2, coin: 4 };
    answer(s, { type: "talk" }, [{ type: "stood-up", boat: 0 }]);
    expect(s.aside).toBe(MEETING.stoodUp);
    answer(s, { type: "talk" }, [sold]);
    expect(s.aside).toBe(MARKET.sold(2, "Timber", 4));
    answer(s, { type: "talk" }, [{ type: "refused", why: "no-coin" }]);
    expect(s.aside).toBe(REFUSED["no-coin"]);
    expect(s.notices).toEqual([]);

    s.game.meeting = null;
    answer(s, { type: "part" }, [{ type: "parted", boat: 0 }]);
    expect(said(s)).toEqual([MEETING.parted]);
  });
});

describe("a fight, as shown", () => {
  it("shows your own acts at once", () => {
    const s = inFight();
    answer(s, act("brace"), [note(shot(0, 20))], (g) => {
      (g.boats[0] as Game["boats"][0]).ship.rig = 80;
    });
    expect(s.pending).toEqual([]);
    expect(s.scene?.fighters[1]?.rig).toBe(80);
  });

  it("plays their turn back a note at a time, and ends where things really are", () => {
    const s = inFight();
    const end = (g: Game) => {
      g.ship.rig = 70;
      Object.assign(g.battle?.fighters[1] ?? {}, { at });
      Object.assign(g.battle ?? {}, { round: 2 });
    };
    const from = { q: 2, r: -2 };
    const notes = [
      note({ what: "moved", who: 1, from, to: at, facing: 3 }),
      note(shot(1, 30)),
      note({ what: "round", round: 2 }),
    ];
    answer(s, act("end"), notes, end);
    const shown = () => [s.scene?.fighters[1]?.at, s.scene?.fighters[0]?.rig, s.scene?.round];
    expect(shown()).toEqual([from, 100, 1]);
    s.showNext();
    expect(shown()).toEqual([at, 100, 1]);
    s.showNext();
    expect(shown()).toEqual([at, 70, 1]);
    s.showNext();
    expect(shown()).toEqual([at, 70, 2]);

    const hurried = inFight();
    answer(hurried, act("end"), notes, end);
    hurried.showRest();
    expect([hurried.pending, hurried.scene?.fighters[0]?.rig]).toEqual([[], 70]);
  });

  it("joins a fight with everything that has happened in it, and says who goes first", () => {
    const s = new Session(newGame("joined"));
    const boat = addBoat(s.game, "pirate");
    meet(s.game, boat);
    s.setSpeed(4);
    answer(
      s,
      { type: "attack" },
      [{ type: "battle-joined", boat: boat.id, first: "you", start: [] }],
      (g) => joinBattle(g, boat),
    );
    expect([s.speed, s.aside, s.pending]).toEqual([1, BATTLE.first.you, []]);
    expect(s.scene?.fighters).toHaveLength(2);
  });

  it("keeps a lost fight on show until you have seen it, then says where you washed up", () => {
    const s = inFight();
    s.notices = [];
    answer(
      s,
      act("end"),
      [note({ what: "struck", who: 0 }), { type: "battle-over", how: "lost" }],
      (g) => {
        g.battle = null;
      },
    );
    expect([s.ended, said(s)]).toEqual(["lost", []]);
    const { tick } = s.game;
    play(s, 1);
    expect(s.game.tick).toBe(tick);
    s.leaveFight();
    expect([s.scene, s.ended]).toEqual([null, null]);
    expect(said(s)).toEqual([NOTICE.beaten(NOTICE.home)]);
    play(s, 1);
    expect(s.game.tick).toBeGreaterThan(tick);
  });

  it("goes back to sea after the spoils, and says what became of them", () => {
    const s = inFight();
    s.notices = [];
    answer(s, act("end"), [{ type: "spoils", choose: "release", boat: 1 }], (g) => {
      g.battle = null;
    });
    expect(s.scene).toBeNull();
    expect(said(s)).toEqual([SPOILS_WORDS.after.release]);
  });

  it("opens in the fight when that is where the save was", () => {
    const s = inFight();
    expect(s.scene?.fighters[1]?.name).toBe("Civil Apology");
    const { tick } = s.game;
    play(s, 1);
    expect(s.game.tick).toBe(tick);
  });
});
