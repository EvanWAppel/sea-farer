import { describe, expect, it } from "vitest";
import { EARLY_LESSONS, type LessonId } from "../../src/content/lessons";
import { type Game, newGame } from "../../src/sim/game";
import { learntBefore, mastered } from "../../src/sim/lessons";
import { command } from "../helpers/captains";
import { addBeast, addHazard, addRelic } from "../helpers/edge";
import { emptyIslands, gameAtHolding, hold } from "../helpers/holdings";
import { tended } from "../helpers/offices";
import { islandsOut } from "../helpers/upkeep";

/** One game that shows somebody has learnt each of these, and what was done to it. */
const DONE: [string, LessonId[], (game: Game) => void][] = [
  ["muskets aboard", ["sail", "goal", "wind", "home"], (g) => (g.ship.gear = ["muskets"])],
  ["work going on", ["anchor"], (g) => (g.work = { site: 0, progress: 0 })],
  ["a workshop going", ["home"], (g) => (g.jobs = [{ recipe: "planks", ticks: 99 }])],
  ["trade with a port", ["ports"], (g) => Object.assign(g.world.ports[0] ?? {}, { goodwill: 20 })],
  ["another hand", ["crew"], (g) => (g.ship.hands = 4)],
  ["a bigger ship", ["ship", "sail"], (g) => (g.ship.kind = "cutter")],
  ["a choice made", ["choices"], (g) => (g.perks = ["hands"])],
  ["an island", ["claim"], (g) => hold(g, emptyIslands(g)[0]?.id ?? -1)],
  ["a pact", ["envoys", "powers"], (g) => pact(g)],
  ["a captain with orders", ["captains"], (g) => command(g, {}, { order: { kind: "escort" } })],
  ["an island on the rim", ["edge"], (g) => hold(g, islandsOut(g, "rim")[0] as number)],
  ["the wardens beaten", ["machine"], (g) => Object.assign(g.hub, { settled: 5 })],
];
function pact(game: Game): void {
  const [power] = game.powers;
  if (power) power.terms.kind = "pact";
}

describe("what a game shows somebody to have learnt", () => {
  it("is nothing at the very start", () => {
    expect(mastered(newGame("green"))).toEqual([]);
  });

  it.each(DONE)("counts %s", (_, ids, does) => {
    const game = newGame("green");
    expect(mastered(game)).not.toEqual(expect.arrayContaining(ids));
    does(game);
    expect(mastered(game)).toEqual(expect.arrayContaining(ids));
  });

  it("doesn't take one island for knowing how to look after it, or guard it", () => {
    const { game, holding } = gameAtHolding({ garrison: 1 });
    expect(mastered(game)).not.toContain("holding");
    expect(mastered(game)).not.toContain("guards");
    holding.garrison = 6;
    expect(mastered(game)).toContain("guards");
  });

  it("counts taking an island by force as a fight, and an office as an office", () => {
    const { game } = gameAtHolding({ how: "force" });
    expect(mastered(game)).toEqual(expect.arrayContaining(["fight", "moving", "firing"]));
    expect(mastered(game)).not.toContain("offices");
    expect(mastered(tended().game)).toContain("offices");
  });
});

describe("what somebody from before there were lessons has learnt", () => {
  it("is the early ones, however little they have done", () => {
    expect(learntBefore(newGame("green"))).toEqual(EARLY_LESSONS);
    expect(EARLY_LESSONS).toContain("sail");
    expect(EARLY_LESSONS).not.toContain("claim");
  });

  it("is what they have come across, which isn't the same as having mastered it", () => {
    const game = newGame("green");
    const met: LessonId[] = ["hazards", "machinery", "creatures", "landmarks", "raids", "hub"];
    for (const id of met) expect(learntBefore(game)).not.toContain(id);
    game.world.hazards = [];
    addHazard(game, "wave", 0, 0, { met: true });
    addRelic(game, "ear", { known: true });
    addBeast(game, "hush", 200, { known: true });
    for (const l of game.world.landmarks) l.told = true;
    game.hub.tries = 1;
    hold(game, emptyIslands(game)[0]?.id ?? -1, { raid: { lands: 99, strength: 2 } });
    expect(learntBefore(game)).toEqual(expect.arrayContaining(met));
    for (const id of met) expect(mastered(game)).not.toContain(id);
  });
});
