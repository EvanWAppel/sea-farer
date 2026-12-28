import { describe, expect, it } from "vitest";
import {
  EVENT_IDS,
  EVENTS,
  type EventId,
  HAPPENS,
  type Happening,
  type When,
} from "../../src/content/events";
import { HULL } from "../../src/content/tuning";
import { canHappen, isInTrouble, passEvents, placesNow, rest } from "../../src/sim/events";
import { type Game, newGame, obey, step } from "../../src/sim/game";
import { type GameEvent, ticksIn } from "../../src/sim/state";
import { atSea, bringAbout, goTo } from "../helpers/events";
import { ofType, runOn } from "../helpers/game";
import { hold } from "../helpers/holdings";

/** At sea with something due. Over a whole day, it is certain to come. */
function due(): Game {
  const game = atSea(newGame("events"), "middle");
  game.tick = ticksIn(12.2);
  game.nextEvent = game.tick;
  // No pirates either, for tests that wait.
  game.quiet = game.tick + ticksIn(20);
  return game;
}
const happens = (game: Game, news: GameEvent[] = []) =>
  ofType(passEvents(game, 1, news), "tale").map((e) => e.id);
const could = (game: Game, id: EventId) => canHappen(game, id, placesNow(game));
const ofEvent = (id: EventId): Happening => EVENTS[id];

describe("when things happen", () => {
  it("isn't before the first day is over", () => {
    const game = atSea(newGame("events"), "middle");
    expect(game.nextEvent).toBe(ticksIn(HAPPENS.first));
    game.tick = ticksIn(HAPPENS.first) - 1;
    expect(happens(game)).toEqual([]);
    game.tick++;
    expect(happens(game)).toHaveLength(1);
  });

  it("stops the clock, and is a good while before the next", () => {
    const game = due();
    const events = runOn(game, ticksIn(3));
    const [first, ...more] = ofType(events, "tale");
    expect([game.tale?.id, more]).toEqual([first?.id, []]);
    expect(EVENT_IDS).toContain(first?.id);
    const [least, most] = HAPPENS.every;
    expect(game.nextEvent).toBeGreaterThanOrEqual(game.tick + ticksIn(least));
    expect(game.nextEvent).toBeLessThanOrEqual(game.tick + ticksIn(most));
    const { tick } = game;
    runOn(game, 60);
    expect(game.tick).toBe(tick);
  });

  it("goes by the game's own luck, and only once something could happen", () => {
    const game = due();
    const twin = structuredClone(game);
    expect(happens(twin)).toEqual(happens(game));
    expect(twin).toEqual(game);
    const early = due();
    early.nextEvent++;
    const { s } = early.rng;
    expect(happens(early)).toEqual([]);
    expect(early.rng.s).toBe(s);
  });

  it("comes sooner in a stop in port than at sea", () => {
    const share = (game: Game) => {
      let n = 0;
      for (let i = 0; i < 400; i++) {
        Object.assign(game, { tale: null, nextEvent: game.tick, told: {} });
        n += passEvents(game, 1 / 480, []).length;
      }
      return n / 400;
    };
    const atPort = share(goTo(due(), "port"));
    expect(atPort).toBeGreaterThan(0.06);
    expect(share(due())).toBeLessThan(atPort / 4);
  });

  it("leaves some peace after a meeting, a fight or another card", () => {
    const game = due();
    game.tale = { id: "bottle" };
    obey(game, { type: "choose", choice: 2 });
    expect(game.nextEvent).toBe(game.tick + ticksIn(HAPPENS.rests));
    expect(happens(game)).toEqual([]);
    // It never brings the next one nearer.
    game.nextEvent = game.tick + ticksIn(3);
    rest(game);
    expect(game.nextEvent).toBe(game.tick + ticksIn(3));
  });

  it("isn't while the player is held, nor straight after news that needs seeing to", () => {
    const game = due();
    game.meeting = { boat: 1, by: "you", toll: null, talked: false, demanded: false };
    expect(ofType(runOn(game, 600), "tale")).toEqual([]);
    game.meeting = null;
    expect(happens(game, [{ type: "hungry" }])).toEqual([]);
    expect(game.nextEvent).toBeGreaterThan(game.tick);
    game.nextEvent = game.tick;
    expect(happens(game, [{ type: "entered-region", region: 3 }])).toHaveLength(1);
  });

  it("gives way to a landmark", () => {
    const game = goTo(due(), "empty");
    const [island] = game.world.islands.filter((i) => i.region === game.region);
    if (!island) throw new Error("no island");
    const here = game.world.islands.find(
      (i) => Math.hypot(i.x - game.ship.x, i.y - game.ship.y) < i.reach + 200,
    );
    game.world.landmarks = [{ id: "stairs", island: here?.id ?? -1, told: false }];
    expect(ofType(runOn(game, 30), "tale")).toEqual([{ type: "tale", id: "stairs" }]);
  });
});

describe("a ship in trouble is left alone", () => {
  const troubles: [string, (game: Game) => void][] = [
    ["holed", (g) => (g.ship.hull = HULL.holed - 1)],
    [
      "chased",
      (g) => {
        atSea(g, "middle", true);
        Object.assign(g.boats[0] ?? {}, { kind: "pirate", mood: "chasing" });
      },
    ],
    [
      "in reach of a hazard",
      (g) => {
        const at = { x: g.ship.x + 700, y: g.ship.y };
        const usual = { id: 0, region: g.region, phase: 0, known: true, met: true, held: null };
        g.world.hazards = [{ kind: "light", ...at, reach: 600, ...usual }];
      },
    ],
    [
      "about to be raided",
      (g) => {
        const [island] = g.world.islands.filter(
          (i) => i.id !== g.home && g.world.regions[i.region]?.ring !== "hub",
        );
        const lands = g.tick + ticksIn(HAPPENS.raid) - 1;
        hold(g, island?.id ?? -1).raid = { lands, strength: 2 };
      },
    ],
    [
      "about to hit land",
      (g) => {
        const island = g.world.islands.find((i) => i.region === g.region);
        if (!island) throw new Error("no land");
        const { x, y } = island;
        Object.assign(g.ship, { x: x - island.reach - 300, y, heading: 0, speed: 100, sail: 2 });
      },
    ],
    [
      "at the edge",
      (g) => {
        const out = Math.hypot(g.ship.x, g.ship.y) / 15_900;
        Object.assign(g.ship, { x: g.ship.x / out, y: g.ship.y / out });
      },
    ],
  ];

  it.each(troubles)("%s", (_, trouble) => {
    const game = due();
    expect(isInTrouble(game)).toBe(false);
    trouble(game);
    expect(isInTrouble(game)).toBe(true);
    expect(happens(game)).toEqual([]);
    expect(game.tale).toBeNull();
  });

  it("but one at anchor with land ahead isn't in any", () => {
    const game = goTo(due(), "empty");
    game.world.hazards = [];
    game.ship.heading = Math.PI;
    expect(isInTrouble(game)).toBe(false);
  });
});

describe("where the ship is", () => {
  it("is a kind of place, or several", () => {
    expect(placesNow(due())).toEqual(["sea"]);
    expect(placesNow(goTo(due(), "rim"))).toEqual(["sea", "rim"]);
    expect(placesNow(goTo(due(), "ship"))).toEqual(["sea", "ship"]);
    for (const place of ["home", "port", "empty", "island"] as const)
      expect(placesNow(goTo(due(), place))).toEqual([place]);
  });

  it("is nowhere much at an island of somebody else's, or a port that is shut", () => {
    const empty = goTo(due(), "empty");
    const near = empty.world.islands.find(
      (i) => Math.hypot(i.x - empty.ship.x, i.y - empty.ship.y) < i.reach + 200,
    );
    const theirs = { by: "bureau", strength: 3, since: 0 } as const;
    empty.domains.push({ island: near?.id ?? -1, ...theirs });
    expect(placesNow(empty)).toEqual([]);
    const port = goTo(due(), "port");
    const its = port.world.islands.find(
      (i) => Math.hypot(i.x - port.ship.x, i.y - port.ship.y) < i.reach + 200,
    );
    port.domains.push({ island: its?.id ?? -1, ...theirs });
    expect(placesNow(port)).toEqual(["port"]);
    for (const p of port.powers) p.terms.kind = "war";
    expect(placesNow(port)).toEqual([]);
  });
});

/** For each condition, how to make a game in which it was so one in which it isn't. */
const BREAKS: { [K in keyof When]-?: (game: Game, when: When) => void } = {
  day: (g) => (g.tick = 0),
  hands: (g) => (g.ship.hands = 1),
  captains: (g) => (g.captains = []),
  islands: (g) => g.holdings.splice(1),
  coin: (g) => (g.coin = 0),
  provisions: (g) => (g.ship.hold.provisions = 9),
  hull: (g) => (g.ship.hull = 100),
  rig: (g) => (g.ship.rig = 100),
  rings: (g) => {
    const has = g.world.regions[g.region];
    if (has) has.ring = "hub";
  },
  night: (g, { night }) => (g.tick += ticksIn(night ? 0.4 : 0.6)),
  role: (g) => (g.people = []),
  talks: (g, { talks }) => {
    for (const p of g.powers) if (p.id === talks) p.terms.kind = "war";
  },
  view: (g) => {
    for (const p of g.powers) p.view = -100;
  },
  war: (g) => {
    for (const p of g.powers) p.terms.kind = "truce";
  },
  hub: (g) => Object.assign(g.hub, { stage: "open", answer: null }),
  follows: (g) => (g.told = {}),
};

describe("which things happen", () => {
  it.each(EVENT_IDS)("%s can, where and when it says, and not otherwise", (id) => {
    const game = bringAbout(id);
    expect(could(game, id)).toBe(true);
    const { when = {} } = ofEvent(id);
    for (const what of Object.keys(when) as (keyof When)[]) {
      const other = structuredClone(game);
      BREAKS[what](other, when);
      expect([what, could(other, id)]).toEqual([what, false]);
    }
    expect(canHappen(game, id, [])).toBe(false);
  });

  it("isn't something about a power that has fallen", () => {
    const game = bringAbout("inspector");
    for (const p of game.powers) p.seat = null;
    expect(could(game, "inspector")).toBe(false);
  });

  it("isn't the same again until long enough after, and twenty others", () => {
    const game = bringAbout("bottle");
    const { again = 0 } = ofEvent("bottle");
    const others = EVENT_IDS.filter((id) => id !== "bottle").slice(0, HAPPENS.others);
    const at = game.tick;
    game.told.bottle = { at };
    game.tick = at + ticksIn(again);
    for (const id of others) {
      expect(could(game, "bottle")).toBe(false);
      game.told[id] = { at: at + 1 };
    }
    expect(could(game, "bottle")).toBe(true);
    game.tick--;
    expect(could(game, "bottle")).toBe(false);
    // Those told before it don't count.
    game.tick++;
    game.told.vote = { at: at - 1 };
    expect(could(game, "bottle")).toBe(false);
  });

  it("is only ever once, for some", () => {
    const game = bringAbout("wall");
    game.told = Object.fromEntries(EVENT_IDS.map((id) => [id, { at: 5 }]));
    game.told.wall = { at: 1 };
    game.tick = ticksIn(5000.2);
    expect(could(game, "wall")).toBe(false);
  });

  it("follows from what was chosen, not from the rest, and not at once", () => {
    const game = bringAbout("bottle");
    game.tale = { id: "bottle" };
    obey(game, { type: "choose", choice: 0 });
    expect(game.told.bottle).toEqual({ at: game.tick, as: "answered" });
    expect(could(game, "reply")).toBe(false);
    game.tick += ticksIn(4.9);
    expect(could(game, "reply")).toBe(false);
    game.tick += ticksIn(0.1);
    expect(could(game, "reply")).toBe(true);
    const kept = bringAbout("bottle");
    kept.tale = { id: "bottle" };
    obey(kept, { type: "choose", choice: 1 });
    expect(kept.told.bottle).toEqual({ at: kept.tick });
    kept.tick += ticksIn(9);
    expect(could(kept, "reply")).toBe(false);
  });

  it("remembers either way a choice can go", () => {
    for (let s = 0; s < 40; s++) {
      const game = bringAbout("watch");
      game.tale = { id: "watch" };
      game.rng.s = s * 7919;
      const [told] = ofType(obey(game, { type: "choose", choice: 0 }), "told");
      expect(game.told.watch?.as).toBe("charge");
      if (told?.other) return;
    }
    throw new Error("it never went the other way");
  });

  it("is likelier to be something that follows", () => {
    const count = (game: Game) => {
      const told = structuredClone(game.told);
      let n = 0;
      for (let i = 0; i < 300; i++) {
        Object.assign(game, { tale: null, nextEvent: game.tick, told: structuredClone(told) });
        if (happens(game)[0] === "reply") n++;
      }
      return n;
    };
    const all = EVENT_IDS.filter((id) => could(bringAbout("reply"), id)).length;
    expect(count(bringAbout("reply"))).toBeGreaterThan((2.5 * 300) / all);
  });

  it("still happens in a step of the game, with nothing else going on", () => {
    const game = due();
    game.tick = ticksIn(12.2);
    let events: GameEvent[] = [];
    for (let i = 0; i < ticksIn(3) && events.length === 0; i++)
      events = ofType(step(game, []), "tale");
    expect(events).toHaveLength(1);
  });
});
