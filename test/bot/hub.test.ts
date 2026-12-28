import { describe, expect, it } from "vitest";
import { descend, type Fit, planet } from "../../src/bot/duel";

const cutter: Fit = { hull: "cutter", hands: 9, gear: ["muskets", "guns"] };

describe("fights at the hub, for tuning", () => {
  it("come out the same for the same seed, and not all alike", () => {
    const game = planet("hub");
    const run = (seed: string) => descend(game, seed, [cutter], "machine");
    expect(run("a")).toEqual(run("a"));
    const all = ["b", "c", "d"].map((seed) => JSON.stringify(run(seed)));
    expect(new Set(all).size).toBeGreaterThan(1);
  });

  it("can be won by the work, and end", () => {
    const game = planet("hub");
    const all = Array.from({ length: 4 }, (_, i) => descend(game, `w${i}`, [cutter], "machine"));
    expect(all.some((r) => r.how === "tended" && r.winner === "you")).toBe(true);
    expect(all.every((r) => r.how !== "unfinished")).toBe(true);
  });

  it("are against a power's ships until those are out of the way, however many there are", () => {
    const game = planet("hub");
    const result = descend(game, "r", [cutter, cutter], "rivals");
    expect(result.how).not.toBe("tended");
    expect(game.boats.some((b) => b.kind === "warden")).toBe(false);
  });
});
