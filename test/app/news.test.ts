import { afterEach, describe, expect, it, vi } from "vitest";
import { byKind, type IslandEvent, newsOf } from "../../src/app/news";
import { crewName, crewRegion, officialName, officialRegion } from "../../src/app/places";
import { Session } from "../../src/app/session";
import { ISLAND_NEWS } from "../../src/content/empire-words";
import type { Game, GameEvent } from "../../src/sim/game";
import { ticksIn } from "../../src/sim/state";
import { addBoat, meet } from "../helpers/fight";
import { bareGame, hold, islandsIn, islandsOut } from "../helpers/upkeep";

// What the simulation answers is up to each test: this is about what the player is told of it.
const sim = vi.hoisted(() => ({ events: [] as GameEvent[] }));
vi.mock("../../src/sim/game", async (original) => {
  const real = await original<typeof import("../../src/sim/game")>();
  return {
    ...real,
    step: (game: Game) => {
      game.tick++;
      return sim.events.splice(0);
    },
  };
});
afterEach(() => {
  sim.events = [];
});

/** A game holding four islands, one of them with raiders on the way. */
function empire() {
  const game = bareGame();
  const ids = islandsOut(game, "easy").slice(0, 4) as [number, number, number, number];
  for (const island of ids) hold(game, island, { meal: 1 });
  const raid = { lands: game.tick + ticksIn(1.2), strength: 4 };
  for (const holding of game.holdings.slice(0, 2)) holding.raid = raid;
  const s = new Session(game);
  s.notices = [];
  /** As the chart has them, which is how a warning names them, and as the crew does, for the log. */
  const names = ids.map((id) => officialName(game, id));
  const nicks = ids.map((id) => crewName(game, id));
  return { game, s, ids, names, nicks };
}
const happens = (s: Session, ...events: GameEvent[]) => {
  sim.events = events;
  s.frame(40);
};
const said = (s: Session) => s.notices.map((n) => n.text);
const hungry = (island: number): GameEvent => ({ type: "holding-hungry", island });
const coming = (island: number): GameEvent => ({
  type: "raid-coming",
  island,
  days: 1.2,
  strength: 4,
});
const worse = (island: number): GameEvent => ({
  type: "stage",
  island,
  stage: "grumbling",
  worse: true,
});

describe("news of the islands", () => {
  it("warns of neglect at home without inventing raiders", () => {
    const game = bareGame();
    const local = islandsIn(game, game.region);
    const events = local.slice(0, 2).map((island) => {
      hold(game, island, { stage: "raids", garrison: 0, meal: 1 });
      return { type: "stage", island, stage: "raids", worse: true } as const;
    });
    expect(events).toHaveLength(2);
    for (const group of [events.slice(0, 1), events]) {
      const { text, urgent } = newsOf(game, group);
      expect(urgent).toBe(true);
      expect(text).not.toMatch(/raid|boats offshore/i);
      const better = group.map((e) => ({ ...e, worse: false }));
      expect(newsOf(game, better).text).not.toMatch(/raid/i);
    }
    const [away] = islandsOut(game, "easy");
    if (away === undefined) throw Error("missing island");
    expect(
      newsOf(game, [{ type: "stage", island: away, stage: "raids", worse: true }]).text,
    ).toMatch(/raiders/);
  });

  /** Every kind of event about two places, with what a notice of it calls them, and what it doesn't. */
  function everyKind() {
    const { game, ids, names, nicks } = empire();
    const [a, b] = ids;
    const both = (make: (island: number) => IslandEvent) => [make(a), make(b)];
    const regions = [1, 2].map((region) => officialRegion(game, region));
    const waters = [1, 2].map((region) => crewRegion(game, region));
    type Case = [IslandEvent[], string[], string[]];
    /** Warnings: something is wrong or about to be, and the player has to find the place. */
    const warnings: Case[] = [
      [both((island) => ({ type: "holding-lost", island, why: "revolt" })), names, nicks],
      [both((island) => ({ type: "holding-lost", island, why: "bureau" })), names, nicks],
      [both((island) => worse(island) as IslandEvent), names, nicks],
      [both((island) => hungry(island) as IslandEvent), names, nicks],
      [both((island) => coming(island) as IslandEvent), names, nicks],
      [
        both((island) => ({ type: "raid", island, held: false, hands: 0, lost: { ore: 2 } })),
        names,
        nicks,
      ],
      [[1, 2].map((region) => ({ type: "region-lost", region })), regions, waters],
      [[1, 2].map((region) => ({ type: "office-shut", region, why: "coin" })), regions, waters],
    ];
    /** The log: something is over, and the crew has a word for where. */
    const log: Case[] = [
      [both((island) => ({ type: "claimed", island, how: "force" })), nicks, names],
      [both((island) => ({ type: "holding-lost", island, why: null })), nicks, names],
      [both((island) => ({ type: "stage", island, stage: "calm", worse: false })), nicks, names],
      [both((island) => ({ type: "built", island, building: "fort" })), nicks, names],
      [both((island) => ({ type: "made-at", island, recipe: "planks" })), nicks, names],
      [both((island) => ({ type: "raid", island, held: true, hands: 1, lost: {} })), nicks, names],
      [[1, 2].map((region) => ({ type: "region-won", region })), waters, regions],
      [[1, 2].map((region) => ({ type: "office-open", region })), waters, regions],
    ];
    return { game, warnings, log };
  }

  it("says something about every kind of event, naming the place, one or several at once", () => {
    const { game, warnings, log } = everyKind();
    const cases = [...warnings, ...log];
    const texts = new Set<string>();
    for (const [events, places] of cases) {
      const [first] = events as [IslandEvent];
      const one = newsOf(game, [first]).text;
      const two = newsOf(game, events).text;
      expect(one).toContain(places[0]);
      for (const place of places.slice(0, 2)) expect(two).toContain(place);
      expect(byKind(events).size).toBe(1);
      texts.add(one).add(two);
    }
    expect(texts.size).toBe(cases.length * 2);
  });

  it("names a place as the chart does in a warning, and as the crew does in the log", () => {
    const { game, warnings, log } = everyKind();
    for (const [events, , others] of [...warnings, ...log]) {
      const [first] = events as [IslandEvent];
      expect(newsOf(game, [first]).text).not.toContain(others[0]);
      for (const other of others) expect(newsOf(game, events).text).not.toContain(other);
    }
    // A warning is whatever stops the game, and nothing else.
    for (const [events] of warnings) expect(newsOf(game, events).urgent).toBe(true);
    for (const [events] of log) expect(newsOf(game, events).urgent).toBe(false);
  });

  it("tells what was lost to a raid that got through", () => {
    const { game, ids } = empire();
    const lost = { type: "raid", island: ids[0], held: false, hands: 2, lost: { ore: 2 } } as const;
    expect(newsOf(game, [lost]).text).toMatch(/took 2 ore\. 2 hands went missing\./);
  });

  it("makes one notice of several alike, at once or while the first is still up", () => {
    const { s, ids, names } = empire();
    happens(s, hungry(ids[0]), hungry(ids[1]), worse(ids[3]));
    expect(s.notices).toHaveLength(2);
    expect(said(s)[0]).toContain(`${names[0]} and ${names[1]} are hungry`);
    happens(s, hungry(ids[2]));
    expect(s.notices).toHaveLength(2);
    expect(said(s)[1]).toContain(`${names[0]}, ${names[1]} and ${names[2]} are hungry`);
  });

  it("tells grumbling and open unrest apart, and getting worse from getting better", () => {
    const { s, ids } = empire();
    const unrest: GameEvent = { type: "stage", island: ids[1], stage: "unrest", worse: true };
    const better: GameEvent = { type: "stage", island: ids[2], stage: "grumbling", worse: false };
    happens(s, worse(ids[0]), unrest, better);
    expect(s.notices).toHaveLength(3);
  });

  it("slows down for bad news and not for good", () => {
    const { s, ids } = empire();
    s.setSpeed(4);
    happens(s, { type: "built", island: ids[0], building: "fort" });
    expect(s.speed).toBe(4);
    happens(s, worse(ids[0]));
    expect(s.speed).toBe(1);
  });

  it("is urgent when something is lost or about to be, and not when it isn't", () => {
    const { game, ids } = empire();
    const [island] = ids;
    const raided = { type: "raid", island, hands: 0, lost: {} } as const;
    const urgent = (event: IslandEvent) => newsOf(game, [event]).urgent;
    expect(urgent({ type: "holding-lost", island, why: "revolt" })).toBe(true);
    expect(urgent({ ...raided, held: false })).toBe(true);
    expect(urgent({ type: "region-lost", region: 1 })).toBe(true);
    expect(urgent(coming(island) as IslandEvent)).toBe(true);
    expect(urgent(hungry(island) as IslandEvent)).toBe(true);
    expect(urgent(worse(island) as IslandEvent)).toBe(true);

    expect(urgent({ type: "stage", island, stage: "grumbling", worse: false })).toBe(false);
    expect(urgent({ type: "holding-lost", island, why: null })).toBe(false);
    expect(urgent({ ...raided, held: true })).toBe(false);
    expect(urgent({ type: "region-won", region: 1 })).toBe(false);
  });

  it("says what is wrong with each in a list of islands getting worse", () => {
    const { game, ids, names } = empire();
    const [, , c, d] = ids;
    Object.assign(game.holdings[3]?.stores ?? {}, { provisions: 20 });
    Object.assign(game.holdings[3] ?? {}, { meal: 0 });
    const { text } = newsOf(game, [worse(c), worse(d)] as IslandEvent[]);
    expect(text).toContain(`${names[2]} (hungry) and ${names[3]} (poorly guarded)`);
  });

  it("names an island once, however often the same thing happens there", () => {
    const { s, ids, names } = empire();
    happens(s, hungry(ids[0]), hungry(ids[1]), hungry(ids[0]));
    happens(s, hungry(ids[1]));
    expect(said(s)).toEqual([ISLAND_NEWS.hungry(`${names[0]} and ${names[1]}`)]);
  });

  it("only sends an armed ship to meet raiders", () => {
    const { game, ids } = empire();
    const [a, b] = ids;
    const one = () => newsOf(game, [coming(a)] as IslandEvent[]).text;
    const two = () => newsOf(game, [coming(a), coming(b)] as IslandEvent[]).text;
    for (const text of [one(), two()]) {
      expect(text).not.toContain("be there to meet them");
      expect(text).toMatch(/Land more hands there\. A fort would help.* With muskets aboard/);
    }
    // One of the two still has no fort.
    game.holdings[0]?.buildings.push("fort");
    expect(one()).not.toContain("fort");
    expect(two()).toContain("fort");
    game.ship.gear = ["muskets"];
    for (const text of [one(), two()]) expect(text).toContain("or be there to meet them.");
  });

  it("keeps a warning of raiders up for half a minute, and good news not nearly so long", () => {
    const { s, ids } = empire();
    happens(s, coming(ids[0]), { type: "built", island: ids[1], building: "fort" });
    const last = (seconds: number) => {
      for (let i = 0; i < seconds * 10; i++) s.frame(100);
      return s.notices.length;
    };
    expect(last(8)).toBe(2);
    expect(last(2)).toBe(1);
    expect(last(19)).toBe(1);
    expect(last(2)).toBe(0);
  });

  it("doesn't let good news push out a lost island, however much of it there is", () => {
    const { s, ids, names } = empire();
    const lost: GameEvent = { type: "holding-lost", island: ids[2], why: "revolt" };
    const built: GameEvent = { type: "built", island: ids[0], building: "fort" };
    const made: GameEvent = { type: "made-at", island: ids[1], recipe: "planks" };
    const better: GameEvent = { type: "stage", island: ids[3], stage: "calm", worse: false };
    happens(s, lost, built, made, better);
    expect(s.notices).toHaveLength(3);
    expect(said(s)[0]).toContain(`${names[2]} has revolted`);

    // With nothing but bad news up, more good news isn't worth any of it. More bad news is.
    happens(s, worse(ids[0]), hungry(ids[1]));
    const bad = said(s);
    happens(s, made);
    expect(said(s)).toEqual(bad);
    happens(s, coming(ids[0]));
    expect(said(s)).toEqual([...bad.slice(1), expect.stringContaining("Raiders")]);
  });

  it("stops naming an island in a warning once its raid is over, without starting it again", () => {
    const { game, s, ids, names } = empire();
    happens(s, coming(ids[0]), coming(ids[1]));
    const [before] = s.notices;
    Object.assign(game.holdings[0] ?? {}, { raid: null });
    happens(s);
    expect(said(s)).toEqual([expect.stringContaining(`making for ${names[1]},`)]);
    expect(s.notices[0]).toMatchObject({ id: before?.id, show: [ids[1]] });
    // It had its half minute when it was first told.
    expect(s.notices[0]?.left).toBeLessThan(30_000);
  });

  it("outlasts a fight somewhere else, when other notices don't", () => {
    const { s, ids, names } = empire();
    happens(s, coming(ids[0]));
    s.notify("Something about the weather.");
    s.leaveFight();
    expect(said(s)).toEqual([expect.stringContaining(names[0] ?? "")]);
  });

  it("offers to show where raiders are headed, and keeps that up when others crowd in", () => {
    const { s, ids, names } = empire();
    happens(s, coming(ids[0]), coming(ids[1]));
    expect(s.notices[0]?.show).toEqual([ids[0], ids[1]]);
    expect(said(s)[0]).toContain(`${names[0]} (1.2 days)`);
    for (const text of ["one", "two", "three", "four"]) s.notify(text);
    expect(said(s)).toEqual([expect.stringContaining("Raiders"), "three", "four"]);
  });

  it("forgets a raid that is over, or whose island is gone, before it warns of the next", () => {
    const { game, s, ids, names } = empire();
    happens(s, coming(ids[0]));
    const [first, second] = game.holdings;
    if (first) first.raid = null;
    happens(s, coming(ids[1]));
    expect(said(s)).toEqual([expect.stringContaining(`making for ${names[1]},`)]);
    expect(s.notices[0]?.show).toEqual([ids[1]]);
    if (second) second.raid = null;
    happens(s);
    expect(said(s)).toEqual([]);
  });

  it("tells an attack by a power from a raid, and says whose it is and what the odds are", () => {
    const { game, s, ids, names } = empire();
    const raid = { lands: game.tick + ticksIn(1.2), strength: 9, by: "salvage" } as const;
    for (const holding of game.holdings.slice(1, 3)) holding.raid = { ...raid };
    const attack = (island: number) =>
      ({ ...coming(island), strength: 9, by: "salvage" }) as GameEvent;
    happens(s, coming(ids[0]), attack(ids[1]));
    expect(s.notices).toHaveLength(2);
    const [raiders, company] = said(s);
    expect(raiders).toContain("Raiders");
    expect(company).toMatch(/The Company is coming to take .* 9 strong .*\d+% that it holds/);
    expect(s.notices[1]).toMatchObject({ urgent: true, show: [ids[1]] });
    expect(s.heard).toHaveLength(1);
    happens(s, attack(ids[2]));
    expect(said(s)[1]).toMatch(
      /Fleets are coming .*the Company, 1\.2 days, 9 strong, \d+% it holds/,
    );
    for (const name of names.slice(1, 3)) expect(said(s)[1]).toContain(name);
  });

  it("says who took an island, however many went at once", () => {
    const { game, ids, names } = empire();
    const gone = (island: number, why: "revolt" | "bureau" | "salvage"): IslandEvent => ({
      type: "holding-lost",
      island,
      why,
    });
    const [a, b, c] = ids;
    expect(newsOf(game, [gone(a, "bureau")]).text).toContain(`The Bureau has taken ${names[0]}`);
    const two = newsOf(game, [gone(a, "bureau"), gone(b, "bureau")]);
    expect(two.text).toContain(`taken ${names[0]} and ${names[1]}`);
    expect(two.text).not.toContain("revolt");
    expect(two.urgent).toBe(true);
    expect(byKind([gone(a, "bureau"), gone(b, "salvage"), gone(c, "revolt")]).size).toBe(3);
  });

  it("waits until a dialog is closed", () => {
    const { game, s, ids, nicks } = empire();
    sim.events = [hungry(ids[0])];
    s.held = true;
    s.frame(40);
    expect(said(s)).toEqual([]);
    s.held = false;
    s.frame(40);
    expect(said(s)).toHaveLength(1);

    // Letting an island go happens in a dialog, and is told once that is closed.
    s.held = true;
    s.order({ type: "abandon", island: ids[2] });
    expect(said(s)).toHaveLength(1);
    s.held = false;
    s.frame(40);
    expect(said(s)).toContain(ISLAND_NEWS.letGo(nicks[2] ?? ""));

    // Heard in the same moment as being hailed: it doesn't talk over them.
    meet(game, addBoat(game, "trader"));
    s.order({ type: "abandon", island: ids[1] });
    game.meeting = null;
    s.order({ type: "abandon", island: ids[1] });
    expect(said(s)).toContain(ISLAND_NEWS.letGo(`${nicks[2]} and ${nicks[1]}`));
  });
});
