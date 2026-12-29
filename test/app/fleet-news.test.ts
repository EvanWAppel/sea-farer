import { afterEach, describe, expect, it, vi } from "vitest";
import { newsOf } from "../../src/app/news";
import { officialName } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { FITTINGS } from "../../src/content/fittings";
import { BARS } from "../../src/content/fleet-words";
import { REFUSED } from "../../src/content/text";
import type { Game, GameEvent } from "../../src/sim/game";
import type { Person } from "../../src/sim/state";
import { addBoat, joinBattle } from "../helpers/fight";
import { gameAtHome } from "../helpers/fleet";
import { hold, islandsOut } from "../helpers/upkeep";

// What the simulation answers is up to each test: this is about what the player is told of it.
const sim = vi.hoisted(() => ({ events: [] as GameEvent[], fight: [] as GameEvent[] }));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    step: (game: Game) => {
      game.tick++;
      return sim.events.splice(0);
    },
    obey: (...[game, command]: Parameters<typeof real.obey>) =>
      sim.fight.length > 0 ? sim.fight.splice(0) : real.obey(game, command),
  };
});
afterEach(() => {
  sim.events = [];
});

const ada: Person = { name: "Ada Quill", role: "gunner", trait: "tidy", owed: 0 };
const told = (s: Session, ...events: GameEvent[]) => {
  s.notices = [];
  sim.events = events;
  s.frame(40);
  return s.notices.map((n) => n.text).join(" ");
};

describe("what is said about ships and people", () => {
  it("says something of every event, by name", () => {
    const game = gameAtHome();
    game.people = [ada];
    const s = new Session(game);
    const at = { called: "Late Ledger", hull: "sloop", island: game.home } as const;
    expect(told(s, { type: "launched", ...at })).toMatch(/Late Ledger.* at home.*sloop/);
    expect(told(s, { type: "brought-in", ...at })).toMatch(
      /Late Ledger.*brought in to home.*sloop/,
    );
    expect(told(s, { type: "person-lost", person: ada, how: "fight" })).toMatch(/Ada.*fight/);
    expect(told(s, { type: "person-lost", person: ada, how: "unpaid" })).toMatch(/Ada.*wages/);
    expect(told(s, { type: "part-saved", gear: "core" })).toMatch(/warm box is back in the locker/);
    s.setSpeed(4);
    expect(told(s, { type: "unpaid" })).toMatch(/owed wages/);
    // It needs seeing to.
    expect(s.speed).toBe(1);
  });

  it("says what a gadget does, the bad with the good, and where it went", () => {
    const game = gameAtHome();
    const s = new Session(game);
    const found: GameEvent = { type: "found-gadget", gear: "engine" };
    const locker = told(s, found);
    expect(locker).toContain(FITTINGS.engine.name.toLowerCase());
    expect(locker).toMatch(/But .*locker/);
    game.ship.gear.push("engine");
    expect(told(s, found)).toContain("fitted itself");
  });

  it("names the ships that went with an island", () => {
    const game = gameAtHome();
    const [a = 0, b = 0] = islandsOut(game, "inner");
    for (const island of [a, b]) hold(game, island);
    const lost = (island: number, ships?: string[]) =>
      ({ type: "holding-lost", island, why: "revolt", ...(ships && { ships }) }) as const;
    const one = newsOf(game, [lost(a, ["Late Ledger"])]).text;
    expect(one).toContain(officialName(game, a));
    expect(one).toContain("The Late Ledger was laid up there, and is gone too.");
    expect(newsOf(game, [lost(a, ["Late Ledger"]), lost(b, ["Civil Apology"])]).text).toContain(
      "The Late Ledger and the Civil Apology were laid up there",
    );
    expect(newsOf(game, [lost(a)]).text).not.toContain("laid up");
  });

  it("keeps what happened in a fight until the fight is over", () => {
    const game = gameAtHome();
    const boat = addBoat(game, "trader", { kind: "cutter", hands: 2 });
    joinBattle(game, boat);
    const s = new Session(game);
    expect(s.scene).not.toBeNull();
    s.notices = [];
    sim.fight = [{ type: "person-lost", person: ada, how: "fight" }];
    s.order({ type: "battle", act: { do: "end" } });
    expect(sim.fight).toEqual([]);
    expect(s.notices).toEqual([]);
    s.leaveFight();
    expect(s.notices.map((n) => n.text).join(" ")).toContain("Ada Quill");
    // Once is enough.
    s.leaveFight();
    expect(s.notices).toEqual([]);
  });

  it("answers a refused order in the words for that order", () => {
    const game = gameAtHome();
    const s = new Session(game);
    s.held = true;
    s.order({ type: "build-ship", hull: "skiff" });
    expect(s.aside).toBe(BARS["build-ship"].short);
    expect(BARS["build-ship"].short).not.toBe(REFUSED.short);
  });
});
