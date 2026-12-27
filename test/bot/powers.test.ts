import { describe, expect, it } from "vitest";
import { settled, watch } from "../../src/bot/powers";
import { POWER_IDS } from "../../src/content/powers";

describe("watching a planet without a player", () => {
  it("writes down how it stood every ten days, and what happened in between", () => {
    const { standings, taken, won, islands, wars } = watch("watched", 60);
    expect(standings.map((s) => s.day)).toEqual([0, 10, 20, 30, 40, 50, 60]);
    expect(taken).toHaveLength(6);
    expect(won.every((n, i) => n <= (taken[i] ?? 0))).toBe(true);
    const held = (at: number) =>
      POWER_IDS.reduce((sum, id) => sum + (standings[at]?.islands[id] ?? 0), 0);
    const all = taken.reduce((sum, n) => sum + n, 0) - won.reduce((sum, n) => sum + n, 0);
    expect(held(6) - held(0)).toBe(all);
    expect(held(6)).toBeLessThan(islands);
    for (const { day, days } of wars) expect(day + (days ?? 0)).toBeLessThanOrEqual(60);
    // The same planet, left alone for as long.
    const { domains } = settled("watched", 60);
    for (const id of POWER_IDS)
      expect(domains.filter((d) => d.by === id)).toHaveLength(standings[6]?.islands[id] ?? -1);
  });
});
