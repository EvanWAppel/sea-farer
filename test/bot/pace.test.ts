import { describe, expect, it } from "vitest";
import { begin, climb, survey } from "../../src/bot/pace";
import { FROZEN } from "../../src/bot/planets";

// `pnpm planets "Some Name" 3` measures a planet. These only prove that it can be measured.
describe("how a new player's first hours go", () => {
  it("is timed from the start to a cutter, for a start other than sail", () => {
    const { muskets, cutter, losses, stuck, ...of } = begin("Trivet Major", "steam", 2, 2);
    expect(of).toMatchObject({ name: "Trivet Major", drive: "steam", luck: 2 });
    expect(muskets).toBeGreaterThan(0.1);
    expect(cutter).toBeGreaterThan(muskets as number);
    expect(cutter).toBeLessThan(2);
    expect(losses).toBe(0);
    expect(stuck).toBeNull();
  });

  it("goes on to an island, and stops when the time is up", () => {
    const pace = climb("Trivet Major", "sail", 1, 1);
    expect(pace.muskets).toBeLessThan(1);
    expect(pace.island).toBeGreaterThan(pace.muskets as number);
    expect(pace.sloop).toBeNull();
  });
});

describe("a steamer that builds an empire", () => {
  it("keeps something to burn aboard", () => {
    const pace = climb(FROZEN, "steam", 1, 2);
    expect(pace.muskets).toBeLessThan(0.5);
    expect(pace.sloop).toBeLessThan(2);
  });
});

describe("a survey by name", () => {
  it("is of the planet of that name", () => {
    expect(survey("Trivet Major").name).toBe("Trivet Major");
  });
});
