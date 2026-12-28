import { describe, expect, it } from "vitest";
import {
  chartedName,
  crewCallsIt,
  crewName,
  crewRegion,
  officialName,
  officialRegion,
} from "../../src/app/places";
import { NOTICE, PLACE } from "../../src/content/text";
import { newGame } from "../../src/sim/game";
import { landOf } from "../../src/sim/regions";

describe("the two names of a place", () => {
  it("gives the chart's name of an island to officials, and the crew's to the log", () => {
    const game = newGame("two names");
    for (const island of game.world.islands) {
      expect(officialName(game, island.id)).toBe(island.name);
      expect(crewName(game, island.id)).toBe(island.nick);
      expect(crewName(game, island.id)).not.toBe(officialName(game, island.id));
    }
  });

  it("does the same for a region", () => {
    const game = newGame("two names");
    for (const region of game.world.regions) {
      expect(officialRegion(game, region.id)).toBe(region.name);
      expect(crewRegion(game, region.id)).toBe(region.nick);
    }
  });

  it("reads them from the planet as it is saved, so a renamed place is renamed everywhere", () => {
    const game = newGame("two names");
    Object.assign(landOf(game, game.home), { name: "Port Regrettable", nick: "Shitpan" });
    expect(officialName(game, game.home)).toBe("Port Regrettable");
    expect(crewName(game, game.home)).toBe("Shitpan");
  });

  it("won't name a place the planet hasn't got", () => {
    const game = newGame("two names");
    expect(() => officialName(game, -1)).toThrow();
    expect(() => crewName(game, -1)).toThrow();
    expect(() => officialRegion(game, 999)).toThrow("no region 999");
    expect(() => crewRegion(game, 999)).toThrow("no region 999");
  });

  it("puts the chart's name beside the crew's in talk that sends the player to the chart", () => {
    const game = newGame("two names");
    Object.assign(landOf(game, game.home), { name: "Port Regrettable", nick: "Shitpan" });
    expect(chartedName(game, game.home)).toBe("Shitpan (Port Regrettable on the chart)");
    expect(chartedName(game, game.home)).toBe(PLACE.charted("Shitpan", "Port Regrettable"));
  });

  it("says once, plainly, what the crew calls a place, for a card about it", () => {
    const game = newGame("two names");
    Object.assign(landOf(game, game.home), { name: "Port Regrettable", nick: "Shitpan" });
    expect(crewCallsIt(game, game.home)).toBe("The crew calls it Shitpan.");
    // A name that begins with "The" goes on being one in the middle of the sentence.
    expect(PLACE.crewCalls("The Long Wet")).toBe("The crew calls it the Long Wet.");
  });
});

describe("the words for a place with two names", () => {
  it("gives both the first time a region is entered, the chart's first", () => {
    expect(NOTICE.enteredFirst("The Damp Quarter", "The Long Wet")).toBe(
      "Now entering The Damp Quarter. The crew calls it the Long Wet.",
    );
    expect(NOTICE.entered("The Long Wet")).toBe("Now entering The Long Wet.");
  });

  it("tells a new player what home has, how to gather it and where to take it", () => {
    for (const part of [
      "timber",
      "fibre",
      "ore",
      "garden",
      "shoal",
      "Anchor",
      "ashore",
      "workshop",
    ])
      expect(NOTICE.start).toContain(part);
    expect(NOTICE.start).toContain("home's own coast");
    expect(NOTICE.start).not.toContain("islands around home");
  });
});
