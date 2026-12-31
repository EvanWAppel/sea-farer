import { describe, expect, it } from "vitest";
import { Session } from "../../src/app/session";
import { levelUp, offersTests } from "../../src/app/testing";
import { barTo, whyRefused } from "../../src/app/trial";
import { foodDays } from "../../src/app/words";
import { LEVEL_WORDS } from "../../src/content/levels";
import { TALES } from "../../src/content/tales";
import { TEST_WORDS } from "../../src/content/test-games";
import { REFUSED } from "../../src/content/text";
import { TOP_LEVEL, xpFor } from "../../src/sim/experience";
import { type Game, newGame } from "../../src/sim/game";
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
