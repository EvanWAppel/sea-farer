import { afterEach, describe, expect, it, vi } from "vitest";
import { sceneOf } from "../../src/app/replay";
import { Session } from "../../src/app/session";
import { partedLine, stoodUpLine } from "../../src/app/talking";
import { MEETING_WORDS } from "../../src/content/boats";
import { SENT_WORDS } from "../../src/content/empire-words";
import { BATTLE, MEETING, SPOILS_WORDS } from "../../src/content/fight-words";
import { ATTACK } from "../../src/content/power-words";
import { MARKET, NOTICE, REFUSED } from "../../src/content/text";
import { type Game, type GameEvent, newGame } from "../../src/sim/game";
import { landOf } from "../../src/sim/regions";
import { type BattleNote, type Boat, boatById } from "../../src/sim/state";
import { atWar, neighbours } from "../helpers/dealings";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { anchorBy, openSea, ordinaryWaters } from "../helpers/game";
import { emptyIslands, gameAtHolding, hold } from "../helpers/holdings";
import { gameInPort } from "../helpers/ports";
import { afloat } from "../helpers/powers";

// What the simulation answers is up to each test: this is about what the player gets to see of it.
const sim = vi.hoisted(() => ({
  obey: null as ((game: Game) => GameEvent[]) | null,
  step: null as ((game: Game) => GameEvent[]) | null,
}));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    obey: (...args: Parameters<typeof real.obey>) =>
      sim.obey ? sim.obey(args[0]) : real.obey(...args),
    step: (...args: Parameters<typeof real.step>) =>
      sim.step ? sim.step(args[0]) : real.step(...args),
  };
});
afterEach(() => {
  sim.obey = null;
  sim.step = null;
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
    ordinaryWaters(s.game.world);
    // To seaward: on this planet the usual place for another boat is aground on home's coast.
    const { x, y } = s.game.ship;
    const pirate = addBoat(s.game, "pirate", { x: x + 150, y: y + 90 }, { mood: "chasing" });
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
    const s = new Session(openSea(newGame("between")));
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
    const boat = addBoat(s.game, "trader");
    const { id } = boat;
    meet(s.game, boat);
    s.notices = [];
    const sold: GameEvent = { type: "sold", good: "timber", amount: 2, coin: 4 };
    answer(s, { type: "talk" }, [{ type: "stood-up", boat: id }]);
    expect(s.aside).toBe(stoodUpLine(s.game, id));
    answer(s, { type: "talk" }, [sold]);
    expect(s.aside).toBe(MARKET.sold(2, "Timber", 4));
    answer(s, { type: "talk" }, [{ type: "refused", why: "no-coin" }]);
    expect(s.aside).toBe(REFUSED["no-coin"]);
    expect(s.notices).toEqual([]);

    s.game.meeting = null;
    answer(s, { type: "part" }, [{ type: "parted", boat: id }]);
    expect(said(s)).toEqual([partedLine(s.game, id)]);
  });
});

describe("meetings, for real", () => {
  it("answers a hail with a new opening, whatever was said to the last boat", () => {
    const s = new Session(newGame("again"));
    Object.assign(s.game.ship, { x: 3000, y: 0, anchored: false });
    const boat = addBoat(s.game, "trader", { x: 3100, y: 0 });
    s.aside = "something said earlier";
    s.setSpeed(4);
    s.order({ type: "hail", boat: boat.id });
    expect(s.game.meeting?.boat).toBe(boat.id);
    expect([s.aside, s.speed]).toEqual([null, 1]);
  });

  it("knows who is out of coin", () => {
    const s = new Session(newGame("broke"));
    const boat = addBoat(s.game, "trader", {}, { coin: 0 });
    meet(s.game, boat);
    s.game.ship.hold.timber = 3;
    const sell = { type: "barter", way: "sell", good: "timber", amount: 1 } as const;
    s.order(sell);
    expect(s.aside).toBe(MEETING.broke);
    // Buying more than they have is not about coin, even with some of your own.
    s.order({ type: "barter", way: "buy", good: "timber", amount: 99 });
    expect(s.aside).toBe(REFUSED.short);
    s.game.ship.hold.timber = 0;
    s.order(sell);
    expect(s.aside).toBe(REFUSED.short);
  });

  it("says what they gave you once the meeting is over", () => {
    const s = new Session(newGame("gave"));
    Object.assign(s.game.ship, { gear: ["muskets"], hands: 5 });
    const boat = addBoat(s.game, "trader", { hands: 1, rig: 50 }, { coin: 24 });
    meet(s.game, boat);
    s.notices = [];
    s.order({ type: "demand" });
    expect(s.game.meeting).toBeNull();
    expect(said(s)).toHaveLength(1);
    expect(said(s)[0]).toContain(MEETING.gotCoin(24));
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

  /** The real simulation, with a pirate that has just been told no. */
  const refuse = (seed: string, tick = 0) => {
    const game = newGame(seed);
    Object.assign(game.ship, { x: 3000, y: 0, anchored: false, gear: ["muskets"], hands: 5 });
    game.world.islands = game.world.islands.filter((i) => i.id === game.home);
    game.world.sites = [];
    game.world.ports = [];
    game.tick = tick;
    const boat = addBoat(game, "pirate", { x: 3150, y: 0, hands: 5 });
    const s = new Session(meet(game, boat, { by: "them", toll: 9 }));
    s.setSpeed(4);
    s.order({ type: "part" });
    return { s, boat };
  };

  it("plays back the turn they take before you, from where everybody was", () => {
    let hurt = 0;
    for (let i = 0; i < 12; i++) {
      const { s, boat } = refuse(`opening-${i}`);
      const { scene } = s;
      if (!scene) throw new Error("no fight");
      expect(s.pending.length).toBeGreaterThan(0);
      expect(s.speed).toBe(1);
      expect(s.aside).toContain(BATTLE.first.them);
      // First, what the pirate thinks of being told no.
      expect(MEETING_WORDS.refusedToll).toContain(s.aside?.replace(` ${BATTLE.first.them}`, ""));
      expect(scene.log).toEqual([]);
      expect(scene.fighters.map((f) => [f.rig, f.hull, f.hands])).toEqual([
        [100, 100, 5],
        [100, 100, 5],
      ]);
      if (s.game.ship.rig < 100 || s.game.ship.hands < 5) hurt++;
      s.showRest();
      const real = s.game.battle;
      expect(s.scene?.fighters.map(({ at, facing }) => ({ at, facing }))).toEqual(
        real?.fighters.map(({ at, facing }) => ({ at, facing })),
      );
      expect(s.scene?.fighters[0]?.rig).toBeCloseTo(s.game.ship.rig);
      expect(s.scene?.fighters[1]?.name).toBe(boat.name);
      expect(s.scene?.log.filter((n) => n.what === "round")).toHaveLength(1);
    }
    // Or this has shown nothing about ships as they were.
    expect(hurt).toBeGreaterThan(0);
  });

  it("has them up from behind the rail once it is their turn", () => {
    const s = new Session(newGame("up"));
    s.game.ship.gear = ["muskets"];
    meet(s.game, addBoat(s.game, "pirate"));
    s.order({ type: "attack" });
    expect(s.scene?.fighters[1]?.braced).toBe(true); // they go second, so they are ready for it
    s.order({ type: "battle", act: { do: "end" } });
    expect(s.pending.length).toBeGreaterThan(0);
    expect(s.scene?.fighters[1]?.braced).toBe(false);
    s.showRest();
    s.order({ type: "battle", act: { do: "brace" } });
    s.order({ type: "battle", act: { do: "end" } });
    expect(s.scene?.fighters[0]?.braced).toBe(true); // which is the whole point of it
  });

  it("goes straight to your turn when you attack", () => {
    const s = new Session(newGame("joined"));
    s.game.ship.gear = ["muskets"];
    meet(s.game, addBoat(s.game, "pirate"));
    s.order({ type: "attack" });
    expect([s.speed, s.aside, s.pending]).toEqual([1, BATTLE.first.you, []]);
    expect(s.scene?.fighters[0]?.moves).toBeGreaterThan(0);
    expect(s.scene?.log).toEqual([{ what: "round", round: 1 }]);
  });

  /** What the simulation says as a fight begins between these two, and what follows. */
  const joinedBy = (game: Game, boat: Boat, first: "you" | "them", after: GameEvent[]) => {
    const copy = structuredClone(game);
    joinBattle(copy, boatById(copy, boat.id));
    if (!copy.battle) throw new Error("no fight");
    const start = { ...copy.battle, log: [] };
    const ships = [
      { ship: copy.ship, boat: null },
      { ship: structuredClone(boat.ship), boat: { name: boat.name, kind: boat.kind } },
    ];
    const joined: GameEvent = { type: "battle-joined", boat: boat.id, first, start, ships };
    return [joined, note({ what: "round", round: 1 }), ...after];
  };

  it("plays back a fight that was over in its first turn, and then says how it went", () => {
    const s = new Session(newGame("gone"));
    const boat = addBoat(s.game, "pirate");
    meet(s.game, boat, { by: "them", toll: 9 });
    const events = joinedBy(s.game, boat, "them", [
      note({ what: "fled", who: 1 }),
      { type: "battle-over", how: "they-fled" },
    ]);
    s.notify("They are gaining on you.");
    answer(s, { type: "part" }, events, (g) => {
      g.meeting = null;
    });
    expect(s.scene?.fighters[1]?.out).toBeNull();
    expect([s.ended, s.pending.length]).toEqual(["they-fled", 2]);
    s.showRest();
    expect(s.scene?.fighters[1]?.out).toBe("fled");
    s.leaveFight();
    expect([s.scene, s.ended, s.pending, said(s)]).toEqual([null, null, [], []]);
  });

  it("begins from a tick just as well as from an order, and time stops there", () => {
    for (const first of ["them", "you"] as const) {
      const s = new Session(newGame("raid"));
      const boat = addBoat(s.game, "pirate");
      s.setSpeed(4);
      s.pending = [shot(0, 5)]; // nothing left over from before may turn up in it
      let ticks = 0;
      sim.step = (game) => {
        game.tick++;
        if (++ticks < 3) return [];
        const events = joinedBy(game, boat, first, first === "them" ? [note(shot(1, 30))] : []);
        joinBattle(game, boat);
        if (first === "them") game.ship.rig = 70;
        return events;
      };
      play(s, 1);
      expect([ticks, s.speed, s.aside]).toEqual([3, 1, BATTLE.first[first]]);
      expect(s.scene?.fighters[0]?.rig).toBe(100);
      expect(s.scene?.fighters[1]?.name).toBe(boat.name);
      // Their turn plays back. Yours is yours at once.
      expect(s.pending.map((n) => n.what)).toEqual(first === "them" ? ["round", "fired"] : []);
      s.showRest();
      expect(s.scene?.fighters[0]?.rig).toBe(first === "them" ? 70 : 100);
      sim.step = null;
    }
  });

  it("says who was sent when it is over an island: raiders, by themselves", () => {
    const { game } = gameAtHolding();
    Object.assign(game.ship, { kind: "cutter", hands: 10, gear: ["muskets"] });
    ordinaryWaters(game.world);
    for (const h of game.holdings) h.raid = { lands: game.tick + 15, strength: 4 };
    const s = new Session(game);
    s.speed = 4;
    play(s, 2);
    expect(game.stake?.what).toBe("raid");
    expect(s.scene?.fighters.map((f) => f.look)).toEqual(["player", "pirate"]);
    expect(s.aside).toBe(`${SENT_WORDS.raider} ${BATTLE.first.them}`);
    expect([s.speed, s.pending.length > 0]).toEqual([1, true]);
    // They have had their first turn, but it isn't shown before it is played back.
    expect(s.scene?.log).toEqual([]);
    s.showRest();
    expect(s.scene).toEqual(sceneOf(game));
  });

  it("says whose patrol it is and that there is a war on, since they won't", () => {
    const game = neighbours();
    atWar(game, "bureau");
    Object.assign(game.ship, { x: 0, y: 3200, anchored: false });
    const patrol = addBoat(game, "patrol", {}, { flag: "bureau", mood: "chasing" });
    const s = new Session(game);
    s.order({ type: "hail", boat: patrol.id });
    expect(game.meeting).toBeNull();
    expect(s.aside).toBe(`${ATTACK.patrol("the Bureau")} ${BATTLE.first.them}`);
  });

  it("says no such thing when it is the player who starts it", () => {
    const game = neighbours();
    const patrol = addBoat(game, "patrol", {}, { flag: "bureau" });
    const s = new Session(meet(game, patrol));
    s.order({ type: "attack" });
    expect(s.aside).toBe(BATTLE.first.you);
  });

  it("says which power has come for the island, in the boat it was seen coming in", () => {
    const game = neighbours();
    const [holding] = game.holdings;
    if (!holding) throw new Error("nothing to come for");
    anchorBy(game, landOf(game, holding.island));
    holding.raid = { lands: game.tick + 15, strength: 4, by: "salvage" };
    const { id } = afloat(game, { by: "salvage", why: "attack", to: holding.island });
    addBoat(game, "patrol", {}, { flag: "salvage", fleet: id });
    const s = new Session(game);
    play(s, 2);
    expect(game.stake?.what).toBe("raid");
    expect(s.aside).toBe(`${ATTACK.meets("the Company")} ${BATTLE.first.them}`);
  });

  it("and the port's own, when you attack it", () => {
    const { game } = gameInPort();
    Object.assign(game.ship, { kind: "cutter", hands: 10, gear: ["muskets"] });
    const s = new Session(game);
    s.order({ type: "assault" });
    expect(s.scene?.fighters.map((f) => f.look)).toEqual(["player", "trader"]);
    expect(s.aside).toBe(`${SENT_WORDS.militia} ${BATTLE.first.you}`);
  });

  it("keeps news of the islands until it is over", () => {
    const { game } = gameAtHolding();
    const [other] = emptyIslands(game).slice(-1);
    hold(game, other?.id ?? -1, { stability: 40 });
    const s = new Session(game);
    joinBattle(game, addBoat(game, "pirate"));
    s.scene = sceneOf(game);
    s.notices = [];
    const news: GameEvent = {
      type: "stage",
      island: other?.id ?? -1,
      stage: "grumbling",
      worse: true,
    };
    Object.assign(game.holdings[1] ?? {}, { stage: "grumbling" });
    answer(s, { type: "battle", act: { do: "brace" } }, [news]);
    expect(said(s)).toEqual([]);
    game.battle = null;
    s.leaveFight();
    play(s, 0.1);
    // And where the ship is, which is news as well.
    expect(said(s).filter((n) => n.includes("grumbling"))).toHaveLength(1);
  });

  it("doesn't leave time owed at a stop to be made up afterwards", () => {
    const s = new Session(newGame("owed"));
    s.setSpeed(4);
    let ticks = 0;
    sim.step = (game) => {
      ticks++;
      if (ticks === 1) meet(game, addBoat(game, "trader"));
      return [];
    };
    s.frame(100); // twelve ticks' worth, stopped by the first
    expect(ticks).toBe(1);
    s.game.meeting = null;
    s.setSpeed(1);
    s.frame(1);
    expect(ticks).toBeLessThanOrEqual(2);
  });

  it("isn't hurried along by letting go of the tiller", () => {
    const { s } = refuse("tiller");
    const left = s.pending.length;
    s.order({ type: "rudder", to: 0 });
    expect(s.pending).toHaveLength(left);
  });

  it("leaves no wake across the gap to where the ship comes out of it", () => {
    const s = new Session(newGame("wake"));
    Object.assign(s.game.ship, { x: 3000, y: 0, anchored: false, sail: 2 });
    play(s, 4);
    expect(s.wake.length).toBeGreaterThan(1);
    joinBattle(s.game, addBoat(s.game, "pirate"));
    s.scene = sceneOf(s.game);
    answer(s, act("end"), [{ type: "battle-over", how: "fled" }], (g) => {
      g.battle = null;
      g.ship.x += 5000;
    });
    s.showRest();
    s.leaveFight();
    expect(s.wake).toEqual([]);
    expect(s.shipNow().x).toBe(s.game.ship.x);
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
