import { describe, expect, it } from "vitest";
import { ASHORE } from "../../src/content/empire-words";
import { stageNotice, TROUBLES } from "../../src/content/holding-words";
import { CLAIM, STAGES } from "../../src/content/holdings";

const BANDS = ["easy", "middling", "hard"] as const;
const [, ...WORSE] = STAGES;

describe("what is said about dealing with an island", () => {
  it("sends the player to anchor there, as nothing else counts as a visit", () => {
    expect(TROUBLES.forgotten.fix).toMatch(/^Anchor there/);
  });

  it("warns how long an island that is let go won't have them back, and what a port will think", () => {
    for (const about of [ASHORE.letGoAbout, ASHORE.letGoPort])
      expect(about).toContain(`have you back for ${CLAIM.wary} days`);
    expect(ASHORE.letGoPort).toContain("think much less of you");
  });
});

describe("what is said when an island changes its mind", () => {
  it("always names the island, what is wrong and what fixes it, when things get worse", () => {
    for (const stage of WORSE)
      for (const band of BANDS)
        for (const [id, { wrong, fix }] of Object.entries(TROUBLES))
          for (const turn of [0, 1, 2]) {
            const trouble = id as keyof typeof TROUBLES;
            const said = stageNotice({
              island: "Mild Reach",
              band,
              stage,
              worse: true,
              trouble,
              turn,
            });
            expect(said.startsWith("Mild Reach")).toBe(true);
            expect(said).toContain(wrong);
            expect(said).toContain(fix);
          }
  });

  it("still says what to do when nothing is wrong there any more", () => {
    const news = { island: "Mild Reach", band: "hard", stage: "raids", turn: 4 } as const;
    expect(stageNotice({ ...news, worse: true, trouble: null })).toMatch(/Keep it fed/);
  });

  it("has three different things to say for every stage, band and direction", () => {
    const said = new Set<string>();
    for (const worse of [true, false])
      for (const stage of worse ? WORSE : STAGES.slice(0, -1))
        for (const band of BANDS)
          for (const turn of [0, 1, 2])
            said.add(stageNotice({ island: "X", band, stage, worse, trouble: "bare", turn }));
    expect(said.size).toBe(2 * 3 * 3 * 3);
  });
});
