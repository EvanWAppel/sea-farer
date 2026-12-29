import { SETTLEMENT, WASH, type Washes } from "../content/drawing";
import type { Game } from "../sim/game";
import { polar, TAU, type Vec, wrap } from "../sim/geometry";
import type { Site } from "../sim/sites";
import type { Holding } from "../sim/state";
import { coastRadius, type Island, islandById } from "../sim/world";
import { type Camera, inView } from "./camera";
import {
  bend,
  type Coat,
  dab,
  fadeAt,
  newCoat,
  type Picture,
  type Points,
  paintPicture,
  type Roll,
  rolls,
  shaky,
  trace,
} from "./illustrations";
import { scatter } from "./scatter";

/**
 * What stands on an island that is held (T-H13): each building its own small drawing, and its frame
 * and scaffolding while it is going up. They gather at one spot on the coast, each in a place of its
 * own, so that a new one moves none of the others.
 */

export type P = [number, number];

/** A coat, and how far down the paper the thing in it stands: what is lower is nearer, and drawn later. */
export interface Stood {
  coat: Coat;
  depth: number;
}

/** Lying flat, so under everything that stands. */
export const FLAT = Number.NEGATIVE_INFINITY;

/**
 * Draws one part standing at `at`, `s` wide or thereabouts. `out` points from there out to sea, and
 * `along` the way the shore runs. A part that isn't `done` is drawn half built.
 */
export type Build = (
  at: Vec,
  s: number,
  done: boolean,
  roll: Roll,
  out: Vec,
  washes: Washes,
  along: Vec,
) => Stood[];

/** Points on the ground about `at`: so far out to sea, and so far along the shore, in widths. */
export const lieOf =
  (at: Vec, s: number, out: Vec, along: Vec) =>
  (seaward: number, across: number): P => [
    at.x + (out.x * seaward + along.x * across) * s,
    at.y + (out.y * seaward + along.y * across) * s,
  ];

export const mix = (p: P, q: P, t: number): P => [
  p[0] + (q[0] - p[0]) * t,
  p[1] + (q[1] - p[1]) * t,
];

/** Poles, ledgers, a brace and a ladder round something `w` wide and `h` high standing at (x, y). */
export function scaffold(to: Coat, x: number, y: number, w: number, h: number, roll: Roll): void {
  const [left, right] = [x - w / 2 - h * 0.07, x + w / 2 + h * 0.07];
  const wobble = h * 0.012;
  for (const pole of [left, x - w * 0.08, right])
    trace(to.ink, shaky(roll, wobble, [pole, y, pole, y - h * 1.12]));
  for (const level of [0.46, 0.92])
    trace(
      to.ink,
      shaky(roll, wobble, [left - h * 0.05, y - h * level, right + h * 0.05, y - h * level]),
    );
  trace(to.ink, shaky(roll, wobble, [left, y - h * 0.46, x - w * 0.08, y - h * 0.92]));
  const foot = right + h * 0.16;
  const rails: [P, P] = [
    [foot, y],
    [foot + h * 0.08, y],
  ];
  const lean: P = [-h * 0.2, -h * 0.62];
  for (const [fx, fy] of rails) trace(to.ink, [fx, fy, fx + lean[0], fy + lean[1]]);
  for (const t of [0.2, 0.45, 0.7])
    trace(to.ink, [
      rails[0][0] + lean[0] * t,
      y + lean[1] * t,
      rails[1][0] + lean[0] * t,
      y + lean[1] * t,
    ]);
}

/** Planks or blocks stacked at (x, y), `w` long. */
export function pile(to: Coat, x: number, y: number, w: number, roll: Roll): void {
  const high = w * 0.13;
  for (let i = 0; i < 3; i++) {
    const [from, to_] = [x - w / 2 + i * w * 0.07 + roll() * w * 0.05, x + w / 2 - i * w * 0.1];
    const edge = [
      from,
      y - i * high,
      to_,
      y - i * high,
      to_,
      y - (i + 1) * high,
      from,
      y - (i + 1) * high,
    ];
    trace(to.ground, edge, true);
    trace(to.wash, edge, true);
    trace(to.ink, edge, true);
  }
}

/** A barrel standing at (x, y). */
export function barrel(to: Coat, x: number, y: number, size: number, roll: Roll): void {
  const [w, h] = [size * 0.5, size];
  const staves = shaky(roll, size * 0.03, [
    x - w * 0.8,
    y,
    x - w,
    y - h * 0.5,
    x - w * 0.8,
    y - h,
    x + w * 0.8,
    y - h,
    x + w,
    y - h * 0.5,
    x + w * 0.8,
    y,
  ]);
  trace(to.ground, staves, true);
  trace(to.wash, staves, true);
  trace(to.ink, staves, true);
  trace(to.ink, [x - w * 0.93, y - h * 0.3, x + w * 0.93, y - h * 0.3]);
  trace(to.ink, [x - w * 0.93, y - h * 0.7, x + w * 0.93, y - h * 0.7]);
}

/** A pennant on a pole, flown to the left as the player's is. */
export function pennant(to: Coat, x: number, y: number, size: number): void {
  trace(to.ink, [x, y, x, y - size]);
  const cloth = [
    x,
    y - size,
    x - size * 0.62,
    y - size,
    x - size * 0.45,
    y - size * 0.84,
    x - size * 0.62,
    y - size * 0.68,
    x,
    y - size * 0.68,
  ];
  trace(to.wash, cloth, true);
  trace(to.ink, cloth, true);
}

/** The corners of a house seen from a little to one side: its gable end, and the long side going back. */
export interface House {
  /** The gable end at ground level, left and right, and where its walls stop. */
  fl: P;
  fr: P;
  flt: P;
  frt: P;
  /** The point of the gable, and the far end of the ridge. */
  top: P;
  ridge: P;
  /** The far corner of the long side, at the ground and under the eaves. */
  br: P;
  brt: P;
}

interface Shape {
  /** How wide the gable end is, how high its walls and its point, and how far back the house goes. */
  front: number;
  wall: number;
  peak: number;
  deep: number;
}

/**
 * A house standing at (x, y): walls, and a roof with a wash on it. Half built, it is boarded half way
 * up and the rest is posts and rafters.
 */
export function house(
  to: Coat,
  x: number,
  y: number,
  { front, wall, peak, deep }: Shape,
  done: boolean,
  roll: Roll,
): House {
  const rise = deep * 0.26;
  const left = x - (front + deep) / 2;
  const wobble = front * 0.022;
  const corner = (px: number, py: number): P => [
    px + (roll() - 0.5) * wobble,
    py + (roll() - 0.5) * wobble,
  ];
  const h: House = {
    fl: corner(left, y),
    fr: corner(left + front, y),
    flt: corner(left, y - wall),
    frt: corner(left + front, y - wall),
    top: corner(left + front / 2, y - peak),
    ridge: corner(left + front / 2 + deep, y - peak - rise),
    br: corner(left + front + deep, y - rise),
    brt: corner(left + front + deep, y - wall - rise),
  };
  const gable = [...h.fl, ...h.flt, ...h.top, ...h.frt, ...h.fr];
  const side = [...h.fr, ...h.frt, ...h.brt, ...h.br];
  const roof = [...h.top, ...h.ridge, ...h.brt, ...h.frt];
  if (done) {
    for (const face of [gable, side, roof]) {
      trace(to.ground, face, true);
      trace(to.ink, face, true);
    }
    trace(to.wash, shaky(roll, front * 0.05, roof), true);
    const courses = Math.max(3, Math.round(deep / front / 0.25));
    for (let i = 1; i < courses; i++) {
      const from = mix(h.top, h.ridge, i / courses);
      trace(to.ink, [...from, ...mix(from, mix(h.frt, h.brt, i / courses), 0.35 + roll() * 0.5)]);
    }
    return h;
  }
  const boarded = 0.45;
  const low = [
    ...h.fl,
    ...mix(h.fl, h.flt, boarded),
    ...mix(h.fr, h.frt, boarded),
    ...mix(h.br, h.brt, boarded),
    ...h.br,
    ...h.fr,
  ];
  trace(to.ground, low, true);
  trace(to.ink, low, true);
  trace(to.ink, [...mix(h.fr, h.frt, boarded), ...h.fr]);
  for (const [foot, head] of [
    [h.fl, h.flt],
    [h.fr, h.frt],
    [h.br, h.brt],
    [mix(h.fl, h.fr, 0.5), mix(h.flt, h.frt, 0.5)],
    [mix(h.fr, h.br, 0.33), mix(h.frt, h.brt, 0.33)],
    [mix(h.fr, h.br, 0.66), mix(h.frt, h.brt, 0.66)],
  ] as [P, P][])
    trace(to.ink, [...mix(foot, head, boarded), ...head]);
  trace(to.ink, [...h.flt, ...h.frt, ...h.brt]);
  trace(to.ink, [...h.flt, ...h.top, ...h.frt]);
  trace(to.ink, [...h.top, ...h.ridge]);
  for (const t of [0.33, 0.66, 1])
    trace(to.ink, [...mix(h.top, h.ridge, t), ...mix(h.frt, h.brt, t)]);
  scaffold(to, x, y, front + deep, peak + rise * 0.5, roll);
  return h;
}

/** A dark opening in a wall that goes back from `foot` to `far`: so wide, so high, this far along. */
export function opening(
  to: Coat,
  foot: P,
  far: P,
  along: number,
  wide: number,
  high: number,
): void {
  const [a, b] = [mix(foot, far, along - wide / 2), mix(foot, far, along + wide / 2)];
  trace(to.solid, [...a, a[0], a[1] - high, b[0], b[1] - high, ...b], true);
}

const storehouse: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.thatch);
  const { x, y } = at;
  const shape = { front: s * 0.62, wall: s * 0.34, peak: s * 0.66, deep: s * 1.15 };
  const h = house(coat, x, y, shape, done, roll);
  if (!done) {
    pile(coat, h.fl[0] - s * 0.5, y + s * 0.05, s * 0.5, roll);
    return [{ coat, depth: y }];
  }
  // Wide doors in the long side, braced, and a beam over the gable to haul things up by.
  const [a, b] = [mix(h.fr, h.br, 0.3), mix(h.fr, h.br, 0.7)];
  const tall = shape.wall * 0.78;
  trace(coat.ink, [...a, a[0], a[1] - tall, b[0], b[1] - tall, ...b]);
  trace(coat.ink, [...a, b[0], b[1] - tall]);
  trace(coat.ink, [a[0], a[1] - tall, ...b]);
  trace(coat.ink, [...h.top, h.top[0] - s * 0.2, h.top[1] + s * 0.02]);
  trace(coat.ink, [
    h.top[0] - s * 0.17,
    h.top[1] + s * 0.02,
    h.top[0] - s * 0.17,
    h.top[1] + s * 0.2,
  ]);
  dab(coat.solid, h.top[0] - s * 0.17, h.top[1] + s * 0.23, s * 0.07);
  opening(coat, h.fl, h.fr, 0.5, 0.3, shape.wall * 0.5);
  const goods = newCoat(washes.wood);
  barrel(goods, h.fl[0] - s * 0.16, y + s * 0.04, s * 0.26, roll);
  barrel(goods, h.fl[0] - s * 0.42, y + s * 0.06, s * 0.26, roll);
  barrel(goods, h.fl[0] - s * 0.29, y + s * 0.13, s * 0.26, roll);
  return [
    { coat, depth: y },
    { coat: goods, depth: y + s * 0.01 },
  ];
};

const workshop: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.roof);
  const { x, y } = at;
  const shape = { front: s * 0.6, wall: s * 0.4, peak: s * 0.74, deep: s * 0.7 };
  const h = house(coat, x, y, shape, done, roll);
  if (!done) {
    pile(coat, h.fl[0] - s * 0.45, y + s * 0.05, s * 0.45, roll);
    return [{ coat, depth: y }];
  }
  opening(coat, h.fl, h.fr, 0.5, 0.36, shape.wall * 0.62);
  opening(
    coat,
    [h.fr[0], h.fr[1] - shape.wall * 0.4],
    [h.br[0], h.br[1] - shape.wall * 0.4],
    0.5,
    0.26,
    shape.wall * 0.3,
  );
  // A chimney, and what comes out of one all day.
  const [cx, cy] = mix(mix(h.top, h.ridge, 0.7), mix(h.frt, h.brt, 0.7), 0.3);
  const stack = [
    cx - s * 0.06,
    cy + s * 0.04,
    cx - s * 0.06,
    cy - s * 0.3,
    cx + s * 0.07,
    cy - s * 0.3,
    cx + s * 0.07,
    cy,
  ];
  trace(coat.ground, stack, true);
  trace(coat.ink, stack, true);
  bend(
    coat.ink,
    shaky(roll, s * 0.015, [
      cx,
      cy - s * 0.34,
      cx - s * 0.1,
      cy - s * 0.46,
      cx + s * 0.08,
      cy - s * 0.58,
      cx - s * 0.02,
      cy - s * 0.72,
      cx + s * 0.16,
      cy - s * 0.86,
    ]),
  );
  // A wheel against the wall, waiting for its tyre.
  const [wx, wy, wr] = [h.fl[0] - s * 0.2, y - s * 0.13, s * 0.14];
  const rim: Points = [];
  for (let i = 0; i < 8; i++)
    rim.push(wx + Math.cos((i / 8) * TAU) * wr, wy + Math.sin((i / 8) * TAU) * wr);
  bend(coat.ground, rim, true);
  bend(coat.ink, rim, true);
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = [
      Math.cos((i / 4) * Math.PI + 0.3) * wr * 0.85,
      Math.sin((i / 4) * Math.PI + 0.3) * wr * 0.85,
    ];
    trace(coat.ink, [wx - dx, wy - dy, wx + dx, wy + dy]);
  }
  return [{ coat, depth: y }];
};

const hall: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.roof);
  const { x, y } = at;
  const shape = { front: s * 0.84, wall: s * 0.56, peak: s * 1.06, deep: s * 1.2 };
  const h = house(coat, x, y, shape, done, roll);
  if (!done) {
    pile(coat, h.fl[0] - s * 0.5, y + s * 0.05, s * 0.5, roll);
    return [{ coat, depth: y }];
  }
  // A door with a round head and steps up to it, a round window over it, tall windows down the side.
  const [dl, dr] = [mix(h.fl, h.fr, 0.36), mix(h.fl, h.fr, 0.64)];
  const tall = shape.wall * 0.62;
  bend(
    coat.solid,
    [
      ...dl,
      dl[0],
      dl[1] - tall,
      (dl[0] + dr[0]) / 2,
      dl[1] - tall * 1.5,
      dr[0],
      dr[1] - tall,
      ...dr,
    ],
    false,
  );
  for (const step of [0.05, 0.1])
    trace(coat.ink, [dl[0] - s * step, y + s * step * 0.7, dr[0] + s * step, y + s * step * 0.7]);
  const [ex, ey] = [h.top[0], (h.top[1] + h.flt[1]) / 2 + s * 0.04];
  const eye: Points = [];
  for (let i = 0; i < 6; i++)
    eye.push(ex + Math.cos((i / 6) * TAU) * s * 0.07, ey + Math.sin((i / 6) * TAU) * s * 0.07);
  bend(coat.ink, eye, true);
  const sill = shape.wall * 0.25;
  for (const t of [0.2, 0.4, 0.6, 0.8])
    opening(coat, [h.fr[0], h.fr[1] - sill], [h.br[0], h.br[1] - sill], t, 0.08, shape.wall * 0.5);
  // A lantern on the ridge, and the flag.
  const [lx, ly] = mix(h.top, h.ridge, 0.5);
  const box = [
    lx - s * 0.09,
    ly + s * 0.02,
    lx - s * 0.09,
    ly - s * 0.16,
    lx + s * 0.09,
    ly - s * 0.16,
    lx + s * 0.09,
    ly + s * 0.02,
  ];
  trace(coat.ground, box, true);
  trace(coat.ink, box, true);
  const cap = [lx - s * 0.13, ly - s * 0.16, lx, ly - s * 0.32, lx + s * 0.13, ly - s * 0.16];
  trace(coat.ground, cap, true);
  trace(coat.wash, cap, true);
  trace(coat.ink, cap, true);
  dab(coat.solid, lx, ly - s * 0.07, s * 0.06);
  pennant(coat, lx, ly - s * 0.32, s * 0.4);
  return [{ coat, depth: y }];
};

const fort: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.stone);
  const x = at.x - s * 0.38;
  const { y } = at;
  const up = (points: Points): Points => points.map((v, i) => (i % 2 ? y - v * s : x + v * s));
  const wobble = s * 0.012;
  /** A wall's top from `from` to `to` at `high`, toothed. */
  const teeth = (from: number, to: number, high: number, count: number): Points => {
    const points: Points = [];
    const step = (to - from) / (count * 2 - 1);
    for (let i = 0; i < count * 2 - 1; i++) {
      const top = i % 2 ? high - 0.09 : high;
      points.push(from + i * step, top, from + (i + 1) * step, top);
    }
    return points;
  };
  /** Short strokes for the courses of stone. */
  const courses = (on: Coat, [left, right, low, high]: number[], count: number) => {
    for (let i = 0; i < count; i++) {
      const cx = (left ?? 0) + roll() * ((right ?? 0) - (left ?? 0) - 0.12);
      const cy = (low ?? 0) + roll() * ((high ?? 0) - (low ?? 0));
      trace(on.ink, up([cx, cy, cx + 0.07 + roll() * 0.05, cy]));
    }
  };
  if (!done) {
    const stump = shaky(
      roll,
      wobble,
      up([
        -0.36, 0, -0.33, 0.5, -0.15, 0.5, -0.15, 0.58, 0.05, 0.58, 0.05, 0.44, 0.2, 0.44, 0.2, 0.36,
        0.34, 0.36, 0.36, 0,
      ]),
    );
    trace(coat.ground, stump, true);
    trace(coat.wash, stump, true);
    trace(coat.ink, stump, true);
    courses(coat, [-0.3, 0.3, 0.06, 0.32], 5);
    const footing = shaky(roll, wobble, up([0.36, 0, 0.36, 0.1, 1.08, 0.1, 1.08, 0]));
    trace(coat.ground, footing, true);
    trace(coat.ink, footing, true);
    for (const joint of [0.54, 0.72, 0.9]) trace(coat.ink, up([joint, 0, joint, 0.1]));
    scaffold(coat, x, y, s * 0.72, s * 0.95, roll);
    pile(coat, x + s * 0.8, y - s * 0.12, s * 0.36, roll);
    return [{ coat, depth: y }];
  }
  // The wall first, so the tower's foot stands in front of it.
  const wall = shaky(roll, wobble, up([0.3, 0, 0.3, 0.44, ...teeth(0.3, 0.94, 0.44, 4), 0.94, 0]));
  trace(coat.ground, wall, true);
  trace(coat.wash, wall, true);
  trace(coat.ink, wall, true);
  const turret = shaky(
    roll,
    wobble,
    up([0.9, 0, 0.92, 0.6, ...teeth(0.9, 1.14, 0.6, 2), 1.12, 0.6, 1.14, 0]),
  );
  trace(coat.ground, turret, true);
  trace(coat.wash, turret, true);
  trace(coat.ink, turret, true);
  courses(coat, [0.36, 0.9, 0.06, 0.3], 4);
  const front = newCoat(washes.stone);
  const tower = shaky(
    roll,
    wobble,
    up([
      -0.36,
      0,
      -0.3,
      0.88,
      -0.34,
      0.9,
      -0.34,
      1.06,
      ...teeth(-0.34, 0.34, 1.06, 3),
      0.34,
      0.9,
      0.3,
      0.88,
      0.36,
      0,
    ]),
  );
  trace(front.ground, tower, true);
  trace(front.wash, tower, true);
  trace(front.ink, tower, true);
  trace(front.ink, up([-0.34, 0.9, 0.34, 0.9]));
  courses(front, [-0.28, 0.2, 0.3, 0.8], 6);
  // The side away from the light.
  for (const high of [0.2, 0.36, 0.52, 0.68])
    trace(front.ink, shaky(roll, wobble, up([0.31, high, 0.2, high + 0.1])));
  trace(front.solid, up([-0.02, 0.52, -0.02, 0.7, 0.02, 0.7, 0.02, 0.52]), true);
  bend(front.solid, up([-0.09, 0, -0.09, 0.2, 0, 0.3, 0.09, 0.2, 0.09, 0]));
  const flag = newCoat(washes.roof, null);
  pennant(flag, x, y - s * 1.06, s * 0.42);
  return [
    { coat, depth: y - s * 0.02 },
    { coat: front, depth: y - s * 0.01 },
    { coat: flag, depth: y },
  ];
};

const harbour: Build = (at, s, done, roll, out, washes, along) => {
  const coat = newCoat(washes.wood);
  const p = lieOf(at, s, out, along);
  const wobble = s * 0.012;
  const half = 0.17;
  const [root, end, head] = [-0.3, 2.3, 1.95];
  const laid = done ? end : 0.95;
  const deck = done
    ? [
        p(root, -half),
        p(head, -half),
        p(head, -0.45),
        p(end, -0.45),
        p(end, 0.45),
        p(head, 0.45),
        p(head, half),
        p(root, half),
      ]
    : [p(root, -half), p(laid, -half), p(laid, half), p(root, half)];
  const edge = shaky(roll, wobble, deck.flat());
  trace(coat.ground, edge, true);
  trace(coat.wash, edge, true);
  trace(coat.ink, edge, true);
  for (let t = root + 0.16; t < laid - 0.05; t += 0.16)
    trace(
      coat.ink,
      shaky(roll, wobble, [...p(t, t > head ? -0.45 : -half), ...p(t, t > head ? 0.45 : half)]),
    );
  // Piles: all of them driven before the last plank is down.
  for (let t = 0.25; t < end; t += 0.42)
    for (const side of [-1, 1]) dab(coat.solid, ...p(t, side * (half + 0.03)), s * 0.075);
  if (!done) {
    for (const side of [-1, 1])
      trace(coat.ink, shaky(roll, wobble, [...p(laid, side * half), ...p(1.7, side * half)]));
    const [px, py] = p(-0.6, -0.5);
    const stack = newCoat(washes.wood);
    pile(stack, px, py, s * 0.5, roll);
    return [
      { coat, depth: FLAT },
      { coat: stack, depth: py },
    ];
  }
  for (const side of [-1, 1]) dab(coat.solid, ...p(end, side * 0.45), s * 0.075);
  // A boat tied up alongside, seen from above like the jetty.
  const boat = [p(1.62, -0.42), p(1.2, -0.6), p(0.82, -0.42), p(1.2, -0.27)] as const;
  for (const path of [coat.ground, coat.wash, coat.ink]) {
    path.moveTo(...boat[0]);
    path.quadraticCurveTo(...boat[1], ...boat[2]);
    path.quadraticCurveTo(...boat[3], ...boat[0]);
    path.closePath();
  }
  trace(coat.ink, [...p(1.05, -0.5), ...p(1.05, -0.35)]);
  trace(coat.ink, [...p(1.32, -0.5), ...p(1.32, -0.35)]);
  trace(coat.ink, [...p(1.5, -0.4), ...p(1.51, -half)]);
  // A light at the head of it, standing up, and at the root what was landed last.
  const stood = newCoat(washes.wood);
  const [lx, ly] = p(2.12, 0.28);
  trace(stood.ink, [lx - s * 0.02, ly, lx - s * 0.02, ly - s * 0.62]);
  trace(stood.ink, [lx + s * 0.02, ly, lx + s * 0.02, ly - s * 0.62]);
  trace(stood.ink, [lx - s * 0.1, ly, lx + s * 0.1, ly]);
  const lamp = [
    lx - s * 0.09,
    ly - s * 0.62,
    lx - s * 0.07,
    ly - s * 0.8,
    lx + s * 0.07,
    ly - s * 0.8,
    lx + s * 0.09,
    ly - s * 0.62,
  ];
  trace(stood.ground, lamp, true);
  trace(stood.ink, lamp, true);
  trace(stood.ink, [lx - s * 0.11, ly - s * 0.8, lx, ly - s * 0.92, lx + s * 0.11, ly - s * 0.8]);
  dab(stood.solid, lx, ly - s * 0.71, s * 0.07);
  for (const side of [-1, 1])
    trace(stood.ink, [lx + side * s * 0.15, ly - s * 0.72, lx + side * s * 0.26, ly - s * 0.74]);
  const [cx, cy] = p(-0.55, -0.5);
  for (const [dx, size] of [
    [0, 0.22],
    [0.24, 0.17],
  ] as const) {
    const crate = shaky(roll, wobble, [
      cx + (dx - size / 2) * s,
      cy,
      cx + (dx - size / 2) * s,
      cy - size * s,
      cx + (dx + size / 2) * s,
      cy - size * s,
      cx + (dx + size / 2) * s,
      cy,
    ]);
    trace(stood.ground, crate, true);
    trace(stood.wash, crate, true);
    trace(stood.ink, crate, true);
    trace(stood.ink, [
      crate[0] as number,
      crate[1] as number,
      crate[4] as number,
      crate[5] as number,
    ]);
  }
  return [
    { coat, depth: FLAT },
    { coat: stood, depth: Math.max(ly, cy) },
  ];
};

const yard: Build = (at, s, done, roll, out, washes, along) => {
  const slip = newCoat(washes.wood);
  const p = lieOf(at, s, out, along);
  const wobble = s * 0.012;
  // Two rails down into the water on sleepers, and no deck.
  const [top, foot] = [-0.5, 1.15];
  const laid = done ? foot : 0.3;
  for (const side of [-1, 1])
    for (const rail of [0.2, 0.25])
      trace(slip.ink, shaky(roll, wobble, [...p(top, side * rail), ...p(laid, side * rail)]));
  for (let t = top + 0.12; t < laid; t += 0.3) {
    const sleeper = shaky(
      roll,
      wobble,
      [p(t, -0.36), p(t + 0.09, -0.36), p(t + 0.09, 0.36), p(t, 0.36)].flat(),
    );
    trace(slip.ground, sleeper, true);
    trace(slip.wash, sleeper, true);
    trace(slip.ink, sleeper, true);
  }
  if (!done)
    for (let t = laid + 0.2; t < foot; t += 0.3)
      for (const side of [-0.22, 0.22]) dab(slip.solid, ...p(t, side), s * 0.06);

  // A hull on the stocks at the head of it, seen from the side, under a pair of sheerlegs.
  const stocks = newCoat(washes.wood);
  const [hx, hy] = p(-1.1, 0);
  const up = (points: Points): Points => points.map((v, i) => (i % 2 ? hy - v * s : hx + v * s));
  const keel = [-0.72, 0.42, -0.56, 0.15, -0.25, 0.06, 0.25, 0.06, 0.56, 0.15, 0.76, 0.44];
  for (const block of [-0.36, 0, 0.36]) {
    const [bx, by] = up([block, 0]) as P;
    trace(
      stocks.ink,
      [
        bx - s * 0.06,
        by,
        bx - s * 0.06,
        by - s * 0.06,
        bx + s * 0.06,
        by - s * 0.06,
        bx + s * 0.06,
        by,
      ],
      true,
    );
  }
  if (done) {
    const hull = shaky(roll, wobble, up([...keel, 0.3, 0.3, -0.3, 0.3]));
    bend(stocks.ground, hull, true);
    bend(stocks.wash, hull, true);
    bend(stocks.ink, hull, true);
    bend(stocks.ink, shaky(roll, wobble, up([-0.6, 0.27, -0.25, 0.15, 0.25, 0.15, 0.62, 0.28])));
    bend(stocks.ink, shaky(roll, wobble, up([-0.64, 0.34, -0.25, 0.23, 0.25, 0.23, 0.67, 0.36])));
    // The top strakes aren't on yet.
    for (const rib of [0.05, 0.19, 0.33, 0.47, 0.6])
      trace(stocks.ink, up([rib, 0.3 + rib * 0.1, rib + 0.02, 0.47 + rib * 0.06]));
  } else {
    bend(stocks.ink, shaky(roll, wobble, up(keel)));
    bend(stocks.ink, shaky(roll, wobble, up(keel.map((v, i) => (i % 2 ? v + 0.035 : v)))));
    for (const rib of [-0.3, -0.1, 0.1, 0.3]) {
      const ends = up([rib, 0.08, rib - 0.04, 0.2, rib + 0.01, 0.36]);
      stocks.ink.moveTo(ends[0] as number, ends[1] as number);
      stocks.ink.quadraticCurveTo(
        ends[2] as number,
        ends[3] as number,
        ends[4] as number,
        ends[5] as number,
      );
    }
  }
  for (const [from, to] of [
    [-0.78, -0.6],
    [-0.44, -0.38],
    [0.44, 0.38],
    [0.8, 0.62],
  ] as const)
    trace(stocks.ink, shaky(roll, wobble, up([from, 0, to, Math.abs(to) > 0.5 ? 0.2 : 0.09])));
  const legs = newCoat(washes.wood, null);
  const peak = up([0.02, 1.02]) as P;
  trace(legs.ink, shaky(roll, wobble, [...(up([-0.5, -0.04]) as P), ...peak]));
  trace(legs.ink, shaky(roll, wobble, [...(up([0.56, -0.04]) as P), ...peak]));
  if (done) {
    trace(legs.ink, up([-0.2, 0.6, 0.25, 0.6]));
    trace(legs.ink, [...peak, ...(up([0.02, 0.56]) as P)]);
    dab(legs.solid, ...(up([0.02, 0.53]) as P), s * 0.06);
  } else {
    const [sx, sy] = up([0.95, -0.02]) as P;
    pile(legs, sx, sy, s * 0.45, roll);
  }
  return [
    { coat: slip, depth: FLAT },
    { coat: stocks, depth: hy },
    { coat: legs, depth: hy + s * 0.01 },
  ];
};

/** A region's office: a small square house kept tidier than anything near it, with its notices out front. */
const office: Build = (at, s, done, roll, _out, washes) => {
  const coat = newCoat(washes.roof);
  const { x, y } = at;
  const shape = { front: s * 0.58, wall: s * 0.44, peak: s * 0.74, deep: s * 0.7 };
  const h = house(coat, x, y, shape, done, roll);
  if (!done) {
    pile(coat, h.fl[0] - s * 0.5, y + s * 0.05, s * 0.5, roll);
    return [{ coat, depth: y }];
  }
  // A plain door with one step, a window each side of the corner, and the flag.
  const [dl, dr] = [mix(h.fl, h.fr, 0.34), mix(h.fl, h.fr, 0.66)];
  const tall = shape.wall * 0.7;
  trace(coat.solid, [...dl, dl[0], dl[1] - tall, dr[0], dr[1] - tall, ...dr], true);
  trace(coat.ink, [dl[0] - s * 0.05, y + s * 0.04, dr[0] + s * 0.05, y + s * 0.04]);
  const sill = shape.wall * 0.3;
  for (const t of [0.3, 0.7])
    opening(coat, [h.fr[0], h.fr[1] - sill], [h.br[0], h.br[1] - sill], t, 0.12, shape.wall * 0.4);
  pennant(coat, h.top[0], h.top[1], s * 0.36);
  // The board, on two posts, with what has been pinned to it.
  const board = newCoat(washes.wood);
  const [bx, by] = [h.fl[0] - s * 0.34, y + s * 0.08];
  for (const side of [-1, 1])
    trace(board.ink, [bx + side * s * 0.13, by, bx + side * s * 0.13, by - s * 0.34]);
  const face = shaky(roll, s * 0.012, [
    bx - s * 0.17,
    by - s * 0.16,
    bx - s * 0.17,
    by - s * 0.36,
    bx + s * 0.17,
    by - s * 0.36,
    bx + s * 0.17,
    by - s * 0.16,
  ]);
  trace(board.ground, face, true);
  trace(board.wash, face, true);
  trace(board.ink, face, true);
  for (const [dx, dy] of [
    [-0.08, -0.3],
    [0.05, -0.27],
    [-0.02, -0.21],
  ] as const)
    trace(board.ink, [bx + dx * s, by + dy * s, bx + (dx + 0.07) * s, by + dy * s]);
  return [
    { coat, depth: y },
    { coat: board, depth: by },
  ];
};

/**
 * Everything a settlement can have, and how each is drawn. A new kind of part needs a line here and a
 * place to stand in `SETTLEMENT.slots`.
 */
export const BUILDS = { storehouse, fort, workshop, harbour, yard, hall, office } satisfies Record<
  keyof typeof SETTLEMENT.slots,
  Build
>;
export type PartKind = keyof typeof BUILDS;
export const PART_KINDS = Object.keys(BUILDS) as PartKind[];

/** One thing standing in a settlement, finished or going up. */
export interface Part<Kind extends string = PartKind> {
  kind: Kind;
  done: boolean;
}

/**
 * A kind of settlement: how each of its parts is drawn, where each stands, and the numbers its hand
 * shakes by, so that two kinds on one island are not drawn alike.
 */
export interface Kit<Kind extends string> {
  builds: Readonly<Record<Kind, Build>>;
  slots: Readonly<Record<Kind, readonly [number, number]>>;
  salt: number;
}

/** What stands on an island that is held. */
export const BUILDINGS_KIT: Kit<PartKind> = { builds: BUILDS, slots: SETTLEMENT.slots, salt: 50 };

/**
 * The ground a settlement stands on: where a place so far along the shore and so far inland is, in
 * widths, which way the sea is from there, and which way the shore runs.
 */
export type Ground = (along: number, inland: number) => { at: Vec; out: Vec; along: Vec };

export type Land = Pick<Island, "id" | "coast" | "reach">;

/** One building's width on this island. */
export function sizeOn(island: Pick<Island, "reach">): number {
  const { share, min, max } = SETTLEMENT.size;
  return Math.min(max, Math.max(min, island.reach * share));
}

const SPOT_SALT = 41;

/**
 * Where on an island's coast its settlement stands, as an angle clockwise from east. The island's
 * number says where to look first. It moves on from there only to keep clear of the places to work,
 * known or not, and of the name written under the island, so it is the same every time.
 */
export function settlementSpot(
  island: Land & Vec,
  sites: readonly Pick<Site, "island" | "x" | "y">[] = [],
): number {
  const { tries, clear, name } = SETTLEMENT;
  const first = scatter(island.id, 0, SPOT_SALT) * TAU;
  const room = clear * sizeOn(island);
  const near = sites.filter((site) => site.island === island.id);
  let best = first;
  let most = -1;
  for (let i = 0; i < tries; i++) {
    const angle = (first + (i / tries) * TAU) % TAU;
    if (Math.abs(wrap(angle - Math.PI / 2)) < name * TAU) continue;
    const shore = polar(angle, coastRadius(island, angle));
    const free = Math.min(
      room,
      ...near.map((site) => Math.hypot(site.x - island.x - shore.x, site.y - island.y - shore.y)),
    );
    if (free <= most) continue;
    best = angle;
    most = free;
  }
  return best;
}

/**
 * An island's own ground about a spot on its coast, about the middle of the island. The sea is
 * straight out from the middle of the island, unless the ground is to be `square` to the shore:
 * then it is whichever way the shore faces just there, which is what something long that lies
 * along the shore has to go by.
 */
export function groundOn(island: Land, spot: number, square = false): Ground {
  const s = sizeOn(island);
  const shore = coastRadius(island, spot);
  const coast = (angle: number) => polar(angle, coastRadius(island, angle));
  const facing = (angle: number): Vec => {
    if (!square) return polar(angle, 1);
    const half = s / shore / 2;
    const [a, b] = [coast(angle - half), coast(angle + half)];
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    return { x: (b.y - a.y) / long, y: -(b.x - a.x) / long };
  };
  const back = facing(spot);
  return (along, inland) => {
    // Along the shore as it bends, not straight off into the sea.
    const angle = spot + (along * s) / shore;
    const out = facing(angle);
    // Inland the way the spot faces, so that the ones behind don't crowd together.
    const shoreAt = polar(angle, coastRadius(island, angle) - 0.12 * s);
    return {
      at: { x: shoreAt.x - back.x * inland * s, y: shoreAt.y - back.y * inland * s },
      out,
      along: { x: -out.y, y: out.x },
    };
  };
}

/**
 * The parts of a settlement on a piece of ground, each `s` wide. `seed` is the island's number, so
 * that the hand shakes the same way every time.
 */
export function pictureOf<Kind extends string>(
  kit: Kit<Kind>,
  parts: readonly Part<Kind>[],
  ground: Ground,
  s: number,
  seed: number,
  washes: Washes,
): Picture {
  const kinds = Object.keys(kit.builds) as Kind[];
  const stood: (Stood & { order: number })[] = [];
  const seen = new Set<Kind>();
  for (const { kind, done } of parts) {
    if (seen.has(kind)) continue;
    seen.add(kind);
    const [far, inland] = kit.slots[kind];
    const { at, out, along } = ground(far, inland);
    const order = kinds.indexOf(kind);
    const roll = rolls(seed, kit.salt + order * 2 + (done ? 0 : 1));
    for (const one of kit.builds[kind](at, s, done, roll, out, washes, along))
      stood.push({ ...one, order });
  }
  stood.sort((a, b) => a.depth - b.depth || a.order - b.order);
  return stood.map((one) => one.coat);
}

/** The parts of a settlement about the middle of their island, with the spot they gather at given. */
function pictureAt(island: Land, parts: readonly Part[], spot: number, washes: Washes): Picture {
  return pictureOf(BUILDINGS_KIT, parts, groundOn(island, spot), sizeOn(island), island.id, washes);
}

/** The drawing of a settlement, about the middle of its island. */
export function settlementPicture(
  island: Land & Vec,
  parts: readonly Part[],
  sites: readonly Pick<Site, "island" | "x" | "y">[] = [],
  washes: Washes = WASH,
): Picture {
  return pictureAt(island, parts, settlementSpot(island, sites), washes);
}

/** What stands on an island that is held: everything built, and whatever is going up. */
export function partsOf({ buildings, building }: Pick<Holding, "buildings" | "building">): Part[] {
  const parts: Part[] = buildings.map((kind) => ({ kind, done: true }));
  if (building) parts.push({ kind: building.id, done: false });
  return parts;
}

export interface SettlementLook {
  /** From 0 to 1. */
  alpha?: number;
  /** The places to work on the island, for it to keep clear of. */
  sites?: readonly Pick<Site, "island" | "x" | "y">[];
  washes?: Washes;
  /** Wash and pen only, for when it is too small and faint for the rest to show. */
  slight?: boolean;
}

/** Settlements drawn already, and what each was made from. */
const kept = new WeakMap<Land, { key: string; washes: Washes; picture: Picture }>();

/**
 * Draw a settlement on its island, in the island's own units: `px` is one screen pixel in them. The
 * shapes are made once and kept until the parts change.
 */
export function drawSettlement(
  ctx: CanvasRenderingContext2D,
  island: Land & Vec,
  parts: readonly Part[],
  px: number,
  { alpha = 1, sites = [], washes = WASH, slight = false }: SettlementLook = {},
): void {
  if (parts.length === 0 || alpha <= 0) return;
  const spot = settlementSpot(island, sites);
  const key = `${spot} ${parts.map((p) => `${p.kind}${p.done ? "" : "?"}`).join()}`;
  let have = kept.get(island);
  if (!have || have.key !== key || have.washes !== washes) {
    have = { key, washes, picture: pictureAt(island, parts, spot, washes) };
    kept.set(island, have);
  }
  ctx.translate(island.x, island.y);
  paintPicture(ctx, have.picture, px, alpha, slight);
  ctx.translate(-island.x, -island.y);
}

/** The buildings on every island of the player's that is in view and near enough to make out. */
export function drawSettlements(
  ctx: CanvasRenderingContext2D,
  game: Pick<Game, "holdings" | "world">,
  camera: Camera,
  px: number,
): void {
  const alpha = fadeAt(camera.zoom);
  if (alpha <= 0) return;
  for (const holding of game.holdings) {
    const parts = partsOf(holding);
    if (parts.length === 0) continue;
    const island = islandById(game.world, holding.island);
    if (!island.seen || !inView(camera, island, island.reach + SETTLEMENT.size.max * 3)) continue;
    drawSettlement(ctx, island, parts, px, { alpha, sites: game.world.sites, slight: alpha < 1 });
  }
}
