import { OLD_MAN } from "../content/contacts";
import { DRAWING, SITE_ART, WASH, type Washes } from "../content/drawing";
import type { SiteKind } from "../content/sites";
import { TAU, type Vec } from "../sim/geometry";
import type { Site } from "../sim/sites";
import { coastRadius, type Island, islandById, type World } from "../sim/world";
import { type Camera, inView } from "./camera";
import { INK, LAND } from "./ink";
import { scatter } from "./scatter";

/**
 * The chart's drawing kit (D-063): small things inked by an unsteady hand over a thin wash of colour.
 * Everything is made of straight lines and simple bends, worked out once and kept, and placed by
 * numbers that are the same every time, so nothing moves between frames, reloads or saves.
 */

/** One pass over the paper: what is behind is painted out, then comes the wash, then the pen. */
export interface Coat {
  /** Painted out in `paper`, so that nothing behind shows through. Left alone when that is null. */
  ground: Path2D;
  paper: string | null;
  /** Filled thinly in `tint`. */
  wash: Path2D;
  tint: string;
  /** Drawn with the pen. */
  ink: Path2D;
  /** Filled in ink. */
  solid: Path2D;
}

/** A drawing about a point of its own, in world units, back to front. */
export type Picture = Coat[];

/** Points, as x, y, x, y and so on. */
export type Points = number[];

/** Numbers in [0, 1), one after another, the same every time for the same seed. */
export type Roll = () => number;

export function newCoat(tint: string, paper: string | null = LAND): Coat {
  return {
    ground: new Path2D(),
    paper,
    wash: new Path2D(),
    tint,
    ink: new Path2D(),
    solid: new Path2D(),
  };
}

export function rolls(seed: number, salt: number): Roll {
  let n = 0;
  return () => scatter(seed, n++, salt);
}

const between = (roll: Roll, [least, most]: readonly [number, number]): number =>
  least + (most - least) * roll();

/** The same points, as an unsteady hand would put them: each up to `by` out, either way. */
export function shaky(roll: Roll, by: number, points: Points): Points {
  return points.map((v) => v + (roll() - 0.5) * 2 * by);
}

/** Straight lines from point to point. */
export function trace(path: Path2D, points: Points, closed = false): void {
  for (let i = 0; i + 1 < points.length; i += 2) {
    const [x, y] = [points[i] as number, points[i + 1] as number];
    if (i === 0) path.moveTo(x, y);
    else path.lineTo(x, y);
  }
  if (closed) path.closePath();
}

/** One line that bends its way past every point, touching the first and last unless it is closed. */
export function bend(path: Path2D, points: Points, closed = false): void {
  const n = points.length / 2;
  const x = (i: number) => points[(i % n) * 2] as number;
  const y = (i: number) => points[(i % n) * 2 + 1] as number;
  if (n < 3) {
    trace(path, points, closed);
    return;
  }
  if (closed) {
    path.moveTo((x(n - 1) + x(0)) / 2, (y(n - 1) + y(0)) / 2);
    for (let i = 0; i < n; i++)
      path.quadraticCurveTo(x(i), y(i), (x(i) + x(i + 1)) / 2, (y(i) + y(i + 1)) / 2);
    path.closePath();
    return;
  }
  path.moveTo(x(0), y(0));
  for (let i = 1; i < n - 1; i++) {
    const last = i === n - 2;
    path.quadraticCurveTo(
      x(i),
      y(i),
      last ? x(i + 1) : (x(i) + x(i + 1)) / 2,
      last ? y(i + 1) : (y(i) + y(i + 1)) / 2,
    );
  }
}

/** The corners of an uneven round, no wider than `rx` or taller than `ry` anywhere. */
export function round(x: number, y: number, rx: number, ry: number, roll: Roll, n = 8): Points {
  const points: Points = [];
  const turn = roll();
  for (let i = 0; i < n; i++) {
    const angle = ((i + turn) / n) * TAU;
    const out = 0.8 + 0.2 * roll();
    points.push(x + Math.cos(angle) * rx * out, y + Math.sin(angle) * ry * out);
  }
  return points;
}

/** A blot of wash. */
export function blot(path: Path2D, x: number, y: number, rx: number, ry: number, roll: Roll): void {
  bend(path, round(x, y, rx, ry, roll), true);
}

/** A small square of ink, `size` across. */
export function dab(path: Path2D, x: number, y: number, size: number): void {
  const h = size / 2;
  trace(path, [x - h, y - h, x + h, y - h, x + h, y + h, x - h, y + h], true);
}

/**
 * A conifer standing at (x, y), `tall` high: three skirts of boughs, hatched on the side away from the
 * light, on a short trunk.
 */
export function conifer(to: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const lean = (roll() - 0.5) * 0.14 * tall;
  const top = y - tall;
  const skirt = y - tall * 0.15;
  const crown = skirt - top;
  const half = tall * (0.23 + roll() * 0.07);
  const TIERS = 3;
  const left: Points = [];
  const right: Points = [];
  const hatch: Points[] = [];
  for (let k = 1; k <= TIERS; k++) {
    const share = k / TIERS;
    const down = top + crown * share;
    const out = half * (0.42 + 0.58 * share);
    const middle = x + lean * (1 - share);
    left.push(middle - out, down);
    right.unshift(middle + out, down);
    hatch.push([middle + out * 0.66, down - crown * 0.035, middle + out * 0.1, down - crown * 0.2]);
    if (k === TIERS) break;
    left.push(middle - out * 0.4, down - crown * 0.055);
    right.unshift(middle + out * 0.4, down - crown * 0.055);
  }
  const outline = shaky(roll, tall * DRAWING.wobble, [x + lean, top, ...left, ...right]);
  trace(to.ground, outline, true);
  trace(to.ink, outline, true);
  // The wash is put on first and loosely, so it never quite fits the lines.
  const off = tall * 0.035;
  trace(
    to.wash,
    shaky(roll, tall * 0.05, [
      x + lean - off,
      top + crown * 0.1,
      x - half * 1.05 - off,
      skirt + off,
      x + half * 0.9 - off,
      skirt + off,
    ]),
    true,
  );
  for (const stroke of hatch) trace(to.ink, shaky(roll, tall * 0.012, stroke));
  trace(to.ink, [x - tall * 0.02, skirt, x - tall * 0.02, y]);
  trace(to.ink, [x + tall * 0.025, skirt, x + tall * 0.025, y]);
  trace(to.ink, [x - tall * 0.05, y, x + tall * 0.24, y + tall * 0.015]);
}

/** A clump of reeds standing at (x, y), `tall` high, some of them in seed. */
export function reeds(to: Coat, x: number, y: number, tall: number, roll: Roll): void {
  const stalks = 5 + Math.floor(roll() * 3);
  blot(to.wash, x, y - tall * 0.45, tall * 0.4, tall * 0.42, roll);
  for (let i = 0; i < stalks; i++) {
    const side = i / (stalks - 1) - 0.5;
    const foot = x + side * tall * 0.42 + (roll() - 0.5) * tall * 0.06;
    const high = tall * (0.6 + roll() * 0.38);
    const tip = foot + side * tall * 0.5 + (roll() - 0.5) * tall * 0.16;
    to.ink.moveTo(foot, y);
    to.ink.quadraticCurveTo(foot, y - high * 0.65, tip, y - high);
    if (i % 2 === 1) continue;
    // A seed head: a dark lozenge a little short of the tip.
    const [dx, dy] = [tip - foot, -high * 0.35];
    const long = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / long) * tall * 0.035, (dx / long) * tall * 0.035];
    const [ax, ay] = [foot + dx * 0.42, y - high * 0.65 + dy * 0.42];
    const [bx, by] = [foot + dx * 0.9, y - high * 0.65 + dy * 0.9];
    trace(to.solid, [ax + nx, ay + ny, bx + nx, by + ny, bx - nx, by - ny, ax - nx, ay - ny], true);
  }
  for (const side of [-1, 1]) {
    to.ink.moveTo(x + side * tall * 0.05, y);
    to.ink.quadraticCurveTo(
      x + side * tall * 0.3,
      y - tall * 0.5,
      x + side * tall * 0.52,
      y - tall * 0.26,
    );
  }
  trace(to.ink, [x - tall * 0.42, y + tall * 0.03, x - tall * 0.1, y + tall * 0.03]);
  trace(to.ink, [x + tall * 0.08, y + tall * 0.07, x + tall * 0.44, y + tall * 0.07]);
}

/** A fish `long` from nose to tail, its middle at (x, y), swimming toward `heading`. */
export function fish(
  to: Coat,
  x: number,
  y: number,
  long: number,
  heading: number,
  roll: Roll,
): void {
  const [fx, fy] = [Math.cos(heading), Math.sin(heading)];
  const at = (along: number, across: number): [number, number] => [
    x + (fx * along - fy * across) * long,
    y + (fy * along + fx * across) * long,
  ];
  const fat = 0.34 + roll() * 0.08;
  const nose = at(0.5, 0);
  const root = at(-0.24, 0);
  for (const path of [to.wash, to.ink]) {
    path.moveTo(...nose);
    path.quadraticCurveTo(...at(0.12, fat), ...root);
    path.quadraticCurveTo(...at(0.12, -fat), ...nose);
    path.closePath();
  }
  const tail = [...root, ...at(-0.52, 0.22), ...at(-0.41, 0), ...at(-0.52, -0.22)];
  trace(to.wash, tail, true);
  trace(to.ink, tail, true);
  dab(to.solid, ...at(0.3, 0.04), long * 0.07);
  trace(to.ink, [...at(0.16, 0.1), ...at(0.13, -0.1)]);
}

/** Steady spots scattered over an island, each at least `margin` in from its coast, about its middle. */
export function spotsOn(
  island: Pick<Island, "id" | "coast">,
  count: number,
  salt: number,
  margin: number,
): Vec[] {
  const roll = rolls(island.id, salt);
  const spots: Vec[] = [];
  for (let i = 0; i < count; i++) {
    const angle = roll() * TAU;
    const out = Math.sqrt(roll()) * Math.max(0, coastRadius(island, angle) - margin);
    spots.push({ x: Math.cos(angle) * out, y: Math.sin(angle) * out });
  }
  return spots;
}

/** A scene about `a`, reaching no farther than `r` from it. */
type Scene = (a: Vec, r: number, roll: Roll, washes: Washes) => Picture;

/** Conifers, the ones behind drawn first. */
const stand: Scene = (a, r, roll, washes) => {
  const { trees, tall, apart } = SITE_ART.timber;
  const small = Math.sqrt(r / SITE_ART.spread.max);
  const placed: { x: number; y: number; tall: number }[] = [];
  for (let tries = 0; placed.length < trees && tries < trees * 8; tries++) {
    const high = between(roll, tall) * small;
    const angle = roll() * TAU;
    const out = Math.sqrt(roll()) * (r - high * 0.68);
    const [x, y] = [a.x + Math.cos(angle) * out, a.y + Math.sin(angle) * out + high / 2];
    if (placed.some((t) => Math.hypot(t.x - x, (t.y - y) * 1.6) < high * apart)) continue;
    placed.push({ x, y, tall: high });
  }
  placed.sort((p, q) => p.y - q.y);
  const ROWS = 3;
  const picture: Picture = [];
  for (let row = 0; row < ROWS; row++) {
    const coat = newCoat(washes.timber, washes.paper);
    const from = Math.floor((row * placed.length) / ROWS);
    const to = Math.floor(((row + 1) * placed.length) / ROWS);
    for (const tree of placed.slice(from, to)) conifer(coat, tree.x, tree.y, tree.tall, roll);
    picture.push(coat);
  }
  return picture;
};

/** Reeds in standing water. */
const reedBed: Scene = (a, r, roll, washes) => {
  const { clumps, tall, apart } = SITE_ART.fibre;
  const small = Math.sqrt(r / SITE_ART.spread.max);
  const pool = newCoat(washes.water, washes.paper);
  const edge = round(a.x, a.y + r * 0.1, r * 0.92, r * 0.5, roll, 10);
  bend(pool.ground, edge, true);
  bend(pool.wash, edge, true);
  for (let i = 0; i < 7; i++) {
    const x = a.x + (roll() - 0.5) * r * 1.1;
    const y = a.y + r * 0.1 + (roll() - 0.5) * r * 0.5;
    const wide = r * (0.1 + roll() * 0.1);
    bend(pool.ink, [
      x - wide,
      y,
      x - wide / 3,
      y - r * 0.02,
      x + wide / 3,
      y + r * 0.02,
      x + wide,
      y,
    ]);
  }
  const placed: { x: number; y: number; tall: number }[] = [];
  for (let tries = 0; placed.length < clumps && tries < clumps * 8; tries++) {
    const high = between(roll, tall) * small;
    const angle = roll() * TAU;
    const out = Math.sqrt(roll());
    const x = a.x + Math.cos(angle) * out * (r * 0.9 - high * 0.62);
    const y = a.y + r * 0.1 + Math.sin(angle) * out * r * 0.34;
    if (placed.some((c) => Math.hypot(c.x - x, (c.y - y) * 2) < high * apart)) continue;
    placed.push({ x, y, tall: high });
  }
  placed.sort((p, q) => p.y - q.y);
  const back = newCoat(washes.reed, null);
  const front = newCoat(washes.reed, null);
  placed.forEach((clump, i) => {
    reeds(i < placed.length / 2 ? back : front, clump.x, clump.y, clump.tall, roll);
  });
  return [pool, back, front];
};

/** A hill with its front cut away in steps, a way in at the bottom, and what fell out of it. */
const oreFace: Scene = (a, r, roll, washes) => {
  const wide = r * 1.25;
  const at = (points: Points): Points =>
    points.map((v, i) => (i % 2 ? a.y + (v + 0.28) * wide : a.x + v * wide));
  const rock = newCoat(washes.rock, washes.paper);
  const hill = shaky(
    roll,
    wide * 0.014,
    at([
      -0.6, 0, -0.5, -0.16, -0.38, -0.22, -0.3, -0.4, -0.16, -0.47, -0.06, -0.6, 0.08, -0.64, 0.2,
      -0.52, 0.33, -0.48, 0.42, -0.3, 0.52, -0.24, 0.6, -0.08, 0.64, 0,
    ]),
  );
  trace(rock.ground, hill, true);
  trace(rock.wash, shaky(roll, wide * 0.02, hill), true);
  trace(rock.ink, hill);
  // Cracks, and the side away from the light.
  trace(rock.ink, shaky(roll, wide * 0.01, at([-0.38, -0.22, -0.34, -0.1, -0.4, -0.02])));
  trace(rock.ink, shaky(roll, wide * 0.01, at([-0.3, -0.4, -0.27, -0.3, -0.31, -0.22])));
  trace(rock.ink, shaky(roll, wide * 0.01, at([-0.5, -0.1, -0.47, -0.02])));
  for (let i = 0; i < 6; i++) {
    const x = 0.3 + i * 0.05;
    const top = -0.44 + i * 0.075;
    trace(
      rock.ink,
      shaky(roll, wide * 0.008, at([x, top, x - 0.045, top + 0.09 + (i % 2) * 0.04])),
    );
  }

  // The cut: a bare face under a lip, stepping down to one side, with the seams showing in it.
  const cut = newCoat(washes.ore, washes.paper);
  const lip = [-0.24, -0.33, -0.13, -0.42, 0.02, -0.46, 0.14, -0.41, 0.22, -0.34];
  const steps = [0.24, -0.23, 0.32, -0.22, 0.34, -0.12, 0.42, -0.11, 0.44, -0.02, -0.27, -0.02];
  const face = shaky(roll, wide * 0.01, at([...lip, ...steps]));
  trace(cut.ground, face, true);
  trace(cut.wash, shaky(roll, wide * 0.015, face), true);
  trace(cut.ink, face, true);
  const lipAt = (x: number): number => {
    for (let i = 2; i < lip.length; i += 2) {
      const [x0, y0, x1, y1] = lip.slice(i - 2, i + 2) as [number, number, number, number];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return lip.at(-1) as number;
  };
  // Under the lip, the short strokes a chart gives any cliff.
  for (let i = 0; i < 9; i++) {
    const x = -0.2 + (i / 8) * 0.39 + (roll() - 0.5) * 0.02;
    const top = lipAt(x) + 0.012;
    trace(cut.ink, at([x, top, x + (roll() - 0.5) * 0.015, top + 0.03 + roll() * 0.06]));
  }
  // Seams, dipping the same way, and the dark of the ore in them.
  for (const [from, to, reach] of [
    [-0.26, -0.22, 0.25],
    [-0.265, -0.12, 0.35],
  ] as const) {
    const dip = 0.035;
    trace(cut.ink, shaky(roll, wide * 0.008, at([from, to, 0, to + dip / 2, reach, to + dip])));
    for (let i = 0; i < 4; i++) {
      const x = from + 0.06 + roll() * (reach - from - 0.12);
      const y = to + ((x - from) / (reach - from)) * dip + 0.012;
      const size = 0.018 + roll() * 0.02;
      trace(
        cut.solid,
        at([x - size, y, x, y - size * 0.4, x + size * 1.4, y + size * 0.3, x, y + size]),
        true,
      );
    }
  }

  // Scree: a heap to one side of the way in, and stones that rolled farther.
  const spill = newCoat(washes.rock, washes.paper);
  const heap = shaky(
    roll,
    wide * 0.012,
    at([0.06, 0.03, 0.14, -0.05, 0.28, -0.11, 0.4, -0.09, 0.52, -0.04, 0.62, 0.03]),
  );
  bend(spill.ground, heap, true);
  bend(spill.wash, heap, true);
  bend(spill.ink, heap);
  for (let i = 0; i < SITE_ART.ore.stones; i++) {
    const x = (i < 3 ? -0.4 : 0.1) + roll() * (i < 3 ? 0.25 : 0.52);
    const y = -0.03 + roll() * 0.09;
    const size = wide * (0.02 + roll() * 0.028);
    const [sx, sy] = at([x, y]) as [number, number];
    trace(
      i % 3 ? spill.ink : spill.solid,
      shaky(roll, size * 0.25, [sx - size, sy, sx - size * 0.2, sy - size, sx + size, sy]),
      true,
    );
  }
  return [rock, cut, spill];
};

/** Two plots, the rows of one running away and of the other across, a hedge behind and a fruit tree. */
const garden: Scene = (a, r, roll, washes) => {
  const w = r * 1.2;
  const at = (x: number, y: number): [number, number] => [
    a.x + (x - 0.02) * w,
    a.y + (y + 0.37) * w,
  ];
  const mix = (p: [number, number], q: [number, number], t: number): [number, number] => [
    p[0] + (q[0] - p[0]) * t,
    p[1] + (q[1] - p[1]) * t,
  ];
  const soil = newCoat(washes.soil, washes.paper);
  const green = newCoat(washes.crop, washes.paper);
  const rows = SITE_ART.garden.rows;
  const wobble = w * 0.008;

  const near = [at(-0.62, 0), at(-0.06, 0), at(0.06, -0.4), at(-0.5, -0.4)] as const;
  const far = [at(0.02, 0), at(0.6, 0), at(0.72, -0.4), at(0.14, -0.4)] as const;
  for (const plot of [near, far]) {
    const edge = shaky(roll, wobble, plot.flat());
    trace(soil.ground, edge, true);
    trace(soil.wash, edge, true);
    trace(soil.ink, edge, true);
  }
  // Rows running away from you, each a line of round heads.
  for (let i = 1; i < rows; i++) {
    const [from, to] = [mix(near[0], near[1], i / rows), mix(near[3], near[2], i / rows)];
    const strip = w * 0.022;
    trace(
      green.wash,
      [
        from[0] - strip,
        from[1],
        from[0] + strip,
        from[1],
        to[0] + strip,
        to[1],
        to[0] - strip,
        to[1],
      ],
      true,
    );
    for (let k = 0; k < 4; k++) {
      const [x, y] = mix(from, to, (k + 0.5) / 4);
      const head = w * 0.02;
      bend(
        green.ink,
        shaky(roll, wobble / 2, [x - head, y + head * 0.6, x, y - head, x + head, y + head * 0.6]),
      );
    }
  }
  // Rows across, staked.
  for (let j = 1; j < 4; j++) {
    const [from, to] = [mix(far[0], far[3], j / 4), mix(far[1], far[2], j / 4)];
    trace(soil.ink, shaky(roll, wobble, [...from, ...to]));
    const high = w * 0.05;
    trace(
      green.wash,
      [from[0], from[1], to[0], to[1], to[0], to[1] - high, from[0], from[1] - high],
      true,
    );
    for (let k = 0; k < 6; k++) {
      const [x, y] = mix(from, to, (k + 0.5) / 6);
      trace(green.ink, [x, y, x + (roll() - 0.5) * wobble, y - high]);
    }
  }
  // The hedge, clipped.
  for (let i = 0; i < 12; i++) {
    const [x, y] = at(-0.48 + i * 0.105, -0.445);
    const bush = round(x, y, w * 0.06, w * 0.045, roll, 6);
    bend(green.ground, bush, true);
    bend(green.wash, bush, true);
    bend(green.ink, bush, true);
  }
  const [tx, ty] = at(-0.59, -0.4);
  trace(green.ink, [tx - w * 0.012, ty, tx - w * 0.012, ty - w * 0.14]);
  trace(green.ink, [tx + w * 0.012, ty, tx + w * 0.012, ty - w * 0.14]);
  const top = round(tx, ty - w * 0.23, w * 0.11, w * 0.1, roll, 7);
  bend(green.ground, top, true);
  bend(green.wash, top, true);
  bend(green.ink, top, true);
  for (let i = 0; i < 4; i++)
    dab(
      green.solid,
      tx + (roll() - 0.5) * w * 0.12,
      ty - w * 0.23 + (roll() - 0.5) * w * 0.1,
      w * 0.02,
    );
  return [soil, green];
};

/** Fish going round and round the place. */
const shoal: Scene = (a, _r, roll, washes) => {
  const { count, long } = SITE_ART.fish;
  const coat = newCoat(washes.shoal, null);
  const start = roll() * TAU;
  const way = roll() < 0.5 ? 1 : -1;
  const inner = SITE_ART.clear + long[1] * 0.85;
  const ring = (angle: number, out: number): [number, number] => [
    a.x + Math.cos(angle) * out,
    a.y + Math.sin(angle) * out,
  ];
  for (let i = 0; i < count; i++) {
    const angle = start + (i / count) * TAU + (roll() - 0.5) * 0.24;
    const out = inner + (i % 2) * long[1] * 0.9 + roll() * 3;
    fish(coat, ...ring(angle, out), between(roll, long), angle + way * (Math.PI / 2 + 0.1), roll);
  }
  // The water they turn, going round with them.
  for (let i = 0; i < 4; i++) {
    const angle = start + ((i + 0.3) / 4) * TAU + (roll() - 0.5) * 0.3;
    const out = inner + long[1] * (i % 2 ? 0.45 : 1.75);
    const sweep = 0.22 + roll() * 0.12;
    bend(coat.ink, [
      ...ring(angle - sweep, out),
      ...ring(angle, out + 1.2),
      ...ring(angle + sweep, out - 0.6),
    ]);
  }
  return [coat];
};

/** The ribs of a hull on a bar of sand, with a mast that hasn't gone yet. */
const wreck: Scene = (a, r, roll, washes) => {
  const long = r * 1.22;
  const side = roll() < 0.5 ? 1 : -1;
  const bearing = (side > 0 ? 0 : Math.PI) + (roll() - 0.5) * 0.9;
  const away = SITE_ART.clear + r;
  const [ox, oy] = [a.x + Math.cos(bearing) * away, a.y + Math.sin(bearing) * away];
  const tilt = side * (0.16 + roll() * 0.14);
  const [c, s] = [Math.cos(tilt), Math.sin(tilt)];
  const at = (points: Points): Points => {
    const out: Points = [];
    for (let i = 0; i + 1 < points.length; i += 2) {
      const [x, y] = [(points[i] as number) * long, ((points[i + 1] as number) + 0.33) * long];
      out.push(ox + x * c - y * s, oy + x * s + y * c);
    }
    return out;
  };
  const wobble = long * 0.008;

  const bar = newCoat(washes.sand, null);
  const [bx, by] = at([0, 0.07]) as [number, number];
  blot(bar.wash, bx, by, long * 0.6, long * 0.12, roll);
  for (let i = 0; i < 5; i++) {
    const x = -0.52 + i * 0.25 + roll() * 0.08;
    const y = 0.07 + (i % 2) * 0.05;
    bend(bar.ink, at([x, y, x + 0.04, y - 0.012, x + 0.09, y + 0.012, x + 0.13, y]));
  }

  const hull = newCoat(washes.hulk, null);
  const keel = shaky(
    roll,
    wobble,
    at([-0.5, -0.04, -0.25, 0.04, 0.15, 0.05, 0.42, -0.03, 0.56, -0.2]),
  );
  bend(hull.ink, keel);
  trace(hull.ink, shaky(roll, wobble, at([-0.5, -0.04, -0.57, -0.3])));
  // What planking is left, at the stern.
  const planks = shaky(
    roll,
    wobble,
    at([-0.5, -0.04, -0.3, 0.03, -0.14, 0.045, -0.16, -0.1, -0.55, -0.2]),
  );
  trace(hull.wash, planks, true);
  trace(hull.ink, shaky(roll, wobble, at([-0.53, -0.12, -0.3, -0.05, -0.15, -0.03])));
  trace(hull.ink, shaky(roll, wobble, at([-0.55, -0.2, -0.3, -0.12, -0.16, -0.1])));
  bend(
    hull.wash,
    at([-0.3, 0.03, 0.15, 0.06, 0.45, -0.03, 0.5, -0.12, 0.15, -0.02, -0.3, -0.03]),
    true,
  );
  // Ribs, each with its fellow from the far side leaning in to meet it.
  const { ribs } = SITE_ART.wreck;
  const curve = (points: Points) => {
    const [x0, y0, x1, y1, x2, y2] = at(points) as [number, number, number, number, number, number];
    hull.ink.moveTo(x0, y0);
    hull.ink.quadraticCurveTo(x1, y1, x2, y2);
  };
  for (let i = 0; i < ribs; i++) {
    const x = -0.36 + (i / (ribs - 1)) * 0.74;
    const broken = i % 3 === 1;
    const high = (broken ? 0.16 : 0.4 - Math.abs(x) * 0.25) + roll() * 0.06;
    curve([x, 0.03, x - 0.08, -high * 0.5, x + 0.02, -high]);
    if (!broken) curve([x + 0.05, 0.01, x + 0.13, -high * 0.45, x + 0.045, -high * 0.92]);
  }
  // The stump of a mast, a yard hanging off it by one end, and what is left of the sail.
  const stump = shaky(
    roll,
    wobble,
    at([0.05, 0.04, 0.2, -0.58, 0.215, -0.52, 0.235, -0.6, 0.085, 0.04]),
  );
  trace(hull.ink, stump);
  trace(hull.ink, shaky(roll, wobble, at([0.02, -0.5, 0.36, -0.36])));
  const rag = shaky(
    roll,
    wobble,
    at([0.2, -0.42, 0.34, -0.36, 0.33, -0.24, 0.28, -0.29, 0.25, -0.18, 0.22, -0.27]),
  );
  trace(hull.wash, rag, true);
  trace(hull.ink, rag, true);
  bend(hull.ink, at([0.03, -0.5, -0.02, -0.34, 0.01, -0.2]));
  return [bar, hull];
};

/** Points round a true circle, for whatever was turned and not grown. `bend` joins them. */
const circle = ([x, y]: readonly [number, number], r: number): Points =>
  Array.from({ length: 16 }, (_, i) => {
    const turn = ((i >> 1) * TAU) / 8;
    return i % 2 ? y + Math.sin(turn) * r : x + Math.cos(turn) * r;
  });

/** A frame with a wheel over the way down, a black seam in the bank behind it, and a tub on rails. */
const pitHead: Scene = (a, r, roll, washes) => {
  const wide = r * 1.25;
  const at = (points: Points): Points =>
    points.map((v, i) => (i % 2 ? a.y + (v + 0.3) * wide : a.x + v * wide));
  const drawn = (points: Points, by = 0.008): Points => shaky(roll, wide * by, at(points));
  const lump = (to: Coat, x: number, y: number, size: number) =>
    trace(
      to.solid,
      drawn([x - size, y, x - size * 0.3, y - size, x + size * 0.8, y - size * 0.7, x + size, y]),
      true,
    );

  const bank = newCoat(washes.rock, washes.paper);
  const hill = drawn(
    [
      -0.64, -0.02, -0.58, -0.17, -0.45, -0.24, -0.33, -0.37, -0.17, -0.41, -0.02, -0.38, 0.1,
      -0.29, 0.26, -0.26, 0.38, -0.17, 0.52, -0.13, 0.62, -0.02,
    ],
    0.014,
  );
  trace(bank.ground, hill, true);
  trace(bank.wash, shaky(roll, wide * 0.02, hill), true);
  trace(bank.ink, hill);
  // The seam, thick, with a thin one over it, both dipping the same way.
  trace(
    bank.solid,
    drawn([
      -0.56, -0.15, -0.36, -0.2, -0.1, -0.19, 0.08, -0.14, 0.08, -0.08, -0.1, -0.12, -0.36, -0.13,
      -0.58, -0.09,
    ]),
    true,
  );
  trace(bank.ink, drawn([-0.44, -0.24, -0.26, -0.27, -0.06, -0.25, 0.08, -0.2]));
  for (let i = 0; i < 5; i++) {
    const x = -0.46 + i * 0.1 + roll() * 0.03;
    trace(bank.ink, drawn([x, -0.08, x - 0.02, -0.02 - roll() * 0.02]));
  }

  const frame = newCoat(washes.wood, washes.paper);
  // The way down, with a kerb round it.
  trace(frame.solid, drawn([0.07, 0.01, 0.12, -0.045, 0.27, -0.045, 0.31, 0.01]), true);
  // Two legs, a longer one to take the strain, and what holds them together.
  const [left, right, back] = [
    [0.03, 0.02, 0.17, -0.58],
    [0.35, 0.02, 0.22, -0.58],
    [0.6, 0.02, 0.24, -0.54],
  ] as const;
  for (const [x0, y0, x1, y1] of [left, right, back]) {
    const beam = drawn([x0 - 0.014, y0, x1 - 0.01, y1, x1 + 0.014, y1, x0 + 0.018, y0], 0.004);
    trace(frame.wash, beam, true);
    trace(frame.ink, beam, true);
  }
  trace(frame.ink, drawn([0.07, -0.16, 0.31, -0.16]));
  trace(frame.ink, drawn([0.11, -0.34, 0.27, -0.34]));
  trace(frame.ink, drawn([0.07, -0.16, 0.27, -0.34]));
  trace(frame.ink, drawn([0.31, -0.16, 0.11, -0.34]));
  trace(frame.ink, drawn([0.31, -0.16, 0.45, -0.2]));
  // The wheel, and the rope over it.
  const [hub, rim] = [[0.195, -0.62] as const, 0.095];
  bend(frame.ground, at(circle(hub, rim)), true);
  bend(frame.ink, at(circle(hub, rim)), true);
  bend(frame.ink, at(circle(hub, rim * 0.28)), true);
  for (let i = 0; i < 3; i++) {
    const [c, s] = [
      Math.cos((i * Math.PI) / 3 + 0.2) * rim,
      Math.sin((i * Math.PI) / 3 + 0.2) * rim,
    ];
    trace(frame.ink, at([hub[0] - c, hub[1] - s, hub[0] + c, hub[1] + s]));
  }
  trace(frame.ink, at([hub[0] - rim * 0.96, hub[1], 0.17, -0.03]));

  const front = newCoat(washes.hulk, washes.paper);
  // Rails and what lies across them, and a tub with more in it than it holds.
  trace(front.ink, drawn([-0.62, 0.075, 0.06, 0.055]));
  trace(front.ink, drawn([-0.6, 0.11, 0.06, 0.09]));
  for (let i = 0; i < 7; i++)
    trace(front.ink, drawn([-0.56 + i * 0.09, 0.06, -0.575 + i * 0.09, 0.125], 0.004));
  const tub = drawn([-0.42, -0.1, -0.12, -0.1, -0.17, 0.035, -0.37, 0.035]);
  trace(front.ground, tub, true);
  trace(front.wash, tub, true);
  trace(front.ink, tub, true);
  trace(front.ink, drawn([-0.41, -0.065, -0.13, -0.065], 0.004));
  for (const x of [-0.33, -0.21]) {
    bend(front.ground, at(circle([x, 0.055], 0.036)), true);
    bend(front.ink, at(circle([x, 0.055], 0.036)), true);
  }
  for (const [x, y, size] of [
    [-0.36, -0.1, 0.045],
    [-0.27, -0.105, 0.06],
    [-0.18, -0.1, 0.045],
  ] as const)
    lump(front, x, y, size);
  for (let i = 0; i < SITE_ART.coal.lumps; i++)
    lump(front, 0.3 + roll() * 0.28, 0.06 + roll() * 0.07, 0.016 + roll() * 0.024);
  return [bank, frame, front];
};

/** A derrick over a black pool, with a beam that dips a bucket in it, and barrels for what comes up. */
const oilSeep: Scene = (a, r, roll, washes) => {
  const wide = r * 1.25;
  const at = (points: Points): Points =>
    points.map((v, i) => (i % 2 ? a.y + (v + 0.3) * wide : a.x + v * wide));
  const drawn = (points: Points, by = 0.007): Points => shaky(roll, wide * by, at(points));

  // Fouled ground, and the pool in it.
  const ground = newCoat(washes.soil, washes.paper);
  const [sx, sy] = at([-0.05, 0.03]) as [number, number];
  const stain = round(sx, sy, wide * 0.6, wide * 0.14, roll, 11);
  bend(ground.ground, stain, true);
  bend(ground.wash, stain, true);
  const [px, py] = at([-0.26, 0.045]) as [number, number];
  bend(ground.solid, round(px, py, wide * 0.27, wide * 0.075, roll, 9), true);
  bend(
    ground.solid,
    round(px + wide * 0.36, py + wide * 0.05, wide * 0.09, wide * 0.025, roll, 7),
    true,
  );

  const tower = newCoat(washes.wood, washes.paper);
  // What light there is on it.
  for (const [x, y, long] of [
    [-0.38, 0.03, 0.11],
    [-0.27, 0.065, 0.14],
  ] as const)
    trace(
      tower.ground,
      at([x, y, x + long, y - 0.006, x + long * 0.9, y + 0.008, x, y + 0.01]),
      true,
    );
  const [foot, top] = [0.02, -0.66];
  const leg = (side: number, up: number): number => 0.22 + side * (0.2 - 0.155 * up);
  const high = (up: number): number => foot + (top - foot) * up;
  trace(tower.wash, at([leg(-1, 0), foot, leg(-1, 1), top, leg(1, 1), top, leg(1, 0), foot]), true);
  for (const side of [-1, 1])
    for (const off of [0, 0.022])
      trace(
        tower.ink,
        drawn([leg(side, 0) - side * off, foot, leg(side, 1) - side * off * 0.6, top], 0.003),
      );
  const LEVELS = [0, 0.27, 0.5, 0.69, 0.85, 1];
  LEVELS.forEach((up, i) => {
    trace(tower.ink, drawn([leg(-1, up), high(up), leg(1, up), high(up)], 0.004));
    const over = LEVELS[i + 1];
    if (over === undefined) return;
    trace(tower.ink, drawn([leg(-1, up), high(up), leg(1, over), high(over)], 0.004));
    trace(tower.ink, drawn([leg(1, up), high(up), leg(-1, over), high(over)], 0.004));
  });
  trace(tower.solid, at([0.15, top, 0.29, top, 0.27, top - 0.045, 0.17, top - 0.045]), true);

  const pump = newCoat(washes.hulk, washes.paper);
  // The beam on its post, a bucket at one end and somebody's idea of a weight at the other.
  const post = drawn([-0.1, 0.02, -0.045, -0.27, -0.015, -0.27, 0.03, 0.02], 0.004);
  trace(pump.ground, post, true);
  trace(pump.wash, post, true);
  trace(pump.ink, post, true);
  const beam = drawn([-0.33, -0.21, 0.14, -0.36, 0.15, -0.32, -0.32, -0.17], 0.004);
  trace(pump.ground, beam, true);
  trace(pump.wash, beam, true);
  trace(pump.ink, beam, true);
  trace(pump.solid, drawn([0.1, -0.33, 0.17, -0.35, 0.18, -0.26, 0.11, -0.24]), true);
  trace(pump.ink, at([-0.31, -0.18, -0.31, -0.08]));
  const bucket = drawn([-0.355, -0.08, -0.265, -0.08, -0.28, 0.005, -0.34, 0.005], 0.004);
  trace(pump.ground, bucket, true);
  trace(pump.wash, bucket, true);
  trace(pump.ink, bucket, true);
  // Barrels, standing where there is room.
  for (const [x, y] of [
    [0.5, -0.02],
    [0.6, 0.035],
    [0.45, 0.06],
  ] as const) {
    const [w, h] = [0.05, 0.13];
    const side = at([
      x - w,
      y - h,
      x - w * 1.25,
      y - h / 2,
      x - w,
      y,
      x + w,
      y,
      x + w * 1.25,
      y - h / 2,
      x + w,
      y - h,
    ]);
    trace(pump.ground, side, true);
    trace(pump.wash, side, true);
    trace(pump.ink, side, true);
    trace(pump.ink, at([x - w * 1.12, y - h * 0.72, x + w * 1.12, y - h * 0.72]));
    trace(pump.ink, at([x - w * 1.12, y - h * 0.28, x + w * 1.12, y - h * 0.28]));
  }
  return [ground, tower, pump];
};

const SCENES: Record<SiteKind, Scene | null> = {
  timber: stand,
  fibre: reedBed,
  ore: oreFace,
  garden,
  fish: shoal,
  wreck,
  // Lit water has its light already.
  glow: null,
  // Nobody has drawn these yet.
  coal: pitHead,
  bitumen: pitHead,
  oil: oilSeep,
};
const SALTS: Record<SiteKind, number> = {
  timber: 31,
  fibre: 32,
  ore: 33,
  garden: 34,
  fish: 35,
  wreck: 36,
  glow: 37,
  coal: 38,
  oil: 39,
  bitumen: 40,
};

/** How far a drawing on this island reaches from its own middle. */
function spreadOn(island: Pick<Island, "reach"> | null): number {
  if (!island) return SITE_ART.atSea;
  const { share, min, max } = SITE_ART.spread;
  return Math.min(max, Math.max(min, island.reach * share));
}

/** The middle of a site's drawing, from the site's own point, and how far it reaches from there. */
export function siteSpot(
  site: Vec,
  island: Pick<Island, "x" | "y" | "reach"> | null,
): Vec & { r: number } {
  const r = spreadOn(island);
  if (!island) return { x: 0, y: 0, r };
  const [dx, dy] = [island.x - site.x, island.y - site.y];
  const far = Math.hypot(dx, dy);
  const inland = SITE_ART.clear + r;
  if (far < 1) return { x: 0, y: inland, r };
  return { x: (dx / far) * inland, y: (dy / far) * inland, r };
}

/**
 * The drawing of a place to work, about the place's own point: just inland of it for one on a coast,
 * and round or beside it for one at sea. None for a kind that has no drawing.
 */
export function sitePicture(
  site: Pick<Site, "kind" | "x" | "y">,
  island: Pick<Island, "x" | "y" | "reach"> | null,
  washes: Washes = WASH,
): Picture | null {
  const scene = SCENES[site.kind];
  if (!scene) return null;
  // By where it is, which no save or new site can change.
  const seed = Math.imul(Math.round(site.x), 73856093) ^ Math.imul(Math.round(site.y), 19349663);
  const roll = rolls(seed, SALTS[site.kind]);
  const { r, ...a } = siteSpot(site, island);
  return scene(a, r, roll, washes);
}

/** How much of a drawing shows at this zoom: none far out, all of it close in. */
export function fadeAt(zoom: number): number {
  const { from, full } = DRAWING.zoom;
  return Math.min(1, Math.max(0, (zoom - from) / (full - from)));
}

/**
 * Paint a picture about the origin. `px` is one screen pixel in the units it is drawn in. A `slight`
 * one is wash and pen only, for when it is too small and faint for the rest to show.
 */
export function paintPicture(
  ctx: CanvasRenderingContext2D,
  picture: Picture,
  px: number,
  alpha = 1,
  slight = false,
): void {
  if (alpha <= 0) return;
  const { perZoom, min, max } = DRAWING.line;
  ctx.lineWidth = Math.min(max, Math.max(min, perZoom / px)) * px;
  // Square ends and corners: at a pixel wide nobody can tell, and round ones cost more than the lines.
  ctx.lineCap = "butt";
  ctx.lineJoin = "bevel";
  ctx.strokeStyle = INK;
  for (const coat of picture) {
    if (coat.paper && !slight) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = coat.paper;
      ctx.fill(coat.ground);
    }
    ctx.globalAlpha = alpha * DRAWING.wash;
    ctx.fillStyle = coat.tint;
    ctx.fill(coat.wash);
    ctx.globalAlpha = alpha * DRAWING.ink;
    ctx.stroke(coat.ink);
    if (slight) continue;
    ctx.fillStyle = INK;
    ctx.fill(coat.solid);
  }
  ctx.globalAlpha = 1;
}

/** Drawings made already, and what each was made from. */
const kept = new WeakMap<Site, { key: string; washes: Washes; picture: Picture | null }>();

function keptPicture(site: Site, island: Island | null, washes: Washes): Picture | null {
  const key = `${site.kind} ${site.x} ${site.y} ${island ? `${island.x} ${island.y} ${island.reach}` : ""}`;
  const have = kept.get(site);
  if (have && have.key === key && have.washes === washes) return have.picture;
  const picture = sitePicture(site, island, washes);
  kept.set(site, { key, washes, picture });
  return picture;
}

/**
 * The drawings of every place to work that is known, in view and near enough to make out. Drawn in
 * world units. `washesFor` lets a region's theme colour its own.
 */
export function drawSitePictures(
  ctx: CanvasRenderingContext2D,
  world: Pick<World, "sites" | "islands">,
  camera: Camera,
  px: number,
  washesFor: (site: Site) => Washes = () => WASH,
): void {
  const fade = fadeAt(camera.zoom);
  if (fade <= 0) return;
  for (const site of world.sites) {
    if (!site.known || !inView(camera, site, SITE_ART.margin)) continue;
    const island = site.island === null ? null : islandById(world, site.island);
    if (island && (!island.seen || (island.name === OLD_MAN && site.kind === "timber"))) continue;
    const picture = keptPicture(site, island, washesFor(site));
    if (!picture) continue;
    const spent = site.shutUntil !== null || site.stock < 1;
    ctx.translate(site.x, site.y);
    paintPicture(ctx, picture, px, fade * (spent ? SITE_ART.spent : 1), fade < 1);
    ctx.translate(-site.x, -site.y);
  }
}
