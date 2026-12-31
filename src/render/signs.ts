import type { PowerId } from "../content/powers";
import { LABEL } from "../content/view";
import { TAU } from "../sim/geometry";
import { INK, lettering, PAPER, POWER_INK } from "./ink";

type Line = readonly (readonly [number, number])[];

/** A circle, near enough at this size. */
const RING: Line = Array.from({ length: 13 }, (_, i) => {
  const angle = (i / 12) * TAU;
  return [3.2 * Math.cos(angle), 3.2 * Math.sin(angle)] as const;
});

/**
 * A sign for each power, so that nobody has to tell them apart by colour: lines in a space 10 units
 * across, around the origin. The page draws the same ones.
 */
export const SIGNS: Record<PowerId, readonly Line[]> = {
  // Two levels. They agree.
  bureau: [
    [
      [-4, -2],
      [4, -2],
    ],
    [
      [-4, 2],
      [4, 2],
    ],
  ],
  // A coin, or a mooring ring with nobody holding it.
  salvage: [RING],
  // Open sea.
  unmoored: [
    [
      [-4.5, 2],
      [-2.2, -2.4],
      [0, 2],
      [2.2, -2.4],
      [4.5, 2],
    ],
  ],
  // A light, seen from above.
  attendants: [
    [
      [0, -4],
      [0, 4],
    ],
    [
      [-3.5, -2],
      [3.5, 2],
    ],
    [
      [-3.5, 2],
      [3.5, -2],
    ],
  ],
};

/** The same as a path on the page. */
export const signPath = (id: PowerId): string =>
  SIGNS[id].map((line) => `M${line.map((at) => at.join(" ")).join("L")}`).join("");

/** Something that carries a power's sign, and where, in pixels. */
export interface Marked {
  by: PowerId;
  x: number;
  y: number;
}

/** The signs of several things at once: everything of one colour is one stroke. */
function drawSigns(
  ctx: CanvasRenderingContext2D,
  marks: readonly Marked[],
  size: number,
  dx: number,
  dy: number,
): void {
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.7 * size;
  ctx.beginPath();
  for (const { by, x, y } of marks)
    for (const line of SIGNS[by])
      line.forEach(([sx, sy], i) => {
        const to = [x + (dx + sx) * size, y + (dy + sy) * size] as const;
        if (i === 0) ctx.moveTo(...to);
        else ctx.lineTo(...to);
      });
  ctx.stroke();
}

/** Who has any of these, and which. */
const byPower = (marks: readonly Marked[]): [PowerId, Marked[]][] =>
  [...new Set(marks.map((m) => m.by))].map((by) => [by, marks.filter((m) => m.by === by)]);

/** The same box beside each of these. One by one: as a single path they take ten times as long. */
function drawBoxes(
  ctx: CanvasRenderingContext2D,
  marks: readonly Marked[],
  size: number,
  [left, top, width, height]: readonly [number, number, number, number],
  colour: string,
): void {
  ctx.fillStyle = colour;
  for (const { x, y } of marks)
    ctx.fillRect(x + left * size, y + top * size, width * size, height * size);
}

/** Square, where the player's is swallow-tailed, and flown the same way: nobody shares an island. */
export function drawStandards(
  ctx: CanvasRenderingContext2D,
  marks: readonly Marked[],
  size: number,
): void {
  if (marks.length === 0) return;
  drawBoxes(ctx, marks, size, [-17, -24, 18, 15], PAPER);
  for (const [by, own] of byPower(marks))
    drawBoxes(ctx, own, size, [-16, -23, 16, 13], POWER_INK[by]);
  drawBoxes(ctx, marks, size, [-1, -24, 2, 24], INK);
  drawSigns(ctx, marks, size, -8.5, -16.5);
}

/** The sign on a round of the power's colour: on its fleets, and by the names of its regions. */
export function drawSeals(
  ctx: CanvasRenderingContext2D,
  marks: readonly Marked[],
  size: number,
): void {
  if (marks.length === 0) return;
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 1.5 * size;
  for (const { by, x, y } of marks) {
    ctx.fillStyle = POWER_INK[by];
    ctx.beginPath();
    ctx.arc(x, y, 7.5 * size, 0, TAU);
    ctx.fill();
    ctx.stroke();
  }
  drawSigns(ctx, marks, size, 0, 0);
}

/** Once any two flags of the same owner in a sea touch, one speaks for
 * the whole group. The list of islands itself stays intact for warnings. */
export function flagCounts<T extends { x: number; y: number; region: number; by?: PowerId }>(
  marks: T[],
): Map<T, number> {
  const counts = new Map<T, number>();
  const groups = new Map<string, T[]>();
  for (const mark of marks) {
    const key = [mark.by, mark.region].join();
    const group = groups.get(key) ?? [];
    group.push(mark);
    groups.set(key, group);
  }
  for (const group of groups.values()) {
    if (
      !group.some((a, i) =>
        group.some(
          (b, j) =>
            j < i &&
            Math.abs(a.x - b.x) < LABEL.flagWidth &&
            Math.abs(a.y - b.y) < LABEL.flagHeight,
        ),
      )
    )
      continue;
    const first = group.reduce((a, b) => (a.y <= b.y ? a : b));
    for (const m of group) counts.set(m, m === first ? group.length : 0);
  }
  return counts;
}

export function drawCount(
  ctx: CanvasRenderingContext2D,
  at: { x: number; y: number },
  count: number,
) {
  ctx.save();
  ctx.font = lettering(LABEL.count, "bold", undefined, 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.strokeStyle = PAPER;
  ctx.fillStyle = INK;
  ctx.lineWidth = 3;
  const x = at.x + LABEL.gap,
    y = at.y - LABEL.flagHeight / 2;
  ctx.strokeText(String(count), x, y);
  ctx.fillText(String(count), x, y);
  ctx.restore();
}
