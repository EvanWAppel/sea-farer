import { afterEach, describe, expect, it, vi } from "vitest";
import { crewName, officialName } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { CAPTAIN_NEWS, OFFER } from "../../src/content/captain-words";
import { ENVOY } from "../../src/content/power-words";
import { STANDING_WORDS, STANDINGS, type Standing } from "../../src/content/standing";
import { NOTICE } from "../../src/content/text";
import type { Game, GameEvent } from "../../src/sim/game";
import { powerOf } from "../../src/sim/powers";
import { type Captain, ticksIn } from "../../src/sim/state";
import { atWar, neighbours } from "../helpers/dealings";
import { addBoat, joinBattle } from "../helpers/fight";
import { layUp } from "../helpers/fleet";
import { anchorHome } from "../helpers/game";
import { gameInPort } from "../helpers/ports";
import { commission } from "../helpers/routes";

// Orders are carried out as they are. What happens by itself is up to each test.
const sim = vi.hoisted(() => ({ happens: null as ((game: Game) => GameEvent[]) | null }));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    step: (game: Game) => {
      game.tick++;
      const events = sim.happens?.(game) ?? [];
      sim.happens = null;
      return events;
    },
  };
});
afterEach(() => {
  sim.happens = null;
});

const NAMES = ["Ada Quill", "Bo Marl", "Cass Wren", "Dov Pike"] as const;
/** At home, with four captains and an order each. */
function start() {
  const game = neighbours();
  anchorHome(game);
  const all = NAMES.map((name, i) =>
    commission(game, game.home, { name, called: `Ship ${i}`, order: { kind: "escort" } }),
  ) as [Captain, Captain, Captain, Captain];
  const s = new Session(game);
  s.notices = [];
  return { game, s, all };
}
function meanwhile(s: Session, what: (game: Game) => GameEvent[]) {
  sim.happens = what;
  s.frame(40);
}
const happens = (s: Session, ...events: GameEvent[]) => meanwhile(s, () => events);
const said = (s: Session) => s.notices.map((n) => n.text);
const later = (s: Session) => s.frame(40);

/** Their mood changes, and is news. */
const turns = (captain: Captain, loyalty: number, mood: "content" | "sour" | "for-sale") => () => {
  captain.loyalty = loyalty;
  return [{ type: "captain-mood", id: captain.id, mood }] as GameEvent[];
};
/** They are gone, one way or another. */
const goes =
  (captain: Captain, event: GameEvent, also: GameEvent[] = []) =>
  (game: Game) => {
    game.captains = game.captains.filter((c) => c !== captain);
    return [...also, event];
  };

describe("news of captains", () => {
  it("says who is unhappy and why, in one notice for all of them", () => {
    const { s, all } = start();
    all[0].order = null;
    all[1].owed = 6;
    meanwhile(s, turns(all[0], 30, "sour"));
    expect(said(s)).toEqual(["Ada Quill is unhappy: there is nothing to do."]);
    meanwhile(s, turns(all[1], 30, "sour"));
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill and Bo Marl are unhappy/)]);
  });

  it("stops the hurry if it is bad, and not if it is good", () => {
    const { s, all } = start();
    s.speed = 4;
    meanwhile(s, turns(all[0], 50, "content"));
    expect(s.speed).toBe(4);
    meanwhile(s, turns(all[0], 30, "sour"));
    expect(s.speed).toBe(1);
  });

  it("takes back what isn't so any more", () => {
    const { s, all } = start();
    meanwhile(s, turns(all[0], 30, "sour"));
    meanwhile(s, turns(all[0], 15, "for-sale"));
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill would listen to an offer/)]);
    meanwhile(s, turns(all[0], 25, "sour"));
    expect(said(s)).toEqual([
      "Ada Quill is only unhappy now, and not looking for other offers. It's a start.",
    ]);
    meanwhile(s, turns(all[0], 50, "content"));
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill is content again/)]);
  });

  it("says where somebody went, and what they took", () => {
    const { game, s, all } = start();
    const gone = (c: Captain, by: "bureau" | null, ship: boolean): GameEvent => ({
      type: "captain-gone",
      name: c.name,
      called: c.called,
      by,
      ship,
    });
    meanwhile(s, goes(all[0], gone(all[0], "bureau", true)));
    expect(said(s)[0]).toMatch(/^Ada Quill has gone over to the Bureau, and taken the Ship 0/);
    s.notices = [];
    all[1].island = game.holdings[0]?.island ?? 0;
    meanwhile(s, goes(all[1], gone(all[1], null, false)));
    // The log's, so it is the crew's name for the place.
    expect(said(s)[0]).toContain(`Ship 1 was left at ${crewName(game, all[1].island)}`);
    expect(said(s)[0]).not.toContain(officialName(game, all[1].island));
    s.notices = [];
    meanwhile(s, goes(all[2], { type: "captain-sunk", name: "Cass Wren", called: "Ship 2" }));
    expect(said(s)[0]).toMatch(/^The Ship 2 has gone down, and Cass Wren/);
  });

  it("tells of raids, with one that sinks somebody told once", () => {
    const { s, all } = start();
    const raid = (id: number, won: boolean, coin = 0): GameEvent => ({
      type: "captain-raid",
      id,
      on: "salvage",
      won,
      coin,
    });
    happens(s, raid(all[0].id, true, 24));
    expect(said(s)[0]).toBe("Ada Quill has robbed the Company blind, and sent home 24 coin.");
    happens(s, raid(all[1].id, true, 10));
    expect(said(s)).toEqual(["Raids that came off: Ada Quill (24 coin) and Bo Marl (10 coin)."]);
    s.notices = [];
    const sunk: GameEvent = { type: "captain-sunk", name: "Bo Marl", called: "Ship 1" };
    meanwhile(s, goes(all[1], sunk, [raid(all[1].id, false)]));
    expect(said(s)).toEqual([expect.stringMatching(/^Bo Marl raided the Company/)]);
  });

  it("waits for the player's own trouble to be over", () => {
    const { s, all } = start();
    happens(s, { type: "holed" });
    meanwhile(s, turns(all[0], 15, "for-sale"));
    expect(said(s)).toEqual([NOTICE.holed]);
    s.notices = [];
    later(s);
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill would listen/)]);
  });

  it("never pushes out trouble, and is there when that has gone", () => {
    const { s, all } = start();
    for (const text of ["one", "two", "three"]) s.notify(text, 9000, { urgent: true });
    meanwhile(s, turns(all[0], 15, "for-sale"));
    expect(said(s)).toEqual(["one", "two", "three"]);
    s.notices = s.notices.slice(1);
    later(s);
    expect(said(s)).toHaveLength(3);
    // And makes way for more of it.
    s.notify("four", 9000, { urgent: true });
    expect(said(s)).toEqual(["two", "three", "four"]);
  });

  it("waits for a fight to be over", () => {
    const { game, all } = start();
    joinBattle(game, addBoat(game, "pirate"));
    const fighting = new Session(game);
    fighting.notices = [];
    expect(fighting.scene).not.toBeNull();
    meanwhile(fighting, turns(all[0], 15, "for-sale"));
    expect(said(fighting)).toEqual([]);
    game.battle = null;
    fighting.leaveFight();
    later(fighting);
    expect(said(fighting)).toEqual([expect.stringMatching(/^Ada Quill would listen/)]);
  });
});

describe("news of crews that have got better at it, or worse", () => {
  const [, able, seasoned] = STANDINGS as readonly [Standing, Standing, Standing];
  const learns =
    (...all: { xp: number }[]) =>
    () => {
      for (const ship of all) ship.xp = able.from;
      return [];
    };

  it("is said of a captain's, and of several in one notice, and stops nobody", () => {
    const { s, all } = start();
    s.speed = 4;
    meanwhile(s, learns(all[0].ship));
    expect(said(s)).toEqual([CAPTAIN_NEWS.crew("Ada Quill", able.name, able.about)]);
    meanwhile(s, learns(all[1].ship));
    expect(said(s)).toEqual([CAPTAIN_NEWS.crewMany("Ada Quill's (able) and Bo Marl's (able)")]);
    expect(s.speed).toBe(4);
    // Once.
    s.notices = [];
    later(s);
    expect(said(s)).toEqual([]);
  });

  it("is said of one that has lost those who knew how, and stops nobody", () => {
    const { game, s, all } = start();
    s.speed = 4;
    for (const { ship } of [game, all[0], all[1]]) ship.xp = seasoned.from;
    meanwhile(s, learns(all[0].ship));
    expect(said(s)).toEqual([CAPTAIN_NEWS.crewFell("Ada Quill", able.name)]);
    meanwhile(s, learns(all[1].ship));
    const crews = "Ada Quill's (able) and Bo Marl's (able)";
    expect(said(s)).toEqual([CAPTAIN_NEWS.crewFellMany(crews)]);
    expect(s.speed).toBe(4);
    s.notices = [];
    meanwhile(s, learns(game.ship));
    expect(said(s)).toEqual([STANDING_WORDS.fell(able.name)]);
    // Once.
    s.notices = [];
    later(s);
    expect(said(s)).toEqual([]);
    for (const text of [STANDING_WORDS.fell(able.name), CAPTAIN_NEWS.crewFell("Ada", able.name)])
      expect(text).toMatch(/crew counts as able again\. [A-Z]/);
  });

  it("isn't said of one that knows less, and is still as good", () => {
    const { game, s } = start();
    game.ship.xp = seasoned.from + 200;
    meanwhile(s, () => {
      game.ship.xp = seasoned.from;
      return [];
    });
    expect(said(s)).toEqual([]);
  });

  it("is taken back when it isn't so any more", () => {
    const { s, all } = start();
    meanwhile(s, learns(all[0].ship));
    meanwhile(s, () => {
      all[0].ship.xp = 0;
      return [];
    });
    expect(said(s)).toEqual([CAPTAIN_NEWS.crewFell("Ada Quill", "Green")]);
  });

  it("isn't said of a ship that was given to somebody, or that the player changed to", () => {
    const { game, s, all } = start();
    meanwhile(s, () => {
      Object.assign(all[1], { called: "Late Ledger", ship: { ...all[1].ship, xp: seasoned.from } });
      return [];
    });
    expect(said(s)).toEqual([]);
    meanwhile(s, () => {
      game.called = "Prudent Offer";
      game.ship.xp = seasoned.from;
      return [];
    });
    expect(said(s)).toEqual([]);
    layUp(game, "cutter");
    s.order({ type: "take-ship", which: 0 });
    expect(game.ship).toMatchObject({ kind: "cutter", xp: 0 });
    expect(said(s)).toEqual([]);
  });

  it("is said of the player's own", () => {
    const { game, s } = start();
    meanwhile(s, learns(game.ship));
    expect(said(s)).toEqual([STANDING_WORDS.reached(able.name, able.about)]);
  });
});

describe("an order that ends by itself", () => {
  const over =
    (why: "island" | "peace", ...captains: Captain[]) =>
    (): GameEvent[] =>
      captains.map((c) => {
        c.order = null;
        return { type: "captain-idle", id: c.id, why };
      });

  it("is said with why, in one notice for everybody it is so of", () => {
    const { s, all } = start();
    s.speed = 4;
    meanwhile(s, over("island", all[0]));
    expect(said(s)).toEqual([
      expect.stringMatching(/^Ada Quill has nothing to do: the island .* isn't yours any more/),
    ]);
    expect(s.speed).toBe(1);
    meanwhile(s, over("island", all[1], all[2]));
    expect(said(s)).toEqual([
      expect.stringMatching(/^Ada Quill, Bo Marl and Cass Wren have nothing to do: the island/),
    ]);
    meanwhile(s, over("peace", all[3]));
    expect(said(s)[1]).toMatch(/^Dov Pike has nothing to do: the war is over/);
  });

  it("is taken back once there is something to do, or they are leaving anyway", () => {
    const { s, all } = start();
    meanwhile(s, over("peace", all[0], all[1]));
    expect(said(s)[0]).toMatch(/^Ada Quill and Bo Marl have nothing to do: the war is over/);
    s.order({ type: "order-captain", id: all[0].id, order: { kind: "escort" } });
    expect(said(s)[0]).toMatch(/^Bo Marl has nothing to do/);
    all[1].loyalty = 0;
    later(s);
    expect(said(s).filter((t) => t.includes("nothing to do"))).toEqual([]);
  });
});

describe("the captains' pay", () => {
  const unpaid = (s: Session) => said(s).filter((t) => t === CAPTAIN_NEWS.unpaid);

  it("is told of once when it stops, and again only if there has been some", () => {
    const { game, s, all } = start();
    all[0].owed = 5;
    later(s);
    // There is coin, so it is on its way.
    expect(unpaid(s)).toEqual([]);
    game.coin = 0;
    s.speed = 4;
    later(s);
    expect(unpaid(s)).toHaveLength(1);
    expect(s.speed).toBe(1);
    s.notices = [];
    all[1].owed = 5;
    later(s);
    // A coin or two that is gone at once isn't pay.
    Object.assign(all[0], { owed: 0 });
    Object.assign(all[1], { owed: 0 });
    game.coin = 1;
    later(s);
    game.coin = 0;
    all[0].owed = 1;
    later(s);
    expect(unpaid(s)).toEqual([]);
    all[0].owed = 0;
    game.coin = 100;
    later(s);
    game.coin = 0;
    all[0].owed = 1;
    later(s);
    expect(unpaid(s)).toHaveLength(1);
    // And it goes once they have been paid.
    all[0].owed = 0;
    later(s);
    expect(unpaid(s)).toEqual([]);
  });
});

describe("an offer for a captain", () => {
  const offered = () => {
    const { game, s, all } = start();
    s.setSpeed(4);
    meanwhile(s, () => {
      const until = game.tick + ticksIn(1.5);
      all[0].loyalty = 10;
      all[0].offer = { by: "bureau", coin: 60, until };
      return [{ type: "captain-offer", id: all[0].id, by: "bureau", coin: 60 }];
    });
    return { game, s, all };
  };

  it("is up until it is answered, and stops the hurry", () => {
    const { s, all, game } = offered();
    expect(s.speed).toBe(1);
    expect(s.offer).toMatchObject({ id: all[0].id, title: "The Bureau would like Ada Quill" });
    s.order({ type: "match-offer", id: all[0].id });
    expect(s.offer).toBeNull();
    expect(game.coin).toBe(940);
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill is staying/)]);
  });

  it("can be put aside, which is not the same as the next one", () => {
    const { game, s, all } = offered();
    all[1].offer = { by: "salvage", coin: 50, until: game.tick + ticksIn(1.5) };
    s.putOffer();
    expect(s.offer?.id).toBe(all[1].id);
    s.putOffer();
    expect(s.offer).toBeNull();
    expect(s.offers).toBe(2);
    all[0].offer = { by: "bureau", coin: 60, until: game.tick + ticksIn(9) };
    expect(s.offer?.id).toBe(all[0].id);
  });

  it("is answered with a key after any envoy, and never while it is out of sight", () => {
    const { game, s, all } = offered();
    const { coin } = game;
    const salvage = powerOf(game, "salvage");
    salvage.wants = { what: "pact", coin: 0, until: game.tick + ticksIn(1.5) };
    s.answer(false);
    expect(salvage.wants).toBeNull();
    expect(all[0].offer).not.toBeNull();
    s.answer(false);
    expect(s.offer).toBeNull();
    s.answer(true);
    expect(game.coin).toBe(coin);
    expect(said(s).at(-1)).toBe(OFFER.hidden);
    all[0].offer = { by: "bureau", coin: 60, until: game.tick + ticksIn(9) };
    s.answer(true);
    expect(game.coin).toBe(coin - 60);
    s.answer(true);
    expect(said(s).at(-1)).toBe(ENVOY.nobody);
  });

  it("is somebody else waiting, once there is another, or an envoy", () => {
    const { game, s, all } = offered();
    const ada = s.waiting;
    expect(ada).not.toBeNull();
    later(s);
    expect(s.waiting).toBe(ada);
    all[1].offer = { by: "salvage", coin: 50, until: game.tick + ticksIn(1.5) };
    s.putOffer();
    const bo = s.waiting;
    const salvage = powerOf(game, "salvage");
    salvage.wants = { what: "pact", coin: 0, until: game.tick + ticksIn(1.5) };
    expect(new Set([ada, bo, s.waiting, null]).size).toBe(4);
    s.answer(false);
    s.answer(false);
    expect(s.waiting).toBeNull();
  });

  it("waits for an envoy to go first", () => {
    const { game, s } = offered();
    const [power] = game.powers;
    if (power) power.wants = { what: "tribute", coin: 5, until: game.tick + ticksIn(1) };
    expect(s.envoy).not.toBeNull();
    expect(s.offer).toBeNull();
  });
});

describe("telling captains things", () => {
  const answers = (s: Session) => s.notices.filter((n) => n.reply).map((n) => n.text);

  it("gets an answer to every letter", () => {
    const { game, s, all } = start();
    const [{ id }] = all;
    s.order({ type: "order-captain", id, order: { kind: "escort" } });
    expect(answers(s)).toEqual(["Ada Quill has your letter. Escort, with you."]);
    s.order({ type: "order-captain", id, order: null });
    expect(answers(s)).toEqual([
      expect.stringMatching(/sit on their ass until told something else/),
    ]);
    layUp(game, "brig", { hands: 9 }, { called: "Late Ledger" });
    s.order({ type: "promote", id, which: 0 });
    expect(answers(s)).toEqual([expect.stringMatching(/^Ada Quill has the Late Ledger now/)]);
    s.order({ type: "pay-off", id });
    expect(said(s)).toEqual([expect.stringMatching(/^Ada Quill has been paid off/)]);
    expect(said(s)[0]).toContain("Late Ledger is laid up at home");
  });

  it("says why not, in words that fit", () => {
    const { game, s, all } = start();
    s.order({ type: "order-captain", id: all[0].id, order: { kind: "raid", on: "bureau" } });
    expect(answers(s)).toEqual([expect.stringMatching(/isn't possible any more/)]);
    atWar(game, "bureau");
    s.order({ type: "order-captain", id: all[0].id, order: { kind: "raid", on: "bureau" } });
    expect(answers(s)).toEqual(["Ada Quill has your letter. Raiding the Bureau."]);
  });

  it("says where to give a new one orders", () => {
    const { game, port, s } = applying();
    s.order({ type: "hire-captain", which: 0 });
    expect(game.captains).toHaveLength(1);
    expect(port.bridge?.captain).toBeNull();
    expect(answers(s)).toEqual([expect.stringMatching(/^Dov Pike has the Late Ledger.*\(K\)/)]);
  });
});

function applying() {
  const { game, port } = gameInPort();
  port.bridge = { captain: { name: "Dov Pike", habit: "grand" }, until: ticksIn(99) };
  game.coin = 500;
  layUp(game, "brig", { hands: 20 }, { called: "Late Ledger" });
  const s = new Session(game);
  s.notices = [];
  return { game, port, s };
}
