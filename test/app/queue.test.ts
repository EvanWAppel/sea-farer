import { describe, expect, it } from "vitest";
import { noteFor } from "../../src/app/pages";
import { jobName, queueHere, queueLine, queueOf } from "../../src/app/queue";
import { Session } from "../../src/app/session";
import { cuesFor } from "../../src/app/sounds";
import { ASHORE } from "../../src/content/empire-words";
import { REFIT } from "../../src/content/fleet-words";
import { HARBOUR_LEVELS } from "../../src/content/harbour";
import { LEVEL_WORDS, QUEUE_BARS, QUEUE_WORDS } from "../../src/content/levels";
import { SOUNDS } from "../../src/content/sounds";
import { PORT, REFUSED } from "../../src/content/text";
import { xpFor } from "../../src/sim/experience";
import { ticksIn } from "../../src/sim/state";
import { command } from "../helpers/captains";
import { gameAtHome, gameAtYard, layUp } from "../helpers/fleet";
import { setHome } from "../helpers/harbour";

const FRAME = 1000 / 60;

describe("a queue in words", () => {
  it("calls each thing on it by its name", () => {
    expect(jobName({ recipe: "planks", ticks: 5 })).toBe("Saw planks");
    expect(jobName({ hull: "cutter", called: "Plain Kettle", ticks: 5 })).toBe(
      QUEUE_WORDS.hull("Cutter", "Plain Kettle"),
    );
    expect(jobName({ hull: "cutter", called: "Plain Kettle", ticks: 5 })).toContain("Plain Kettle");
    for (const [i, { name }] of HARBOUR_LEVELS.entries())
      expect(jobName({ level: i + 1, ticks: 5 })).toBe(QUEUE_WORDS.level(name));
    expect(() => jobName({ level: 9, ticks: 5 })).toThrow();
  });

  it("says what is made, what is in hand and for how long, and what waits and how big a job it is", () => {
    const jobs = [
      { recipe: "sails", ticks: 0 },
      { recipe: "planks", ticks: 0, left: 2 },
      { recipe: "canvas", ticks: ticksIn(0.5) },
      { hull: "sloop", called: "Next One", ticks: ticksIn(4) },
      { level: 2, ticks: ticksIn(1) },
    ] as const;
    expect(queueOf(gameAtHome(), { jobs: [...jobs], benches: 1 })).toEqual([
      { which: 0, name: "Better sails", state: "made", standing: PORT.ready(0) },
      { which: 1, name: "Saw planks", state: "made", standing: ASHORE.noRoom },
      { which: 2, name: "Weave canvas", state: "hand", standing: "Ready in 0.5 days." },
      {
        which: 3,
        name: QUEUE_WORDS.hull("Sloop", "Next One"),
        state: "waiting",
        standing: "4 days",
      },
      { which: 4, name: QUEUE_WORDS.level("Jetty"), state: "waiting", standing: "1 day" },
    ]);
    // With a second bench, the hull is in hand as well.
    const two = queueOf(gameAtHome(), { jobs: [...jobs], benches: 2 });
    expect(two.map((q) => q.state)).toEqual(["made", "made", "hand", "hand", "waiting"]);
    expect(two[3]?.standing).toBe("Ready in 4.0 days.");
  });

  it("says which ship an engine is for, and why it isn't in it yet", () => {
    const game = gameAtHome();
    const mine = game.called;
    const says = (called: string) => {
      const job = { drive: "steam", for: called, ticks: 0 } as const;
      const [it] = queueOf(game, { jobs: [job], benches: 1 });
      expect(it?.name).toBe(QUEUE_WORDS.refitFor("Steam", called));
      return it?.standing;
    };
    layUp(game, "sloop", {}, { called: "Laid Up" });
    command(game, {}).called = "Led";
    expect(says(mine)).toBe(REFIT.waits(mine));
    expect(says("Laid Up")).toBe(REFIT.waits("Laid Up"));
    expect(says("Led")).toBe(REFIT.led("Led"));
    expect(says("Long Gone")).toBe(REFIT.gone("Long Gone"));
    game.ship.drive = "steam";
    expect(says(mine)).toBe(REFIT.same(mine));
  });

  it("is one line from elsewhere: the first thing on it, and how many are behind", () => {
    const fleet = gameAtHome();
    expect(queueLine(fleet, { jobs: [], benches: 1 })).toBeNull();
    const planks = { recipe: "planks", ticks: ticksIn(0.5) } as const;
    expect(queueLine(fleet, { jobs: [planks], benches: 1 })).toBe("Saw planks. Ready in 0.5 days.");
    expect(queueLine(fleet, { jobs: [planks, planks, planks], benches: 1 })).toBe(
      `Saw planks. Ready in 0.5 days. ${QUEUE_WORDS.behind(2)}`,
    );
  });

  it("says how much of the room at the place the ship is at is taken, and nothing at sea", () => {
    const game = gameAtHome();
    game.xp = xpFor(2);
    game.jobs = [
      { recipe: "planks", ticks: 9 },
      { recipe: "muskets", ticks: 9 },
    ];
    expect(queueHere(game)).toMatchObject({ room: QUEUE_WORDS.room(3, 8) });
    expect(queueHere(game)?.items.map((q) => q.state)).toEqual(["hand", "waiting"]);
    expect(QUEUE_WORDS.room(3, 8)).toBe("3 of 8 spaces");
    game.ship.anchored = false;
    expect(queueHere(game)).toBeNull();
    // An island's queue is its own.
    const { game: away, holding } = gameAtYard(["workshop"]);
    away.jobs = [{ recipe: "planks", ticks: 9 }];
    holding.jobs = [{ recipe: "canvas", ticks: 9 }];
    expect(queueHere(away)?.items.map((q) => q.name)).toEqual(["Weave canvas"]);
  });

  it("notes beside the workshop's tab how long what is in hand will be", () => {
    const game = gameAtHome();
    const idle = noteFor(game, "workshop");
    game.jobs = [
      { recipe: "sails", ticks: 0 },
      { recipe: "planks", ticks: ticksIn(0.5) },
      { recipe: "planks", ticks: ticksIn(2) },
    ];
    expect(noteFor(game, "workshop")).not.toBe(idle);
    expect(noteFor(game, "workshop")).toContain("0.5");
    setHome(game, 1);
    game.jobs = [{ recipe: "sails", ticks: 0 }];
    expect(noteFor(game, "workshop")).toBe(idle);
  });

  it("has words for every way an order about it is refused", () => {
    for (const why of ["queue-full", "level", "started"] as const) {
      expect(REFUSED[why]).toBe(QUEUE_BARS[why]);
      expect(REFUSED[why].length).toBeGreaterThan(20);
    }
    expect(Object.keys(QUEUE_WORDS.categories)).toHaveLength(6);
  });
});

describe("a level reached", () => {
  /** A session one island short of the next level, at anchor beside an island nobody holds. */
  function nearly() {
    const { game, holding } = gameAtYard(["harbour"]);
    game.xp = xpFor(3) - 1;
    const session = new Session(game);
    session.notices = [];
    return { game, holding, session };
  }

  /** Sail on at double speed until something is said, and cross into the next level on the way. */
  function reach() {
    const made = nearly();
    const { game, session } = made;
    game.xp = xpFor(3) - 0.0001;
    game.ship.anchored = false;
    Object.assign(game.ship, { sail: 2, speed: 60 });
    session.setSpeed(2);
    for (let i = 0; i < 120 && session.levelled === null; i++) session.frame(FRAME);
    return made;
  }

  it("is said in the log, in the crew's words, and changes no speed", () => {
    const { session } = reach();
    const said = session.notices.filter((n) => n.text === LEVEL_WORDS.reached(3));
    expect(said).toHaveLength(1);
    expect(said[0]?.urgent).toBeUndefined();
    expect([session.speed, session.paused]).toEqual([2, false]);
    expect(LEVEL_WORDS.reached(3)).toContain("Level 3");
    expect(LEVEL_WORDS.level(3)).toBe("Level 3");
  });

  it("is told on a card, which time waits for until it is put away", () => {
    const { game, session } = reach();
    expect(session.levelled).toEqual({ from: 2, to: 3 });
    const tick = game.tick;
    for (let i = 0; i < 30; i++) session.frame(FRAME);
    expect(game.tick).toBe(tick);
    session.closeLevel();
    expect(session.levelled).toBeNull();
    for (let i = 0; i < 30; i++) session.frame(FRAME);
    expect(game.tick).toBeGreaterThan(tick);
    // It was said once, and isn't said again.
    expect(session.notices.filter((n) => n.text === LEVEL_WORDS.reached(3))).toHaveLength(1);
    expect(session.levelled).toBeNull();
  });

  it("waits behind a page that is open, and what is said there goes to that page", () => {
    const { session } = nearly();
    expect(session.aside).toBeNull();
    session.held = true;
    session.tell("Planks is on the queue.");
    expect(session.aside).toBe("Planks is on the queue.");
    expect(session.notices).toEqual([]);
  });

  it("is heard, with a sound of its own that is no louder than a notice", () => {
    const { session } = nearly();
    const cues = cuesFor({ what: "event", event: { type: "level", level: 3 } }, session);
    expect(cues.map((c) => c.sound)).toEqual(["level"]);
    expect(SOUNDS.level.rank).toBeLessThanOrEqual(SOUNDS.notice.rank);
  });
});
