import { describe, expect, it } from "vitest";
import { freshGame } from "../../src/app/luck";
import { PLANET } from "../../src/content/planet";
import { TICKS_PER_SECOND } from "../../src/content/tuning";
import { depthAt } from "../../src/sim/depths";
import { levelOf } from "../../src/sim/experience";
import { obey, step } from "../../src/sim/game";
import type { BattleNote, Game } from "../../src/sim/state";
import { comesIn } from "../../src/sim/storm";
import { CRUDE } from "../../trailer/clean";
import {
  almostLevelled,
  atWorkshop,
  besideWork,
  fight,
  forTheEdge,
  fresh,
  LUCK,
  late,
  offShelf,
  passing,
  stormComing,
  underSteam,
  underWay,
} from "../../trailer/states";

const here = { x: 0, y: 0 };
const scenes: Record<string, () => Game> = {
  "under way": underWay,
  "passing an island": () => passing(9),
  "at work": () => besideWork("fish"),
  "off the shelf": () => offShelf("sloop", 50),
  "in the workshop": () => atWorkshop(1, here),
  "about to reach a level": almostLevelled,
  "with a storm coming": () => stormComing(7),
  "under steam": underSteam,
  "in a fight": () => fight().game,
  "late on": () => late(1, here),
  "near the edge": () => forTheEdge(850),
};

describe("the trailer's scenes", () => {
  it.each(Object.entries(scenes))("%s: on the planet, no test game, names for anybody", (_, of) => {
    const game = of();
    expect(game.seed.startsWith(PLANET.mark)).toBe(true);
    expect(game.testing).toBeFalsy();
    const names = [game.called, ...game.boats.map((b) => b.name)];
    expect(names.filter((name) => CRUDE.test(name))).toEqual([]);
  });

  it("begin with the luck that the opening gives the page", () => {
    const { getRandomValues } = crypto;
    crypto.getRandomValues = ((into: Uint32Array) => into.fill(LUCK)) as typeof getRandomValues;
    try {
      expect(freshGame("sail", []).called).toBe(fresh().called);
    } finally {
      crypto.getRandomValues = getRandomValues;
    }
  });

  it("have a skiff short of the edge of the shallows, and a sloop past it", () => {
    const [skiff, sloop] = [offShelf("skiff", -100), offShelf("sloop", 20)];
    expect(depthAt(skiff.world, skiff.ship)).toBe("shallow");
    expect(depthAt(sloop.world, sloop.ship)).toBe("deep");
  });

  it("have a storm that is on its way and not there yet", () => {
    const game = stormComing(7);
    const [storm] = game.sky.systems;
    const seconds = storm && comesIn(game, storm, 25);
    expect(seconds).toBeGreaterThan(2);
    expect(seconds).toBeLessThan(12);
  });

  it("have one island's worth of experience to go to the fourth level", () => {
    const game = almostLevelled();
    expect(levelOf(game)).toBe(3);
    for (let ticks = 0; ticks < TICKS_PER_SECOND; ticks++) step(game, []);
    expect(levelOf(game)).toBe(4);
  });

  it("have a fight that both sides fight, and that is won with something lost", () => {
    const { game, orders } = fight();
    const began = game.ship.hands;
    const notes: BattleNote[] = orders.flatMap((act) =>
      obey(game, { type: "battle", act }).flatMap((e) => (e.type === "battle" ? [e.note] : [])),
    );
    for (const who of [0, 1]) {
      expect(
        notes.flatMap((n) => (n.what === "fired" && n.who === who && n.hits > 0 ? [n.aim] : [])),
      ).toEqual(["crew", "hull", "crew", "hull"]);
      expect(notes.some((n) => n.what === "moved" && n.who === who)).toBe(true);
    }
    expect(notes.at(-1)).toMatchObject({ what: "struck", who: 1 });
    expect(game.ship.hull).toBeLessThan(75);
    expect(game.ship.hands).toBeLessThan(began);
  });
});

describe("what isn't for strangers", () => {
  it("is known when it is seen", () => {
    for (const text of [
      "The fire doesn't give a shit.",
      "Loud as hell.",
      "its fat ass",
      "Half-Assed Idea",
    ])
      expect(text).toMatch(CRUDE);
    for (const text of [
      "Brass and glass",
      "Hello",
      "Passing the harbour",
      "A shell",
      "Scraped",
      "Class",
      "ballast",
    ])
      expect(text).not.toMatch(CRUDE);
  });
});
