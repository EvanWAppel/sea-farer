import { SHEET, SINGE, STAINS } from "../content/paper";
import { scatter } from "./scatter";

/**
 * Old paper, as shapes: burnt edges, stains to lay on a sheet, and the unevenness all over it. It
 * comes out the same every time, and knows nothing of the page (see `src/ui/paper.ts`).
 */
export interface Shape {
  d: string;
  fill: string;
  /** From 0 to 1. */
  strong: number;
  /** Strong in the middle and nothing at the edge. */
  soft?: boolean;
}

export interface Picture {
  size: number;
  /** Nothing is drawn outside this, if it is there. */
  within?: string;
  shapes: Shape[];
}

type Point = readonly [number, number];

const ease = (t: number) => t * t * (3 - 2 * t);
/** From 0 at `from` to 1 at `to`, gently at both ends. */
const rise = (from: number, to: number, at: number) =>
  ease(Math.min(1, Math.max(0, (at - from) / (to - from))));
const mix = ([a, b]: readonly [number, number], t: number) => a + (b - a) * t;

/**
 * A wandering line from 0 to 1 that ends where it began after `cells` steps of the first size, with
 * steps half as long and half as high in it, `finer` times over.
 */
function wander(cells: number, finer: number, salt: number): (turn: number) => number {
  const whole = 2 - 0.5 ** finer;
  // Each has its first again at its end.
  const steps = Array.from({ length: finer + 1 }, (_, i) => {
    const n = cells * 2 ** i;
    const step = new Float64Array(n + 1);
    for (let k = 0; k <= n; k++) step[k] = (scatter(k % n, i, salt) * 0.5 ** i) / whole;
    return step;
  });
  return (turn) => {
    const share = turn - Math.floor(turn);
    let sum = 0;
    for (const step of steps) {
      const at = share * (step.length - 1);
      const k = Math.floor(at);
      const a = step[k] as number;
      sum += a + ((step[k + 1] as number) - a) * ease(at - k);
    }
    return sum;
  };
}

/**
 * Shapes are written in twentieths of the size a picture is given in, and in steps from each point to
 * the next: short whole numbers, which are a good deal quicker to write than fractions.
 */
export const FINE = 20;
const at = (n: number) => Math.round(n * FINE);
function outline(points: readonly Point[]): string {
  let text = "M";
  let [x, y] = [0, 0];
  for (let i = 0; i < points.length; i++) {
    const point = points[i] as Point;
    const nx = at(point[0]);
    const ny = at(point[1]);
    text += `${nx - x} ${ny - y}${i === 0 ? "l" : " "}`;
    x = nx;
    y = ny;
  }
  return `${text}z`;
}
const box = (from: number, to: number) =>
  `M${at(from)} ${at(from)}H${at(to)}V${at(to)}H${at(from)}z`;

const { side, band, dark, corner, step } = SINGE;
/** How far across an edge is, all of it, and in steps. */
export const ACROSS = side + 2 * band;
const STEPS = ACROSS / step;
const WORN = corner / step;

/** How far in from each side something is, at each step along it. The sides go round clockwise from the top. */
type Inward = readonly Float64Array[];
function along(inward: (side: number, k: number) => number): Inward {
  return [0, 1, 2, 3].map((n) => {
    const line = new Float64Array(STEPS + 1);
    for (let k = 0; k <= STEPS; k++) line[k] = inward(n, k);
    return line;
  });
}

/** All the way round a sheet, this far in. */
function round(inward: Inward): string {
  const points: Point[] = [];
  const at = (n: number, k: number) => (inward[n % 4] as Float64Array)[k] as number;
  for (let n = 0; n < 4; n++) {
    /** Along the top, turned to whichever side it is. */
    const put = (x: number, y: number) => {
      if (n === 0) points.push([x, y]);
      else if (n === 1) points.push([ACROSS - y, x]);
      else if (n === 2) points.push([ACROSS - x, ACROSS - y]);
      else points.push([y, ACROSS - x]);
    };
    // A corner takes the end of this side and of the one before it, and goes round between them.
    const left = at(n + 3, STEPS - WORN);
    const first = Math.ceil((left + corner) / step);
    const last = Math.floor((ACROSS - at(n + 1, WORN) - corner) / step);
    const top = at(n, first);
    for (const t of [0.3, 0.6]) {
      const back = (1 - t) ** 2;
      put(left * (1 - t * t) + first * step * t * t, top + corner * back);
    }
    for (let k = first; k <= last; k++) put(k * step, at(n, k));
  }
  return outline(points);
}

/**
 * The edge of a sheet, to be cut in nine: corners of `SINGE.band`, and sides that go on for as long
 * as it takes. Nothing in the middle. Further in than `SINGE.dark` it is only ever stained, since
 * there are words there. An `even` one is much the same all the way down its left and right, so that
 * they can be cut off anywhere without it showing, as they are on a low card.
 */
export function edge(kind: number, even: boolean): Picture {
  const { torn, burnt, layers, damp } = SINGE;
  /** From 0 to 1 along each side, and never far from the middle of that where it is to be even. */
  const lines = (cells: number, finer: number, salt: number, often: number): Inward => {
    const each = [0, 1, 2, 3].map((n) => wander(cells, finer, salt + n * 10 + kind * 100));
    return along((n, k) => {
      const here = (each[n] as (turn: number) => number)((k * step) / side);
      return even && n % 2 === 1 ? 0.5 + (here - 0.5) * often : here;
    });
  };
  const value = (line: Inward, n: number, k: number) => (line[n] as Float64Array)[k] as number;

  const ragged = lines(24, 3, 1, 0.8);
  const bitten = lines(9, 1, 2, 0);
  const luck = lines(7, 2, 3, 0.1);
  const wet = lines(5, 3, 4, 0.1);
  const lost = along(
    (n, k) =>
      torn.least +
      torn.ragged * value(ragged, n, k) +
      torn.bite * rise(0.6, 0.95, value(bitten, n, k)),
  );

  const all = box(0, ACROSS);
  const beside = all + box(dark + 0.5, ACROSS - dark - 0.5);
  // Under the edge there is no other paper, or it would show where a piece has gone.
  const shapes: Shape[] = [
    { d: beside, fill: SHEET.clean, strong: 1 },
    { d: beside, fill: SHEET.stain, strong: STAINS.mottle.strong / 2 },
  ];

  const line = along((n, k) => mix(damp.line, value(wet, n, k)));
  const dried = along((n, k) => value(line, n, k) - 0.6 - 2.4 * value(ragged, n, k));
  const reached = round(line);
  shapes.push(
    { d: all + reached, fill: SHEET.stain, strong: damp.before },
    { d: reached + round(dried), fill: SHEET.stain, strong: damp.at },
  );

  for (const [i, [colour, strong, share]] of layers.entries()) {
    const frayed = lines(48, 1, 5 + i, 0.8);
    const reach = along((n, k) => {
      const burn = mix(burnt, rise(0.3, 0.8, value(luck, n, k)));
      const inward = value(lost, n, k) + burn * share * (0.65 + 0.7 * value(frayed, n, k));
      return Math.min(dark - 0.2, inward);
    });
    shapes.push({ d: all + round(reach), fill: SHEET[colour], strong });
  }
  return { size: ACROSS, within: round(lost), shapes };
}

/** Closed, this far from the middle of a square of a hundred at each part of a turn. */
function loop(radius: (turn: number) => number, [cx, cy]: Point = [50, 50]): string {
  const points = Array.from({ length: 120 }, (_, i): Point => {
    const [r, a] = [radius(i / 120), (i / 60) * Math.PI];
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  return outline(points);
}

const stained = (d: string, strong: number): Shape => ({ d, fill: SHEET.stain, strong });

/** Where something wet stood, and part of where it was put down again. */
export function ring(): Picture {
  const once = (radius: number, wide: number, salt: number, middle: Point) => {
    const [wobble, wet] = [wander(5, 2, salt), wander(6, 3, salt + 1)];
    const r = (turn: number) => radius + 1.4 * wobble(turn);
    // Here and there it left nothing.
    const w = (turn: number) => wide * rise(0.3, 0.75, wet(turn));
    return loop((t) => r(t) + w(t) * 0.4, middle) + loop((t) => r(t) - w(t) * 0.6, middle);
  };
  return {
    size: 100,
    shapes: [
      stained(
        loop(() => 33),
        0.2,
      ),
      stained(once(33, 3.4, 201, [50, 50]), 0.9),
      stained(once(33, 2.2, 211, [54, 46.5]), 0.7),
    ],
  };
}

/** Where water got in and dried: strongest at the line it reached, and again at one it fell back to. */
export function tide(kind: number): Picture {
  const salt = 300 + kind * 10;
  const [shape, ragged] = [wander(5, 3, salt), wander(16, 2, salt + 1)];
  const reached = (share: number) => (turn: number) => share * (27 + 20 * shape(turn));
  const line = (share: number, wide: number, strong: number) => {
    const out = reached(share);
    const back = (turn: number) => out(turn) - 0.3 - wide * ragged(turn);
    return stained(loop(out) + loop(back), strong);
  };
  return {
    size: 100,
    shapes: [
      stained(loop(reached(1)), 0.3),
      line(1, 5, 0.4),
      line(1, 1.7, 0.9),
      line(0.66, 4, 0.3),
      line(0.62, 1.2, 0.6),
    ],
  };
}

const dot = (x: number, y: number, r: number) => {
  const [half, whole] = [at(r), 2 * at(r)];
  return `M${at(x) - half} ${at(y)}a${half} ${half} 0 1 0 ${whole} 0a${half} ${half} 0 1 0 ${-whole} 0z`;
};

/** Foxing: specks, thickest in the middle, each with a paler one round it. */
export function foxing(): Picture {
  const { specks, speck } = STAINS;
  const [heavy, pale]: string[][] = [[], []];
  for (let k = 0; k < specks; k++) {
    const [away, turn] = [scatter(k, 1, 71) ** 1.3 * 46, scatter(k, 2, 71) * 2 * Math.PI];
    const [x, y] = [50 + away * Math.cos(turn), 50 + away * Math.sin(turn)];
    const r = mix(speck, scatter(k, 3, 71) ** 3);
    heavy?.push(dot(x, y, r));
    pale?.push(dot(x, y, r * 1.9));
  }
  return {
    size: 100,
    shapes: [...(pale ?? []).map((d) => stained(d, 0.45)), stained((heavy ?? []).join(""), 1)],
  };
}

/** What clean paper looks like close to: uneven. It goes on past its edges on the other side. */
export function mottle(): Picture {
  const { across, patches, big, strong } = STAINS.mottle;
  const shapes: Shape[] = [];
  for (let k = 0; k < patches; k++) {
    const [x, y] = [scatter(k, 1, 83) * across, scatter(k, 2, 83) * across];
    const r = mix(big, scatter(k, 3, 83));
    const again = (n: number) =>
      [n - across, n, n + across].filter((c) => c > -r && c < across + r);
    for (const cx of again(x))
      for (const cy of again(y))
        shapes.push({
          ...stained(dot(cx, cy, r), strong * (0.5 + 0.5 * scatter(k, 4, 83))),
          soft: true,
        });
  }
  return { size: across, shapes };
}

/** A picture as the text of an SVG. */
export function svgOf({ size, within, shapes }: Picture): string {
  const soft = [...new Set(shapes.filter((s) => s.soft).map((s) => s.fill))];
  const fades = soft.map(
    (fill, i) =>
      `<radialGradient id="soft${i}"><stop stop-color="${fill}"/><stop offset="1" stop-color="${fill}" stop-opacity="0"/></radialGradient>`,
  );
  const paths = shapes.map(({ d, fill, strong, soft: isSoft }) => {
    const paint = isSoft ? `url(#soft${soft.indexOf(fill)})` : fill;
    return `<path fill-rule="evenodd" fill="${paint}" fill-opacity="${strong.toFixed(2)}" d="${d}"/>`;
  });
  const drawn = within
    ? `<clipPath id="within"><path d="${within}"/></clipPath><g clip-path="url(#within)">${paths.join("")}</g>`
    : paths.join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${at(size)} ${at(size)}">${fades.join("")}${drawn}</svg>`;
}
