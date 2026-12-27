import { describe, expect, it } from "vitest";
import { duels, type Fit, planet } from "../../src/bot/duel";

// `pnpm fights` measures balance over thousands of fights. These only catch it falling apart.
describe("the opponent against itself", () => {
  const game = planet("duels");
  const fights = (you: Fit, them: Fit) =>
    (["you", "them"] as const).flatMap((first) =>
      duels(game, `quick-${first}`, { you, them, first, style: "thinking" }, 0, 10),
    );
  const wins = (results: ReturnType<typeof fights>) =>
    results.filter((r) => r.winner === "you").length / results.length;

  it("finishes every fight, and equals are about equal", () => {
    const results = fights({ hull: "skiff", hands: 3 }, { hull: "skiff", hands: 3 });
    expect(results.every((r) => r.how !== "unfinished")).toBe(true);
    expect(wins(results)).toBeGreaterThan(0.25);
    expect(wins(results)).toBeLessThan(0.75);
    const rounds = results.reduce((sum, r) => sum + r.rounds, 0) / results.length;
    expect(rounds).toBeGreaterThan(4);
    expect(rounds).toBeLessThan(10);
  });

  it("mostly goes to the stronger side", () => {
    const big: Fit = { hull: "cutter", hands: 9 };
    const small: Fit = { hull: "cutter", hands: 5 };
    expect(wins(fights(big, small))).toBeGreaterThan(0.7);
    expect(wins(fights(small, big))).toBeLessThan(0.3);
  });

  it("is the same every time for the same seed", () => {
    const [a, b] = [0, 1].map(() =>
      fights({ hull: "skiff", hands: 2 }, { hull: "skiff", hands: 2 }),
    );
    expect(a).toEqual(b);
  });
});
