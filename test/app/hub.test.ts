import { describe, expect, it } from "vitest";
import { answersFor, hubReport } from "../../src/app/hub";
import { barWords } from "../../src/app/trial";
import { ANSWERS, CONTEST, WIN } from "../../src/content/hub";
import { EPILOGUES, HUB_BARS } from "../../src/content/hub-words";
import { POWER_IDS } from "../../src/content/powers";
import { obey } from "../../src/sim/game";
import { type Game, ticksIn } from "../../src/sim/state";
import { strengthNow, strengthOf } from "../../src/sim/strength";
import { agreed, neighbours } from "../helpers/dealings";
import { hubGame } from "../helpers/hub";

describe("what a page can say of the hub", () => {
  it("while it is sealed: how much of the planet it still takes, and nothing of what is below", () => {
    const game = neighbours(3);
    const { stage, regions, below, bar, settled } = hubReport(game);
    expect(stage).toBe("sealed");
    expect(regions).toMatchObject({ needed: WIN.regions, of: 23 });
    expect(regions.held).toBeLessThan(WIN.regions);
    expect(below).toBeNull();
    expect(settled).toBeNull();
    expect(bar).toMatch(/shut/);
  });

  it("once it is open: whose ships wait, how many against how many, and how strong they are", () => {
    const game = hubGame(1);
    const { below, bar } = hubReport(game);
    expect(bar).toBeNull();
    expect(below).toMatchObject({ what: "rivals", ships: 2, yours: 2, but: null });
    expect(below?.who).toMatch(/2 ships waiting/);
    expect(below?.looks).toBe("About your size");
    // Looking changes nothing, and who is there is who was looked at.
    const before = JSON.stringify(game);
    hubReport(game);
    expect(JSON.stringify(game)).toBe(before);
    const mine = strengthNow(game) + strengthOf(game.boats[0]?.ship as Game["ship"]);
    obey(game, { type: "go-down" });
    const theirs = game.battle?.fighters.filter((f) => f.side === "them") ?? [];
    const sum = theirs.reduce(
      (all, f) => all + strengthOf(game.boats.find((b) => b.id === f.boat)?.ship as Game["ship"]),
      0,
    );
    expect(below?.strength).toBeCloseTo(sum / mine, 6);
  });

  it("tells of the machine once nobody is in the way, and that its keepers are more than they look", () => {
    for (const game of [hubGame(0, { cleared: true }), hubGame()]) {
      for (const id of POWER_IDS) agreed(game, id, { kind: "pact" });
      const { below } = hubReport(game);
      expect(below).toMatchObject({ what: "machine", power: null, ships: 1 });
      expect(below?.but).toMatch(/Nobody is aboard/);
    }
  });

  it("says why the player can't go down, in the same words as the refusal", () => {
    const { "go-down": bars } = HUB_BARS;
    const barred = (change: (game: Game) => void) => {
      const game = hubGame();
      change(game);
      expect(barWords(game, { type: "go-down" })).toBe(hubReport(game).bar);
      return hubReport(game).bar;
    };
    expect(barred((g) => Object.assign(g.ship, { anchored: false }))).toBe(bars["too-far"]);
    expect(barred((g) => Object.assign(g.ship, { gear: [] }))).toBe(bars.unarmed);
    // An order doesn't know for how long. The page does.
    const shut = hubGame(0, { ready: ticksIn(100) });
    expect(barWords(shut, { type: "go-down" })).toBe(bars["too-soon"]);
    expect(hubReport(shut).bar).toMatch(/opens again in 60 days/);
  });

  it("counts the days until it opens again", () => {
    const game = hubGame();
    expect(hubReport(game).shutFor).toBeNull();
    game.hub.ready = game.tick + ticksIn(CONTEST.reseals);
    expect(hubReport(game).shutFor).toBeCloseTo(CONTEST.reseals, 6);
  });

  it("has three answers, and each says what it does in the numbers it does it in", () => {
    const [keep, slow, share] = answersFor();
    expect(keep?.does).toContain(`${ANSWERS.keep.coin} coin a day`);
    expect(slow?.does).toContain("50%");
    expect(share?.does).toContain(`${ANSWERS.share.view} points better`);
    const names = answersFor().map((a) => a.name);
    expect(new Set(names).size).toBe(3);
  });

  it("remembers what was answered", () => {
    const game = hubGame();
    game.hub.stage = "asking";
    expect(hubReport(game)).toMatchObject({ stage: "asking", below: null, settled: null });
    obey(game, { type: "answer-machine", answer: "slow" });
    expect(hubReport(game).settled).toMatchObject({ id: "slow", epilogue: EPILOGUES.slow });
    expect(hubReport(game).bar).toBe(HUB_BARS["go-down"]["not-now"]);
    const asked = hubGame(0, { stage: "asking" });
    obey(asked, { type: "answer-machine", answer: "share" });
    // It is read long afterwards as well, when there are wars again.
    expect(hubReport(asked).settled?.does).toMatch(/^Every war ended.* there was a truce/);
  });
});
