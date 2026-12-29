import { describe, expect, it, vi } from "vitest";
import { freshGame } from "../../src/app/luck";
import { PLANET } from "../../src/content/planet";
import { embark } from "../../src/sim/game";

describe("a new game", () => {
  it("has luck that no other has", () => {
    const [a, b] = [freshGame("sail", []), freshGame("steam", [])];
    expect(a.seed).toMatch(new RegExp(`^${PLANET.mark}[0-9a-f]{16}$`));
    expect(a.seed).not.toBe(b.seed);
    expect(b.ship.drive).toBe("steam");
    expect([a.testing, freshGame("sail", [], true).testing]).toEqual([false, true]);
  });

  it("has a ship called something else than those of the games there are", () => {
    // The same luck twice, and then some other.
    const lucks = [1, 1, 2];
    vi.spyOn(crypto, "getRandomValues").mockImplementation((into) => {
      (into as unknown as Uint32Array).fill(lucks.shift() ?? 3);
      return into;
    });
    const first = freshGame("sail", []);
    const next = freshGame("sail", [first.called]);
    vi.restoreAllMocks();
    expect(first).toEqual(embark("0000000100000001"));
    expect(next).toEqual(embark("0000000200000002"));
    expect(next.called).not.toBe(first.called);
  });
});
