import { describe, expect, it } from "vitest";
import { queueDrop } from "../../src/app/queue-drag";

const queue = { left: 50, top: 20, right: 400, bottom: 390 };
// An item still being made, plus three waiting jobs with different space costs.
// A made job at index 3 stays put in the simulation's list.
const rows = [
  { which: 1, top: 140, bottom: 172 },
  { which: 2, top: 176, bottom: 272 },
  { which: 4, top: 276, bottom: 340 },
];
const waiting = (which: number) => ({ which, state: "waiting", spare: false }) as const;
const at = (which: number, y: number, x = 170) => queueDrop(waiting(which), { x, y }, queue, rows);

describe("dragging in the workshop", () => {
  it("uses actual row centres and the original job indices in either direction", () => {
    expect(at(1, 222)).toBeNull();
    expect(at(1, 226)).toBe(2);
    expect(at(4, 222)).toBe(2);
    expect(at(4, 226)).toBeNull();
    expect(at(1, 308)).toBe(4);
    expect(at(4, 156)).toBe(1);
    expect(at(2, 224)).toBeNull();
  });
  it("only treats a drop beyond the queue as removal", () => {
    expect(at(2, 100)).toBe(1);
    expect(at(1, 370)).toBe(4);
    for (const [x, y] of [
      [0, 220],
      [500, 220],
      [230, 0],
      [230, 420],
    ] as const)
      expect(at(2, y, x)).toBe("off");
  });
  it("protects work in hand and finished goods, and lets a spare engine come off only", () => {
    for (const state of ["hand", "made"] as const) {
      for (const x of [40, 160])
        expect(queueDrop({ which: 0, state, spare: false }, { x, y: 240 }, queue, rows)).toBeNull();
    }
    const spare = { which: 3, state: "made", spare: true } as const;
    expect(queueDrop(spare, { x: 0, y: 240 }, queue, rows)).toBe("off");
    expect(queueDrop(spare, { x: 90, y: 240 }, queue, rows)).toBeNull();
  });
  it("does not guess when a waiting row is no longer present", () => {
    expect(at(8, 200)).toBeNull();
    expect(at(8, 200, 410)).toBeNull();
  });
});
