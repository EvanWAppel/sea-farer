import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { levelUp, offersTests, restartTest, testSeas } from "../../src/app/testing";
import { barTo, whyRefused } from "../../src/app/trial";
import { foodDays } from "../../src/app/words";
import { LEVEL_WORDS } from "../../src/content/levels";
import { TALES } from "../../src/content/tales";
import { TEST_WORDS } from "../../src/content/test-games";
import { REFUSED } from "../../src/content/text";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { embark, type Game, newGame } from "../../src/sim/game";
import { written } from "../../src/sim/sea-memory";
import { atCoast } from "../../src/sim/world";
import { addBoat, joinBattle, meet } from "../helpers/fight";
import { hubGame } from "../helpers/hub";

describe("where test games are offered", () => {
  it("is on the dev server, whatever the address", () => {
    for (const search of ["", "?x=1", "?test"]) expect(offersTests(true, search)).toBe(true);
  });

  it("is anywhere else only with ?test on the address", () => {
    for (const search of ["?test", "?test=", "?test=1", "?x=1&test", "?test&x=1"])
      expect(offersTests(false, search), search).toBe(true);
    for (const search of ["", "?", "?testing", "?x=test", "?tests=1", "?TEST", "?contest"])
      expect(offersTests(false, search), search).toBe(false);
  });
});

describe("the food aboard, in a test game", () => {
  it("lasts for good, as nobody eats it, so nobody is warned about it", () => {
    const game = newGame("Gasket Proper", "sail", true);
    game.ship.hold.provisions = 0;
    expect(foodDays(game)).toBe(Number.POSITIVE_INFINITY);
    const real = newGame("Gasket Proper");
    real.ship.hold.provisions = 0;
    expect(foodDays(real)).toBe(0);
  });
});

describe("going up a level, as the menu has it", () => {
  it("is offered in a test game only, by the level it leads to", () => {
    expect(levelUp(newGame("Gasket Proper"))).toBeNull();
    const game = newGame("Gasket Proper", "sail", true);
    expect(levelUp(game)).toEqual({ says: "Go up to level 2", can: true });
    game.xp = xpFor(TOP_LEVEL - 1) + 1;
    expect(levelUp(game)).toEqual({ says: `Go up to level ${TOP_LEVEL}`, can: true });
    game.xp = xpFor(TOP_LEVEL);
    expect(levelUp(game)).toEqual({ says: TEST_WORDS.topLevel, can: false });
  });

  it("is out of use, and says why, wherever the rules would refuse it", () => {
    const planet = newGame("Gasket Proper", "sail", true);
    const fresh = () => structuredClone(planet);
    const asked = hubGame(1, { stage: "asking", tries: 2, cleared: true });
    const held: Record<string, Game> = {
      fight: fresh(),
      meeting: fresh(),
      tale: Object.assign(fresh(), { tale: { id: Object.keys(TALES)[0] } }),
      question: Object.assign(asked, { testing: true }),
    };
    joinBattle(held.fight as Game, addBoat(held.fight as Game, "pirate"));
    meet(held.meeting as Game, addBoat(held.meeting as Game, "trader"));
    for (const [name, game] of Object.entries(held)) {
      expect(barTo(game, { type: "test-level" }), name).toBe("engaged");
      expect(barTo(game, { type: "test-island", island: game.home }), name).toBe("engaged");
      expect(levelUp(game), name).toEqual({ says: TEST_WORDS.levelWaits, can: false });
    }
    // And in use wherever they wouldn't.
    expect(barTo(planet, { type: "test-level" })).toBeNull();
    expect(levelUp(planet)?.can).toBe(true);
  });

  it("is told on the card and in the log, like a level that was earned", () => {
    const session = new Session(newGame("Gasket Proper", "sail", true));
    session.order({ type: "test-level" });
    session.order({ type: "test-level" });
    expect(session.levelled).toEqual({ from: 1, to: 3 });
    expect(session.game.xp).toBe(xpFor(3));
    const said = session.notices.map((n) => n.text);
    expect(said).toContain(LEVEL_WORDS.reached(2));
    expect(said).toContain(LEVEL_WORDS.reached(3));
  });

  it("is refused in plain words: in a real game, and at the top", () => {
    expect(whyRefused({ type: "test-level" }, "not-a-test")).toBe(REFUSED["not-a-test"]);
    expect(REFUSED["not-a-test"]).toBe(TEST_WORDS.notATest);
    expect(whyRefused({ type: "test-level" }, "top-level")).toBe(TEST_WORDS.topLevel);
    const session = new Session(newGame("Gasket Proper"));
    session.order({ type: "test-level" });
    expect(session.game.xp).toBe(0);
    expect(session.levelled).toBeNull();
  });
});

describe("the sea in a test game", () => {
  it("offers the eleven rim seas in order, then the whole deep and the written inner seas and stopovers", () => {
    const { world } = embark("chart");
    const rim = world.regions.filter((r) => r.ring === "rim");
    const deep = world.regions.filter((r) => r.ring === "deep");
    const inner = world.regions.filter((r) => r.ring === "inner" && written(world, r.id));
    const choices = testSeas();
    expect(choices.slice(11).map((c) => c.name)).toContain("The Asylum");
    expect(choices.slice(11).map((c) => c.name)).toContain("The United");
    expect(choices.map((c) => c.name)).toEqual([
      ...[1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6].map((n) => rim[n]?.name),
      ...deep.map((r) => r.name),
      ...inner.map((r) => r.name),
      "Not Amused",
      "Up to the Hilt",
    ]);
    expect(choices.slice(11, 11 + deep.length).map((c) => c.name)).toContain("Fixing To");
    expect(inner.map((r) => r.name)).toContain("Finders Keepers");
    expect(inner.map((r) => r.name)).toContain("Much Obliged");
    expect(choices.slice(11 + deep.length, 15 + deep.length).map((c) => c.name)).toEqual([
      "Finders Keepers",
      "Much Obliged",
      "The Asylum",
      "The United",
    ]);
    expect(choices[0]?.distance).toBe("one sea turnwise");
    expect(choices[1]?.distance).toBe("one sea widdershins");
    expect(choices[10]?.distance).toContain("six seas");
    expect(choices.slice(11, 11 + deep.length)).toEqual(
      deep.map(({ id, name, difficulty }) => ({ id, name, difficulty, distance: "The deep" })),
    );
    expect(choices[10 + deep.length]?.distance).toBe("The deep");
    expect(choices.slice(11).map((c) => c.distance)).toEqual([
      ...deep.map(() => "The deep"),
      ...inner.map(() => "Inner sea"),
      "Stopover",
      "Stopover",
    ]);
  });

  it("restarts where the ship is now, with fresh luck and the story still to come", () => {
    const game = embark("moved", "sail", true);
    const sea = game.world.regions.find((r) => r.ring === "rim" && r.difficulty === 3);
    if (!sea) throw new Error("no third sea");
    game.region = sea.id;
    Object.assign(game.ship, { x: sea.x, y: sea.y });
    game.xp = xpFor(3);
    for (const landmark of game.world.landmarks) landmark.told = true;
    const fresh = restartTest(game);
    expect(fresh.seed).not.toBe(game.seed);
    expect(fresh.testing).toBe(true);
    expect(fresh.region).toBe(sea.id);
    expect(fresh.xp).toBe(0);
    expect(fresh.world.landmarks.some((l) => l.told)).toBe(false);
    expect(() => restartTest(embark("ordinary"))).toThrow();
  });

  it("shows the new position at once even when the clock is stopped", () => {
    const session = new Session(embark("visit", "sail", true));
    session.frame(100);
    session.paused = true;
    const { game } = session;
    const island = game.world.islands.find((i) => i.region === game.region && i.id !== game.home);
    if (!island) throw new Error("no neighbour");
    const tick = game.tick;
    session.order({ type: "test-island", island: island.id });
    expect(game.tick).toBe(tick);
    expect(atCoast(island, session.shipNow())).toBe(true);
    expect(session.wake).toEqual([]);
  });
});
