import { describe, expect, it } from "vitest";
import {
  bringsOf,
  harbourNote,
  holdingInWords,
  homeInWords,
  improvedLine,
  portInWords,
} from "../../src/app/harbour";
import { noteFor } from "../../src/app/pages";
import { officialName } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { barWords, whyNot } from "../../src/app/trial";
import { GOOD_IDS } from "../../src/content/goods";
import {
  a,
  HARBOUR_BARS,
  HARBOUR_LEVELS,
  HARBOUR_SCREEN,
  HARBOUR_WORDS,
} from "../../src/content/harbour";
import { REFUSED } from "../../src/content/text";
import { type Game, newGame } from "../../src/sim/game";
import { improving } from "../../src/sim/harbour";
import { ticksIn } from "../../src/sim/state";
import { anchorHome, noPowers } from "../helpers/game";
import { levelAt, setHome } from "../helpers/harbour";
import { emptyIslands, hold } from "../helpers/holdings";
import { nearlyDone, seasoned } from "../helpers/queue";

const FRAME = 1000 / 60;
const play = (s: Session, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) s.frame(FRAME);
};

/** At home, with plenty of everything in the stores. */
function richHome(): Game {
  const game = seasoned(newGame("Gasket Proper"));
  noPowers(game);
  anchorHome(game);
  for (const good of GOOD_IDS) game.stores[good] = 90;
  return game;
}

describe("the home harbour in words", () => {
  it("says in the log that a level is finished, and doesn't stop the game for it", () => {
    const game = richHome();
    const s = new Session(game);
    s.notices = [];
    s.order({ type: "improve" });
    expect(s.notices).toEqual([]);
    expect(improving(game)).not.toBeNull();
    nearlyDone(game);
    s.setSpeed(4);
    play(s, 1);
    expect(game.harbour.level).toBe(2);
    expect(improving(game)).toBeNull();
    const said = s.notices.filter((n) => n.text === HARBOUR_WORDS.improved("Jetty"));
    expect(said).toHaveLength(1);
    expect(said[0]?.urgent).toBeUndefined();
    expect([s.speed, s.paused]).toEqual([4, false]);
  });

  it("names the level that was reached", () => {
    for (const [i, { name }] of HARBOUR_LEVELS.entries())
      expect(improvedLine(i + 1)).toBe(HARBOUR_WORDS.improved(name));
    expect(() => improvedLine(HARBOUR_LEVELS.length + 1)).toThrow();
  });

  it("refuses in the harbour's own words", () => {
    for (const why of [
      "not-home",
      "improving",
      "top-level",
      "short",
      "level",
      "queue-full",
    ] as const)
      expect(whyNot("improve", why)).toBe(HARBOUR_BARS.improve[why]);
    expect(whyNot("improve", "short")).not.toBe(REFUSED.short);
    expect(whyNot("craft", "top-level")).toBe(REFUSED["top-level"]);
  });

  it("says why home can't be improved now, before the order is given", () => {
    const game = richHome();
    const order = { type: "improve" } as const;
    expect(barWords(game, order)).toBeNull();
    for (const good of GOOD_IDS) game.stores[good] = 0;
    expect(barWords(game, order)).toBe(HARBOUR_BARS.improve.short);
    game.xp = 0;
    expect(barWords(game, order)).toBe(HARBOUR_BARS.improve.level);
    game.jobs = [{ level: 2, ticks: 100 }];
    expect(barWords(game, order)).toBe(HARBOUR_BARS.improve.improving);
    setHome(game, HARBOUR_LEVELS.length);
    expect(barWords(game, order)).toBe(HARBOUR_BARS.improve["top-level"]);
    Object.assign(game.ship, { x: 0, y: 0 });
    expect(barWords(game, order)).toBe(HARBOUR_BARS.improve["not-home"]);
  });

  it("says what each level brings, from what the level is", () => {
    const brought = HARBOUR_LEVELS.slice(1).map((_, i) => bringsOf(levelAt(i + 1), levelAt(i + 2)));
    expect(brought[0]).toBe(HARBOUR_SCREEN.brings(HARBOUR_SCREEN.sites(50)));
    expect(brought[1]).toContain(HARBOUR_SCREEN.market);
    expect(brought[1]).toContain(HARBOUR_SCREEN.sites(20));
    expect(brought[2]).not.toContain(HARBOUR_SCREEN.market);
    expect(brought[3]).toContain(HARBOUR_SCREEN.yard);
    for (const words of brought) expect(words).toMatch(/^It brings .+\.$/);
    // A bench more is said where there is one (T-H22), and nowhere else.
    expect(brought[2]).toContain(HARBOUR_SCREEN.bench(2));
    expect(brought[3]).toContain(HARBOUR_SCREEN.bench(3));
    for (const words of brought.slice(0, 2)) expect(words).not.toMatch(/bench/i);
  });

  it("says nothing of a level that brings nothing new", () => {
    const same = levelAt(3);
    expect(bringsOf(same, same)).toBe("");
    const made = { ...levelAt(1), market: true, yard: true };
    expect(bringsOf(levelAt(1), made)).toBe(
      HARBOUR_SCREEN.brings(`${HARBOUR_SCREEN.market} and ${HARBOUR_SCREEN.yard}`),
    );
  });

  it("notes beside the page's name what could be built, or how long what is being built will be", () => {
    const game = richHome();
    expect(harbourNote(game)).toBe(HARBOUR_SCREEN.note.can);
    expect(noteFor(game, "home")).toBe(HARBOUR_SCREEN.note.can);
    game.jobs = [{ level: 2, ticks: ticksIn(1.5) }];
    expect(harbourNote(game)).toBe(HARBOUR_SCREEN.note.ready("Jetty", 1.5));
    expect(harbourNote(game)).toBe("jetty in 1.5 days");
    game.jobs = [];
    for (const good of GOOD_IDS) game.stores[good] = 0;
    expect(harbourNote(game)).toBeNull();
    setHome(game, HARBOUR_LEVELS.length);
    expect(harbourNote(game)).toBeNull();
  });

  it("puts the picture of home into words", () => {
    const game = richHome();
    expect(homeInWords(game)).toBe("Home, a landing");
    game.jobs = [{ level: 2, ticks: 100 }];
    expect(homeInWords(game)).toBe("Home, a landing, with a jetty going up");
    setHome(game, 5);
    expect(homeInWords(game)).toBe("Home, a great port");
  });

  it("puts the picture of an island of the player's into words, and of somebody else's harbour", () => {
    const game = richHome();
    const [island] = emptyIslands(game);
    if (!island) throw new Error("no islands");
    const name = officialName(game, island.id);
    const holding = hold(game, island.id);
    expect(holdingInWords(game, holding)).toBe(`${name}, with nothing built`);
    holding.buildings = ["fort", "storehouse", "harbour"];
    expect(holdingInWords(game, holding)).toBe(`${name}, with a fort, a storehouse and a harbour`);
    holding.building = { id: "hall", ready: game.tick + 100 };
    expect(holdingInWords(game, holding)).toBe(
      `${name}, with a fort, a storehouse and a harbour, a meeting hall going up`,
    );
    expect(portInWords(game, island.id)).toBe(`${name}, a harbour`);
  });

  it("says a or an as the name wants", () => {
    expect([a("Jetty"), a("Great Port"), a("Anchorage")]).toEqual([
      "a jetty",
      "a great port",
      "an anchorage",
    ]);
  });
});
