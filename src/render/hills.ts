import { CONTOUR, HACHURE, SPOT } from "../content/hills";
import { TAU, type Vec } from "../sim/geometry";
import type { Island } from "../sim/world";
import { type Ground, lieAt, shoreAt } from "./height";
import { bend, type Points, rolls, trace } from "./illustrations";
import { INK, lettering } from "./ink";
import { scatter } from "./scatter";

/**
 * Hills as a chart draws them (T-L01): lines of one height, short strokes down the steepest ground,
 * and the height of the summit. Worked out once for each island, about its middle, by a hand that
 * strays and lifts its pen in the same places every time.
 */

/** One line round everything this high. All of them close, as nothing on an island is cut off. */
export interface Contour {
  high: number;
  points: Points;
}

export interface Survey {
  contours: Contour[];
  /** Strokes down the slope: where each begins and ends, four numbers to a stroke. */
  hachures: Points;
  summit: Vec & { high: number };
  /** How far it is from one line to the next, on the whole. */
  apart: number;
  /** How large its squares are, next to those of a small island. */
  size: number;
}

const SALT = 137;

/** The heights of an island in squares, with the unsteadiness of the hand in them. */
interface Grid {
  n: number;
  square: number;
  /** Where the first corner is, in both directions. */
  from: number;
  at: Float64Array;
}

function gridOf(ground: Ground): Grid {
  const { id, reach } = ground.island;
  const { wide, reach: usual, power } = CONTOUR.square;
  const square = wide * (reach / usual) ** power;
  const half = Math.ceil(reach / square) + 1;
  const n = half * 2 + 1;
  const from = -half * square;
  const at = new Float64Array(n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const high = lieAt(ground, from + i * square, from + j * square);
      // The hand strays by a share of the way to the next line, so that lines never cross.
      const stray = (scatter(i, j, SALT + id) - 0.5) * 2 * CONTOUR.hand * CONTOUR.every;
      at[j * n + i] = high > 0 ? high + stray * Math.min(1, high / CONTOUR.every) : high;
    }
  return { n, square, from, at };
}

/** A closed line with its corners taken off: each point goes halfway to between its neighbours. */
function eased(points: Points): Points {
  const n = points.length;
  return points.map(
    (v, i) => v / 2 + ((points[(i + 2) % n] as number) + (points[(i + n - 2) % n] as number)) / 4,
  );
}

/** Lines of one height through a grid, by its squares: every level a line of its own. */
function linesOf({ n, square, from, at }: Grid): Contour[] {
  const { every, least } = CONTOUR;
  /** For each level, the sides of squares that a line goes between, two by two. */
  const steps: number[][] = [];
  for (let j = 0; j < n - 1; j++)
    for (let i = 0; i < n - 1; i++) {
      const k = j * n + i;
      const a = at[k] as number;
      const b = at[k + 1] as number;
      const c = at[k + n + 1] as number;
      const d = at[k + n] as number;
      const most = Math.max(a, b, c, d);
      if (most < every) continue;
      // The sides of this square. A corner owns the one to its right, and then the one below it.
      const [above, right, below, left] = [k * 2, k * 2 + 3, (k + n) * 2, k * 2 + 1];
      const first = Math.max(1, Math.floor(Math.min(a, b, c, d) / every) + 1);
      for (let level = first; level * every <= most; level++) {
        const high = level * every;
        const [isA, isB, isC, isD] = [a >= high, b >= high, c >= high, d >= high];
        const to = steps[level] ?? [];
        steps[level] = to;
        // Over a saddle there are two lines, and the middle says which corners belong together.
        if (isA === isC && isB === isD) {
          if ((a + b + c + d) / 4 >= high === isA) to.push(above, right, below, left);
          else to.push(left, above, right, below);
          continue;
        }
        if (isA !== isB) to.push(above);
        if (isB !== isC) to.push(right);
        if (isC !== isD) to.push(below);
        if (isD !== isA) to.push(left);
      }
    }

  /** Where a level crosses the side of a square. */
  const crossing = (side: number, level: number): [number, number] => {
    const corner = side >> 1;
    const down = side & 1;
    const [low, high] = [at[corner] as number, at[corner + (down ? n : 1)] as number];
    const t = (level - low) / (high - low);
    const [i, j] = [corner % n, Math.floor(corner / n)];
    return [from + (i + (down ? 0 : t)) * square, from + (j + (down ? t : 0)) * square];
  };
  const contours: Contour[] = [];
  steps.forEach((pairs, k) => {
    /** The one or two sides that each side is joined to. */
    const joined = new Map<number, number[]>();
    const join = (a: number, b: number) => {
      const have = joined.get(a);
      if (have) have.push(b);
      else joined.set(a, [b]);
    };
    for (let p = 0; p < pairs.length; p += 2) {
      const [a, b] = [pairs[p] as number, pairs[p + 1] as number];
      join(a, b);
      join(b, a);
    }
    for (const start of joined.keys()) {
      const points: Points = [];
      let side: number | undefined = start;
      while (side !== undefined) {
        const next: number[] | undefined = joined.get(side);
        if (!next) break;
        points.push(...crossing(side, k * every));
        joined.delete(side);
        side = next.find((s) => joined.has(s));
      }
      if (points.length / 2 >= least) contours.push({ high: k * every, points: eased(points) });
    }
  });
  return contours;
}

/** Which way is up, and how steep, between the corners of the grid. */
function slopeAt({ n, square, from, at }: Grid, x: number, y: number): Vec {
  const [u, v] = [(x - from) / square, (y - from) / square];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [s, t] = [u - i, v - j];
  const k = j * n + i;
  const [a, b, c, d] = [at[k], at[k + 1], at[k + n + 1], at[k + n]] as [
    number,
    number,
    number,
    number,
  ];
  return {
    x: ((b - a) * (1 - t) + (c - d) * t) / square,
    y: ((d - a) * (1 - s) + (c - b) * s) / square,
  };
}

/** Strokes from each line down toward the next, wherever the ground falls fast enough. */
function hachuresOf(ground: Ground, grid: Grid, contours: readonly Contour[]): Points {
  const { long, closer, least } = HACHURE;
  const size = grid.square / CONTOUR.square.wide;
  // Big land is as steep as small land and rises for longer, so it takes less to stand out.
  const slope = HACHURE.slope / Math.sqrt(size);
  const gap = HACHURE.gap * size;
  const roll = rolls(ground.island.id, SALT + 1);
  const strokes: Points = [];
  for (const { points } of contours) {
    /** Those side by side so far. One or two by themselves would be a slip of the pen. */
    let run: Points = [];
    const end = () => {
      if (run.length >= least * 4) strokes.push(...run);
      run = [];
    };
    let left = gap * roll();
    const n = points.length;
    for (let p = 0; p < n; p += 2) {
      const [x, y] = [points[p] as number, points[p + 1] as number];
      const [dx, dy] = [(points[(p + 2) % n] as number) - x, (points[(p + 3) % n] as number) - y];
      const far = Math.hypot(dx, dy);
      while (left < far) {
        const [sx, sy] = [x + (dx * left) / far, y + (dy * left) / far];
        const up = slopeAt(grid, sx, sy);
        const steep = Math.hypot(up.x, up.y);
        left += gap * Math.max(closer, Math.min(1, slope / steep)) * (0.65 + roll() * 0.7);
        if (steep < slope) {
          end();
          continue;
        }
        const reach = (CONTOUR.every / steep) * (long[0] + (long[1] - long[0]) * roll());
        const [ex, ey] = [sx - (up.x / steep) * reach, sy - (up.y / steep) * reach];
        if (Math.hypot(ex, ey) > shoreAt(ground, Math.atan2(ey, ex)) - 1) continue;
        run.push(sx, sy, ex, ey);
      }
      left -= far;
    }
    end();
  }
  return strokes;
}

/** Everything the chart draws of an island's hills. */
export function surveyOf(ground: Ground): Survey {
  const grid = gridOf(ground);
  const contours = linesOf(grid);
  const { n, square, from, at } = grid;
  let best = 0;
  for (let k = 0; k < at.length; k++) if ((at[k] as number) > (at[best] as number)) best = k;
  let summit = { x: from + (best % n) * square, y: from + Math.floor(best / n) * square, high: 0 };
  summit.high = lieAt(ground, summit.x, summit.y);
  // The top is somewhere between the corners.
  for (let step = square / 2; step > square / 40; step /= 2)
    for (let turn = 0; turn < 8; turn++) {
      const x = summit.x + Math.cos((turn / 8) * TAU) * step;
      const y = summit.y + Math.sin((turn / 8) * TAU) * step;
      const high = lieAt(ground, x, y);
      if (high > summit.high) summit = { x, y, high };
    }
  const { reach } = ground.island;
  return {
    contours,
    hachures: hachuresOf(ground, grid, contours),
    summit,
    apart: (reach * 0.6 * CONTOUR.every) / Math.max(CONTOUR.every, summit.high),
    size: square / CONTOUR.square.wide,
  };
}

/** Somewhere to keep clear of. */
interface Round extends Vec {
  r: number;
}

/** An island's hills, ready to draw. */
export interface Hills {
  survey: Survey;
  /** Every line but the heavy ones, and those. */
  fine: Path2D;
  strong: Path2D;
  /** The strokes, less those where something else is drawn, */
  strokes: Path2D;
  /** whether there is room for the height of the summit, */
  spot: boolean;
  /** and what was drawn there when that was worked out. */
  key: string | null;
}

/** A line as a pen draws it: lifted now and then, and put down again a little farther on. */
function ink(path: Path2D, { points }: Contour, seed: number): void {
  const n = points.length / 2;
  const { every, gap } = CONTOUR.lift;
  const roll = rolls(seed, SALT + 2);
  const next = () => Math.round(every[0] + (every[1] - every[0]) * roll());
  // A short one is drawn in one go.
  if (n < every[0]) {
    bend(path, points, true);
    return;
  }
  const at = (i: number): [number, number] => [
    points[(i % n) * 2] as number,
    points[(i % n) * 2 + 1] as number,
  ];
  const start = Math.floor(roll() * n);
  for (let i = 0; i < n; ) {
    let to = Math.min(n, i + next());
    if (n - to < every[0] / 2) to = n;
    const run: Points = [];
    for (let k = i; k < to; k++) run.push(...at(start + k));
    // The end is drawn short of where the next begins.
    const [[x, y], [endX, endY]] = [at(start + to - 1), at(start + to)];
    const far = Math.hypot(endX - x, endY - y);
    const share = Math.max(0.1, 1 - gap / Math.max(gap, far));
    run.push(x + (endX - x) * share, y + (endY - y) * share);
    bend(path, run);
    i = to;
  }
}

export function hillsOf(ground: Ground): Hills {
  const survey = surveyOf(ground);
  const [fine, strong] = [new Path2D(), new Path2D()];
  survey.contours.forEach((line, i) => {
    const isHeavy = (line.high / CONTOUR.every) % CONTOUR.heavy === 0;
    ink(isHeavy ? strong : fine, line, ground.island.id * 97 + i);
  });
  return { survey, fine, strong, strokes: new Path2D(), key: null, spot: true };
}

/** How far along from one number to another this is, from 0 to 1. */
const shareOf = (at: number, [from, to]: readonly [number, number]): number =>
  Math.min(1, Math.max(0, (at - from) / (to - from)));

/** Whether an island is large enough on the screen, at this zoom, for its hills to show. */
export const showsHills = ({ reach }: Pick<Island, "reach">, zoom: number): boolean =>
  reach * zoom >= CONTOUR.from;

/** Whether anything shows at this zoom that has to make room for other drawings. */
export const needsRoom = (zoom: number): boolean => zoom > Math.min(HACHURE.zoom[0], SPOT.zoom[0]);

/** Leave out the strokes, and the height of the summit, where something else is drawn. */
export function keepClear(hills: Hills, rounds: readonly Round[]): void {
  const key = rounds
    .map(({ x, y, r }) => `${Math.round(x)},${Math.round(y)},${Math.round(r)}`)
    .join();
  if (key === hills.key) return;
  const { hachures, summit } = hills.survey;
  const strokes = new Path2D();
  const half = (HACHURE.wide * hills.survey.size) / 2;
  for (let i = 0; i < hachures.length; i += 4) {
    const [x, y, ex, ey] = hachures.slice(i, i + 4) as [number, number, number, number];
    const [mx, my] = [(x + ex) / 2, (y + ey) / 2];
    if (rounds.some((o) => Math.hypot(o.x - mx, o.y - my) < o.r)) continue;
    const wide = half / Math.max(half, Math.hypot(ex - x, ey - y));
    const [ox, oy] = [(y - ey) * wide, (ex - x) * wide];
    trace(strokes, [x + ox, y + oy, x - ox, y - oy, ex, ey], true);
  }
  const spot = rounds.every((o) => Math.hypot(o.x - summit.x, o.y - summit.y) > o.r + SPOT.room);
  Object.assign(hills, { key, strokes, spot });
}

/** The strokes down the steep side, about the middle of the island. */
export function drawHachures(ctx: CanvasRenderingContext2D, hills: Hills, px: number): void {
  const shows = shareOf(1 / px, HACHURE.zoom);
  if (shows <= 0) return;
  ctx.fillStyle = INK;
  ctx.globalAlpha = HACHURE.ink * shows;
  ctx.fill(hills.strokes);
  ctx.globalAlpha = 1;
}

/** The height of the summit beside a mark, about the middle of the island, on `land` of this colour. */
export function drawSpot(
  ctx: CanvasRenderingContext2D,
  hills: Hills,
  land: string,
  px: number,
): void {
  const shows = shareOf(1 / px, SPOT.zoom);
  if (shows <= 0 || !hills.spot) return;
  const { x, y, high } = hills.survey.summit;
  const m = SPOT.mark * px;
  ctx.globalAlpha = shows;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.moveTo(x, y - m * 1.2);
  ctx.lineTo(x + m, y + m * 0.7);
  ctx.lineTo(x - m, y + m * 0.7);
  ctx.fill();
  ctx.font = lettering(SPOT.size * px, "");
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  ctx.strokeStyle = land;
  ctx.lineWidth = SPOT.round * px;
  const [left, foot] = [x + 5 * px, y + SPOT.size * 0.36 * px];
  const text = String(Math.round(high));
  ctx.strokeText(text, left, foot);
  ctx.globalAlpha = SPOT.ink * shows;
  ctx.fillText(text, left, foot);
  ctx.globalAlpha = 1;
}

/** The contours of an island, about its middle. `px` is one screen pixel in world units. */
export function drawContours(ctx: CanvasRenderingContext2D, hills: Hills, px: number): void {
  const { fine, strong, apart } = CONTOUR;
  const pixels = hills.survey.apart / px;
  const [some, all] = [shareOf(pixels * CONTOUR.heavy, apart), shareOf(pixels, apart)];
  const pen = px * Math.max(1, Math.sqrt(1 / px / CONTOUR.widen));
  ctx.strokeStyle = INK;
  ctx.lineCap = "round";
  if (all > 0) {
    ctx.globalAlpha = fine.ink * all;
    ctx.lineWidth = fine.wide * pen;
    ctx.stroke(hills.fine);
  }
  if (some > 0) {
    ctx.globalAlpha = strong.ink * some;
    ctx.lineWidth = strong.wide * pen;
    ctx.stroke(hills.strong);
  }
  ctx.globalAlpha = 1;
}
