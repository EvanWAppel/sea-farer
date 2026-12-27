import { afterEach, describe, expect, it, vi } from "vitest";
import { nameOf } from "../../src/app/empire";
import { byKind, type IslandEvent, newsOf } from "../../src/app/news";
import { Session } from "../../src/app/session";
import { ISLAND_NEWS } from "../../src/content/empire-words";
import type { Game, GameEvent } from "../../src/sim/game";
import { ticksIn } from "../../src/sim/state";
import { addBoat, meet } from "../helpers/fight";
import { bareGame, hold, islandsOut } from "../helpers/upkeep";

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
  const ids = islandsOut(game, "inner").slice(0, 4) as [number, number, number, number];
  for (const island of ids) hold(game, island, { meal: 1 });
  const raid = { lands: game.tick + ticksIn(1.2), strength: 4 };
  for (const holding of game.holdings.slice(0, 2)) holding.raid = raid;
  const s = new Session(game);
  s.notices = [];
  return { game, s, ids, names: ids.map((id) => nameOf(game, id)) };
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
  it("says something about every kind of event, naming the place, one or several at once", () => {
    const { game, ids, names } = empire();
    const [a, b] = ids;
    const both = (make: (island: number) => IslandEvent) => [make(a), make(b)];
    const regions = [1, 2].map((region) => game.world.regions[region]?.name);
    const cases: [IslandEvent[], (string | undefined)[]][] = [
      [both((island) => ({ type: "claimed", island, how: "force" })), names],
      [both((island) => ({ type: "holding-lost", island, why: "revolt" })), names],
      [both((island) => ({ type: "holding-lost", island, why: null })), names],
      [both((island) => worse(island) as IslandEvent), names],
      [both((island) => ({ type: "stage", island, stage: "calm", worse: false })), names],
      [both((island) => hungry(island) as IslandEvent), names],
      [both((island) => ({ type: "built", island, building: "fort" })), names],
      [both((island) => ({ type: "made-at", island, recipe: "planks" })), names],
      [both((island) => coming(island) as IslandEvent), names],
      [both((island) => ({ type: "raid", island, held: true, hands: 1, lost: {} })), names],
      [
        both((island) => ({ type: "raid", island, held: false, hands: 0, lost: { ore: 2 } })),
        names,
      ],
      [[1, 2].map((region) => ({ type: "region-won", region })), regions],
      [[1, 2].map((region) => ({ type: "region-lost", region })), regions],
    ];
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

  it("waits until a dialog is closed", () => {
    const { game, s, ids, names } = empire();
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
    expect(said(s)).toContain(ISLAND_NEWS.letGo(names[2] ?? ""));

    // Heard in the same moment as being hailed: it doesn't talk over them.
    meet(game, addBoat(game, "trader"));
    s.order({ type: "abandon", island: ids[1] });
    game.meeting = null;
    s.order({ type: "abandon", island: ids[1] });
    expect(said(s)).toContain(ISLAND_NEWS.letGo(`${names[2]} and ${names[1]}`));
  });
});
