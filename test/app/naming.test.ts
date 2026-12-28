import { afterEach, describe, expect, it, vi } from "vitest";
import { crewName, crewRegion, officialName, officialRegion } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { crewPlace, placeName } from "../../src/app/ships";
import { endingOf } from "../../src/app/words";
import { inside } from "../../src/content/empire-words";
import { NOTICE, PLACE } from "../../src/content/text";
import { HULL } from "../../src/content/tuning";
import { type Game, type GameEvent, newGame } from "../../src/sim/game";
import { addBoat, meet } from "../helpers/fight";
import { gameAtHome } from "../helpers/fleet";
import { gameInPort } from "../helpers/ports";
import { hold, islandsOut } from "../helpers/upkeep";

// What the simulation answers is up to each test: this is about what a place is called in the telling.
const sim = vi.hoisted(() => ({ events: [] as GameEvent[], answers: [] as GameEvent[] }));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    step: (game: Game) => {
      game.tick++;
      return sim.events.splice(0);
    },
    obey: (...[game, command]: Parameters<typeof real.obey>) =>
      sim.answers.length > 0 ? sim.answers.splice(0) : real.obey(game, command),
  };
});
afterEach(() => {
  sim.events = [];
  sim.answers = [];
});

/** What is said when these things happen at sea. */
const told = (s: Session, ...events: GameEvent[]): string => {
  s.notices = [];
  sim.events = events;
  s.frame(40);
  return s.notices.map((n) => n.text).join(" ");
};

/** Somewhere that isn't home, by both its names. */
function somewhere(game: Game) {
  const [island = 0] = islandsOut(game, "inner");
  return { island, name: officialName(game, island), nick: crewName(game, island) };
}

describe("what the log calls a place", () => {
  it("is the crew's name for an island the boat has run into, however hard", () => {
    const game = gameAtHome();
    const s = new Session(game);
    const { island, name, nick } = somewhere(game);
    const hits = [
      [0, NOTICE.aground],
      [1, NOTICE.struck],
      [HULL.worst, NOTICE.cracked],
    ] as const;
    for (const [damage, words] of hits) {
      const said = told(s, { type: "aground", island, damage });
      expect(said).toBe(words(nick));
      expect(said).not.toContain(name);
    }
  });

  it("is both names the first time a region is entered, and the crew's after that", () => {
    const game = gameAtHome();
    const s = new Session(game);
    const [name, nick] = [officialRegion(game, 1), crewRegion(game, 1)];
    // In the middle of a sentence, "The" is "the".
    expect(told(s, { type: "entered-region", region: 1 })).toBe(
      NOTICE.enteredFirst(inside(name), nick),
    );
    expect(told(s, { type: "entered-region", region: 1 })).toBe(NOTICE.entered(inside(nick)));
    // Somewhere else is new again.
    expect(told(s, { type: "entered-region", region: 2 })).toBe(
      NOTICE.enteredFirst(inside(officialRegion(game, 2)), crewRegion(game, 2)),
    );
    // And the two names are told once more to somebody who has only just sat down.
    expect(told(new Session(game), { type: "entered-region", region: 1 })).toContain(name);
  });

  it("is the crew's name for the port the player washes up in, whatever lost them the boat", () => {
    const { game, port } = gameInPort();
    const s = new Session(game);
    const [name, nick] = [officialName(game, port.island), crewName(game, port.island)];
    expect(told(s, { type: "sunk" })).toBe(NOTICE.sunk(nick));
    expect(told(s, { type: "lost-over-rim" })).toBe(NOTICE.lost(nick));
    expect(told(s, { type: "sunk" })).not.toContain(name);
  });

  it("is the crew's name for where a ship of the player's has been left", () => {
    const game = gameAtHome();
    const s = new Session(game);
    const { island, name, nick } = somewhere(game);
    hold(game, island);
    const at = { called: "Late Ledger", hull: "sloop", island } as const;
    for (const type of ["launched", "brought-in"] as const) {
      const said = told(s, { type, ...at });
      expect(said).toContain(nick);
      expect(said).not.toContain(name);
    }
  });
});

describe("what people alongside call a place", () => {
  /** A trader alongside, who says whatever the test has them say. */
  function alongside() {
    const game = newGame("talk");
    meet(game, addBoat(game, "trader"));
    const s = new Session(game);
    const says = (event: GameEvent): string => {
      s.notices = [];
      s.aside = null;
      sim.answers = [event];
      s.order({ type: "talk" });
      return [s.aside, ...s.notices.map((n) => n.text)].join(" ");
    };
    return { game, says };
  }

  it("is the crew's name, with the chart's beside it when they send the player there", () => {
    const { game, says } = alongside();
    const { island, name, nick } = somewhere(game);
    expect(says({ type: "rumour", island })).toContain(PLACE.charted(nick, name));
    const news = { island, what: "blight", good: "fibre", times: 1.8 } as const;
    expect(says({ type: "gossip", news })).toContain(
      `They were at ${PLACE.charted(nick, name)} lately.`,
    );
  });
});

describe("what the working parts call a place", () => {
  it("is the chart's name where something aboard wants to be taken", () => {
    const game = newGame("where");
    const { island, name, nick } = somewhere(game);
    const says = endingOf(game, { id: "passenger", until: null, to: island });
    expect(says).toContain(name);
    expect(says).not.toContain(nick);
  });

  it("is the chart's name in a list or an order, and the crew's in the log, home being home in both", () => {
    const game = gameAtHome();
    const { island, name, nick } = somewhere(game);
    Object.assign(game.world.islands.find((i) => i.id === island) ?? {}, {
      name: "The Hollow Tooth",
      nick: "The Bung Hole",
    });
    expect([name, nick]).not.toContain("The Hollow Tooth");
    expect(placeName(game, island)).toBe("the Hollow Tooth");
    expect(crewPlace(game, island)).toBe("the Bung Hole");
    expect([placeName(game, game.home), crewPlace(game, game.home)]).toEqual(["home", "home"]);
  });
});
