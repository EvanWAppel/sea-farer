import { describe, expect, it } from "vitest";
import { dataOf, freeze } from "../../src/bot/freeze";
import { againstLimits, LIMIT_IDS, surveyOf } from "../../src/bot/planets";
import { CONTACTS } from "../../src/content/contacts";
import { PLANET } from "../../src/content/planet";
import { POWER_IDS } from "../../src/content/powers";
import { STORY_PLACES } from "../../src/content/story-places";
import { MARKS } from "../../src/content/tales";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { findFault } from "../../src/sim/faults";
import { thaw, thePlanet } from "../../src/sim/frozen";
import { embark, type Game, newGame, step } from "../../src/sim/game";
import { polar } from "../../src/sim/geometry";
import { parseSave, writeSave } from "../../src/sim/save";
import { islandById } from "../../src/sim/world";

const hours = (game: Game, n: number) => {
  for (let i = 0; i < n * 3600 * TICKS_PER_SECOND; i++) step(game, []);
  return game;
};

describe("keeping a planet", () => {
  const game = newGame("Trivet Major", "steam");

  it("loses nothing of it", () => {
    const { world } = structuredClone(game);
    // The game has already looked round from home. The planet hasn't.
    for (const island of world.islands) island.seen = false;
    for (const site of world.sites) site.known = site.home;
    expect(thaw(JSON.parse(JSON.stringify(freeze("x", game))))).toEqual(world);
  });

  it("notes where the powers are, each with its seat first", () => {
    const { realms } = freeze("x", game);
    for (const { id, seat } of game.powers) {
      expect(realms[id][0]).toBe(seat);
      const theirs = game.domains.filter((d) => d.by === id).map((d) => d.island);
      expect([...realms[id]].sort()).toEqual(theirs.sort());
    }
  });

  it("is refused for one that breaks a limit", () => {
    expect(() => dataOf("test")).toThrow("breaks seats");
  });
});

describe("the planet everybody plays on", () => {
  it.each(["sail", "steam", "solar"] as const)("is a sound one to begin on: %s", (drive) => {
    const game = embark("a", drive);
    expect(findFault(game)).toBeNull();
    expect(game.ship.drive).toBe(drive);
    expect(parseSave(writeSave(game))).toEqual(game);
  });

  it("is within every limit, places put there by hand and all", () => {
    expect(LIMIT_IDS.length).toBeGreaterThan(10);
    expect(againstLimits(surveyOf("x", embark("a")))).toEqual([]);
  });

  it("is the same for everybody, wherever nothing is left to luck", () => {
    const [a, b] = [embark("a"), embark("b")];
    expect(a.world).toEqual(b.world);
    expect(a.home).toBe(b.home);
    expect({ x: a.ship.x, y: a.ship.y }).toEqual({ x: b.ship.x, y: b.ship.y });
    expect(a.powers.map((p) => [p.id, p.seat])).toEqual(b.powers.map((p) => [p.id, p.seat]));
    const held = (g: Game) => g.domains.map((d) => [d.island, d.by]);
    expect(held(a)).toEqual(held(b));
    expect(held(a)).toHaveLength(Object.values(thePlanet().realms).flat().length);
    for (const { id, seat } of a.powers) expect(thePlanet().realms[id][0]).toBe(seat);
    expect(a.powers).toHaveLength(POWER_IDS.length);
  });

  it("has luck of its own in every game", () => {
    const [a, b, again] = [embark("a"), embark("b"), embark("a")];
    expect(again).toEqual(a);
    expect(a.seed).not.toBe(b.seed);
    expect(a.rng).not.toEqual(b.rng);
    expect(a.sky.systems).not.toEqual(b.sky.systems);
    expect(a.called).not.toBe(b.called);
    const minds = (g: Game) => g.powers.map((p) => [p.thinks, p.toward]);
    expect(minds(a)).not.toEqual(minds(b));
    expect(a.domains.map((d) => d.strength)).not.toEqual(b.domains.map((d) => d.strength));
  });

  it("goes differently from then on: who is about, and what a port says", () => {
    const [a, b] = ["a", "b"].map((luck) => {
      const game = embark(luck);
      const home = islandById(game.world, game.home);
      // Out where there is company, and nobody is at home to be spared it.
      Object.assign(game.ship, polar(Math.atan2(home.y, home.x), 7000), { anchored: false });
      return hours(game, 0.2);
    }) as [Game, Game];
    const about = (g: Game) => g.boats.map((o) => [o.kind, o.name]);
    expect(about(a)).not.toEqual(about(b));
    const news = (g: Game) => g.world.ports.map((p) => p.news ?? null);
    expect(news(a)).not.toEqual(news(b));
  });

  it("isn't changed by anybody playing on it", () => {
    const before = embark("a");
    const played = embark("a");
    hours(played, 0.1);
    for (const site of played.world.sites) site.stock = 0;
    for (const port of played.world.ports) port.stock.timber = 0;
    for (const island of played.world.islands) island.name = "Gone";
    expect(embark("a")).toEqual(before);
  });

  it("isn't called by anything a save has in it", () => {
    const text = writeSave(embark("a"));
    expect(JSON.parse(text).game.seed).toBe(`${PLANET.mark}a`);
    expect(text).not.toContain(PLANET.name);
  });

  it("calls a landmark's island what the landmark is called by now", () => {
    const { world } = thePlanet();
    // D-166. An authored shore takes its local name. A landmark elsewhere keeps its own.
    const inland = world.landmarks.find((l) => l.id === "inland");
    if (!inland) throw Error("missing Inland");
    expect(islandById(world, inland.island).name).toBe("Three Knocks");
    const landmark = world.landmarks.find(
      (l) => !CONTACTS.some((c) => c.island === islandById(world, l.island).name),
    );
    if (!landmark) throw new Error("no landmarks");
    const { id, island } = landmark;
    const mark = MARKS[id];
    const { name } = mark;
    expect(islandById(thePlanet().world, island).name).toBe(name);
    try {
      mark.name = "Something Else";
      expect(islandById(thePlanet().world, island).name).toBe("Something Else");
    } finally {
      mark.name = name;
    }
  });

  it("has each place that was put there by hand", () => {
    const { world } = embark("a");
    for (const { id, name, nick } of STORY_PLACES) {
      const island = islandById(world, world.landmarks.find((l) => l.id === id)?.island ?? -1);
      expect(island).toMatchObject({ name, nick });
    }
  });
});
