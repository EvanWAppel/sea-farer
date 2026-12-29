import type { HullId } from "../content/hulls";
import type { Vec } from "../sim/geometry";
import {
  blob,
  boards,
  both,
  box,
  disc,
  halfAt,
  hullPath,
  inside,
  line,
  type Mark,
  type Point,
  type Stations,
  shape,
  spot,
} from "./strokes";

/**
 * A mast and its sail, which is so much of a skiff's. A `boom` swings aft of the mast, a `yard` lies
 * across it, a `jib` flies from the bowsprit, and a `fin` has bones in it.
 */
export interface Mast extends Vec {
  sail: number;
  cut: "boom" | "yard" | "jib" | "fin";
}

/** A ship from above, bow to the right, in units about a skiff's length of 33. */
export interface HullArt {
  path: string;
  /** Half its width along its length, for whatever stands at the rail. */
  sides: Stations;
  /** What sticks out from under it: a bowsprit, a rudder, fins. */
  under: readonly Mark[];
  /** Its deck, and what is built on that, from the bottom up. */
  deck: readonly Mark[];
  masts: readonly Mast[];
  /** Where a flag flies from: the stern, clear of the sail. */
  staff: Vec;
  /** How big a gun, a crate or a hole is on it, next to one on a skiff. */
  small: number;
  /** The stretch of rail with guns along it. */
  guns: readonly [from: number, to: number];
  /** The muzzle of a gun that points ahead. */
  chaser: Point;
  /** Where cargo is stowed on deck, first to last. */
  cargo: readonly Point[];
  /** Where it is hurt, in order: how far along, and how far out, from -1 to 1. */
  wounds: readonly Point[];
  /** The middle of the engine, and how much room there is round it. */
  engine: Vec & { r: number };
  /** Panels, on deck and out over the water: a middle, a length and a width. */
  panels: readonly (readonly [x: number, y: number, w: number, h: number])[];
}

const INKED = { stroke: "ink", pen: 0.8 } as const;
const FINE = { stroke: "ink", pen: 0.5, alpha: 0.5, fine: true } as const;
const wood = (d: string): Mark => ({ d, fill: "wood", ...INKED });
const pale = (d: string): Mark => ({ d, fill: "pale", ...INKED });
/** A roof, painted like the hull. */
const roof = (d: string): Mark => ({ d, fill: "hull", ...INKED });
const dark = (d: string): Mark => ({ d, fill: "dark", ...INKED });
const lines = (d: string): Mark => ({ d, ...INKED });
const fine = (d: string): Mark => ({ d, ...FINE });

/** A deck inside its rail, with its boards, and a light line along the top of the rail. */
function decked(of: Stations, rail: number, planks: number, from: number, to?: number): Mark[] {
  const deck = inside(of, rail, from, to);
  const cap = inside(of, rail / 2, (of[0] as Point)[0] + rail / 2);
  return [
    { d: hullPath(deck), fill: "deck", stroke: "ink", pen: 0.7 },
    { d: hullPath(cap), stroke: "foam", pen: 0.5, alpha: 0.45, fine: true },
    fine(boards(deck, planks)),
  ];
}

/** A hatch with a grating over the dark. */
function hatch(x: number, y: number, w: number, h: number): Mark[] {
  const [long, wide] = [Math.round(w / 1.7), Math.round(h / 1.7)];
  const bars =
    Array.from({ length: long - 1 }, (_, i) => {
      const at = x - w / 2 + ((i + 1) * w) / long;
      return line([at, y - h / 2], [at, y + h / 2]);
    }).join("") +
    Array.from({ length: wide - 1 }, (_, i) => {
      const at = y - h / 2 + ((i + 1) * h) / wide;
      return line([x - w / 2, at], [x + w / 2, at]);
    }).join("");
  return [
    wood(box(x, y, w + 1.2, h + 1.2)),
    dark(box(x, y, w, h)),
    { d: bars, stroke: "deck", pen: 0.6, fine: true },
  ];
}

/** A wheel, seen on edge, and whoever is at it has a grating to stand on. */
const helm = (x: number, r: number): Mark[] => [
  lines(line([x, -r], [x, r])),
  fine(
    line([x - 0.7, -r * 0.6], [x + 0.7, -r * 0.6]) + line([x - 0.7, r * 0.6], [x + 0.7, r * 0.6]),
  ),
];

const SKIFF: Stations = [
  [-14, 5.6],
  [-9, 7.2],
  [-1, 8],
  [7, 6.7],
  [13.5, 3.9],
  [19, 0],
];
const CUTTER: Stations = [
  [-16, 5.2],
  [-14, 7.8],
  [-9, 9.7],
  [-1, 10.4],
  [6, 9.4],
  [11.5, 6.6],
  [14.8, 3.2],
  [16, 0],
];
const SLOOP: Stations = [
  [-17, 2],
  [-14, 3.5],
  [-7, 5],
  [1, 5.4],
  [9, 4.3],
  [16, 2.1],
  [22, 0],
];
const BRIG: Stations = [
  [-17, 7.8],
  [-14.5, 10],
  [-8, 10.9],
  [4, 10.9],
  [10.5, 10],
  [14.5, 7.4],
  [17, 3.6],
  [18, 0],
];
const FRIGATE: Stations = [
  [-19, 4.2],
  [-16, 5.7],
  [-9, 6.7],
  [3, 7],
  [11, 5.9],
  [17, 3.3],
  [22, 0],
];
const LEVIATHAN: Stations = [
  [-14, 2.2],
  [-9, 4.6],
  [-4, 6.8],
  [1, 8.3],
  [6, 9.8],
  [12, 9.2],
  [17, 6],
  [20, 0],
];

/** Boards nailed down on something's back, as far aft as whoever nailed them dared. */
const LAID: readonly Point[] = [
  [-1.4, 9.6],
  [-5.4, 12],
  [-4, 13.8],
  [-7.6, 14.6],
  [-6, 14.2],
  [-6.8, 13],
  [-3.4, 12.6],
  [-4.6, 9],
];

function laid(): Mark[] {
  const wide = 1.4;
  const top = (-LAID.length / 2) * wide;
  const edge = LAID.flatMap(([, to], i): Point[] => [
    [to, top + i * wide],
    [to, top + (i + 1) * wide],
  ]);
  const ragged = [...LAID.entries()].reverse().flatMap(([i, [from]]): Point[] => [
    [from, top + (i + 1) * wide],
    [from, top + i * wide],
  ]);
  const seams = LAID.slice(1).map(([from, to], i) => {
    const [a, b] = LAID[i] as Point;
    const y = top + (i + 1) * wide;
    return line([Math.max(from, a), y], [Math.min(to, b), y]);
  });
  return [
    { d: shape(...edge, ...ragged), fill: "deck", stroke: "ink", pen: 0.7 },
    fine(seams.join("")),
  ];
}

/** A rib that has come up through the side and taken hold of the deck. */
const rib = (x: number, side: number, reach: number): string => {
  const y = halfAt(LEVIATHAN, x);
  const at = (dx: number, dy: number) => spot([x + dx, side * (y + dy)]);
  return `M${at(1.3, 0.9)}Q${at(0.7, -reach * 0.5)} ${at(-1.7, -reach)}Q${at(-1.3, -reach * 0.4)} ${at(-1.1, 0.9)}Z`;
};

const mast = (x: number, y: number, sail: number, cut: Mast["cut"] = "boom"): Mast => ({
  x,
  y,
  sail,
  cut,
});

/**
 * The six hulls. Each is drawn as much bigger than a skiff as it is. Far out, what tells them apart is
 * length, beam and masts; closer in, whatever is on deck.
 */
export const HULL_ART: Record<HullId, HullArt> = {
  // Open from end to end: ribs, three benches, a tiller and a wet floor.
  skiff: {
    path: hullPath(SKIFF),
    sides: SKIFF,
    under: [wood(box(-15.4, 0, 3.4, 1.3))],
    deck: [
      { d: hullPath(inside(SKIFF, 2.6, -11.8)), fill: "wood", stroke: "ink", pen: 0.7 },
      { d: hullPath(inside(SKIFF, 4.3, -10.6, 12)), fill: "deck" },
      { ...fine(boards(inside(SKIFF, 4.3, -10.6, 12), 3)), alpha: 0.4 },
      {
        d: both((s) =>
          [-6.4, 1.4, 7.6]
            .map((x) => line([x, s * (halfAt(SKIFF, x) - 2.6)], [x, s * (halfAt(SKIFF, x) - 4.6)]))
            .join(""),
        ),
        ...FINE,
      },
      pale(
        [-9.6, -2.4, 9.8]
          .map((x) => box(x, 0, x < -9 ? 3.4 : 2.3, (halfAt(SKIFF, x) - 2.4) * 2))
          .join(""),
      ),
      { d: line([-14.6, 0], [-7.4, 1.2]), stroke: "ink", pen: 1.4 },
    ],
    masts: [mast(4, 0, 1)],
    staff: { x: -13, y: 0 },
    small: 1,
    guns: [-6, 6],
    chaser: [22, 0],
    cargo: [
      [-6, 2.4],
      [1, -2.8],
      [-6, -2.2],
      [1, 2.6],
      [6.8, -1.6],
      [6.8, 2],
    ],
    wounds: [
      [6, -0.72],
      [-6, 0.85],
      [-9, -0.7],
      [5, 0.8],
      [-2, -0.85],
    ],
    engine: { x: -3, y: 0, r: 4.2 },
    panels: [
      [-2.5, 0, 11, 8.6],
      [-2.5, -12, 11, 5.6],
      [-2.5, 12, 11, 5.6],
    ],
  },
  // Round at both ends, with a cabin: two rooms, and the door between them.
  cutter: {
    path: hullPath(CUTTER),
    sides: CUTTER,
    under: [wood(box(-17.2, 0, 3, 1.4)), { d: line([12, 0], [24.5, 0]), stroke: "ink", wide: 1.5 }],
    deck: [
      ...decked(CUTTER, 2.6, 6, -13.6),
      // Where the helm sits.
      { d: `M-13.2 -4Q-10.4 -4.8 -9.8 0Q-10.4 4.8 -13.2 4Z`, fill: "wood", ...INKED },
      { d: line([-15.4, 0], [-10.6, 1]), stroke: "ink", pen: 1.3 },
      roof("M-8.6 -5Q-3 -6 1.6 -4.6L1.6 4.6Q-3 6 -8.6 5Z"),
      { d: "M-3.2 -5.4L-3.2 5.4", stroke: "foam", pen: 0.7, alpha: 0.7 },
      wood(box(-3.2, 0, 1.2, 2.8)),
      pale(disc(-6, -2.9, 0.8) + disc(-6, 2.9, 0.8) + disc(-0.8, -2.6, 0.8) + disc(-0.8, 2.6, 0.8)),
      ...hatch(9, 0, 3.4, 3.4),
    ],
    masts: [mast(4.6, 0, 1.05), mast(23.5, 0, 0.72, "jib")],
    staff: { x: -15, y: 0 },
    small: 0.95,
    guns: [-9, 6.5],
    chaser: [20, 1.9],
    cargo: [
      [5.6, 5.2],
      [5.4, -5.4],
      [9, -4.4],
      [-11, 7],
      [9, 4.4],
      [-11, -7],
      [2, 7.2],
    ],
    wounds: [
      [8, -0.6],
      [-4, 0.86],
      [-9, -0.74],
      [6, 0.84],
      [1, -0.88],
    ],
    engine: { x: -1.5, y: 0, r: 5 },
    panels: [
      [-3.5, -3.1, 9.6, 5],
      [-3.5, 3.1, 9.6, 5],
      [-2, -15, 12, 6],
      [-2, 15, 12, 6],
    ],
  },
  // A blade: nothing on deck to trip over, a long bowsprit, a tall mast and a small one.
  sloop: {
    path: hullPath(SLOOP),
    sides: SLOOP,
    under: [
      { d: line([16, 0], [33, 0]), stroke: "ink", wide: 1.1 },
      fine(`M31.6 0L15 -2.4M31.6 0L15 2.4`),
    ],
    deck: [
      ...decked(SLOOP, 1.75, 4, -15.2),
      { d: "M-15 -1.6L-9.4 -2.5L-9.4 2.5L-15 1.6Z", fill: "wood", ...INKED },
      ...helm(-10.6, 1.7),
      roof("M-6.8 -1.9Q-2 -2.5 2.6 -1.7L2.6 1.7Q-2 2.5 -6.8 1.9Z"),
      dark(box(-4.6, 0, 1.9, 2.2)),
      { d: box(-0.6, 0, 3.4, 1.4), fill: "steam", ...INKED },
      fine(
        line([-1.8, -0.7], [-1.8, 0.7]) +
          line([-0.6, -0.7], [-0.6, 0.7]) +
          line([0.6, -0.7], [0.6, 0.7]),
      ),
      wood(disc(12.2, 0, 1)),
      lines("M15 -0.9L18.4 0L15 0.9"),
    ],
    masts: [mast(6.4, 0, 1.1), mast(-12.6, 0, 0.46), mast(32, 0, 0.82, "jib")],
    staff: { x: -16.4, y: 0 },
    small: 0.72,
    guns: [-7, 7],
    chaser: [21.5, 0.9],
    cargo: [
      [9.4, 0.9],
      [4, -2.6],
      [-8, 2.8],
      [9.2, -1.4],
      [-2.4, -3.1],
      [3.4, 2.8],
    ],
    wounds: [
      [9, -0.5],
      [-4, 0.82],
      [-8.6, -0.72],
      [5, 0.8],
      [1, -0.86],
    ],
    engine: { x: -2, y: 0, r: 3.3 },
    panels: [
      [-2, 0, 9.4, 4.6],
      [-6.4, -9.4, 7.4, 5],
      [2, -9.4, 7.4, 5],
      [-6.4, 9.4, 7.4, 5],
      [2, 9.4, 7.4, 5],
    ],
  },
  // A box with a bow on it, two great hatches, and somewhere at the back to live.
  brig: {
    path: hullPath(BRIG),
    sides: BRIG,
    under: [wood(box(-17.8, 0, 2.6, 1.2)), { d: line([14, 0], [25, 0]), stroke: "ink", wide: 1.3 }],
    deck: [
      ...decked(BRIG, 2.3, 10, -15),
      { d: line([-10.4, -9.2], [-10.4, 9.2]), stroke: "ink", pen: 1.1 },
      roof(box(-12.9, 0, 3.2, 10)),
      { d: line([-12.9, -4.4], [-12.9, 4.4]), stroke: "foam", pen: 0.7, alpha: 0.6 },
      pale(box(-12.9, -2.6, 1.5, 1.5) + box(-12.9, 2.6, 1.5, 1.5)),
      ...helm(-9, 1.7),
      ...hatch(0.5, 0, 9.4, 9.4),
      { d: line([-4.2, 0], [5.2, 0]), stroke: "wood", pen: 2 },
      ...hatch(11.6, 0, 3.6, 5.8),
      // The derrick, laid along the hatch it empties.
      { d: line([-6.6, -0.6], [4, -7.2]), stroke: "ink", pen: 1.2 },
      wood(disc(-7.6, 6.4, 1) + disc(-7.6, -6.4, 1)),
    ],
    masts: [mast(7.9, 0, 0.92, "yard"), mast(-6.4, 0, 0.88, "yard"), mast(24.4, 0, 0.62, "jib")],
    staff: { x: -16.4, y: 0 },
    small: 0.72,
    guns: [-9.5, 8.5],
    chaser: [21, 1.7],
    cargo: [
      [-1.8, 2.6],
      [2.6, -2.4],
      [2.4, 2.4],
      [-1.8, -2.2],
      [5.4, 7.2],
      [-4, 7.6],
      [-4, -7.6],
      [0.6, 7.7],
      [1, -7.6],
      [11.6, 0.6],
      [-10, 7.4],
    ],
    wounds: [
      [10.4, -0.56],
      [-5, 0.88],
      [-7.4, -0.74],
      [7, 0.86],
      [2, -0.9],
    ],
    engine: { x: 0.5, y: 0, r: 6 },
    panels: [
      [0.4, -4, 14, 6.4],
      [0.4, 4, 14, 6.4],
      [-4.4, -15, 9, 6],
      [5.4, -15, 9, 6],
      [-4.4, 15, 9, 6],
      [5.4, 15, 9, 6],
    ],
  },
  // Long and straight: a raised deck at each end, boats in the waist, and a port for every gun.
  frigate: {
    path: hullPath(FRIGATE),
    sides: FRIGATE,
    under: [
      { d: line([16, 0], [30.5, 0]), stroke: "ink", wide: 1 },
      fine("M29.4 0L16 -3.2M29.4 0L16 3.2M25 -1.1L25 1.1M22.6 -1.6L22.6 1.6"),
      // Somebody's private balcony.
      pale("M-19 -3.6L-20.6 -2.9L-20.6 2.9L-19 3.6Z"),
    ],
    deck: [
      ...decked(FRIGATE, 1.8, 7, -17.4),
      { d: hullPath(inside(FRIGATE, 1.8, -17.4, -10.6)), fill: "pale", ...INKED },
      { d: hullPath(inside(FRIGATE, 1.8, 13)), fill: "pale", ...INKED },
      fine(boards(inside(FRIGATE, 1.8, -17.4, -10.6), 5)),
      ...helm(-13, 1.4),
      roof(box(-15.9, 0, 1.9, 4.6)),
      pale(box(-15.9, 0, 0.8, 1.6)),
      {
        // The ports, shut or not.
        d: both((s) =>
          Array.from({ length: 8 }, (_, i) => -9 + i * 2.7)
            .map((x) => box(x, s * (halfAt(FRIGATE, x) - 0.9), 1, 1.3))
            .join(""),
        ),
        fill: "wood",
        stroke: "ink",
        pen: 0.4,
      },
      ...hatch(-5.4, 0, 3.4, 3.6),
      ...hatch(8.6, 0, 2.6, 3),
      // Two boats on the skids.
      {
        d: both((s) => blob([-1.6, s * 1.4], [1.6, s * 2.5], [5.2, s * 1.4], [1.6, s * 0.4])),
        fill: "steam",
        ...INKED,
      },
      fine(
        both((s) => line([0.6, s * 0.5], [0.6, s * 2.4]) + line([2.6, s * 0.5], [2.6, s * 2.4])),
      ),
    ],
    masts: [
      mast(11, 0, 0.76, "yard"),
      mast(-0.6, 0, 0.88, "yard"),
      mast(-11.6, 0, 0.7, "yard"),
      mast(29.6, 0, 0.6, "jib"),
    ],
    staff: { x: -19.4, y: 0 },
    small: 0.58,
    guns: [-9, 9.9],
    chaser: [23.6, 1.3],
    cargo: [
      [-5.4, 0.6],
      [6, 3.6],
      [-8, -3.6],
      [8.6, -0.4],
      [-8, 3.6],
      [6, -3.8],
      [-3.2, 4],
      [-3.2, -4],
    ],
    wounds: [
      [8.6, -0.5],
      [-4, 0.84],
      [-7, -0.68],
      [7, 0.82],
      [1.4, -0.88],
    ],
    engine: { x: -1, y: 0, r: 4.4 },
    panels: [
      [-5.6, 0, 7, 7.4],
      [3.4, 0, 7, 7.4],
      [-7.6, -11.6, 7, 5.4],
      [0.2, -11.6, 7, 5.4],
      [8, -11.6, 7, 5.4],
      [-7.6, 11.6, 7, 5.4],
      [0.2, 11.6, 7, 5.4],
      [8, 11.6, 7, 5.4],
    ],
  },
  // Grown: a shield with horns, ribs that hold the deck on, and a tail that nobody asked for.
  leviathan: {
    path: blob(
      [20, 0.3],
      [18.6, -4.4],
      [14, -8.4],
      [8, -10.3],
      [1.4, -13],
      [3.6, -8.8],
      [-1, -7.9],
      [-5.4, -9.7],
      [-3.8, -6.6],
      [-7.2, -5.7],
      [-11.2, -6.9],
      [-9.4, -4],
      [-13, -2.5],
      [-17, -2.1],
      [-20, -3.6],
      [-22.3, -7.6],
      [-21.2, -1.6],
      [-17, 0.8],
      [-12.8, 2.2],
      [-9, 4.2],
      [-10.6, 7.1],
      [-6.8, 5.9],
      [-3.6, 6.8],
      [-5, 9.9],
      [-0.8, 8.1],
      [3.8, 8.9],
      [1.8, 13.2],
      [8.4, 10.2],
      [14.2, 8.2],
      [18.6, 4.2],
    ),
    sides: LEVIATHAN,
    under: [],
    deck: [
      // Plates, each over the one behind it, all the way down the tail.
      {
        d:
          "M15.2 -7.2Q18.6 0 15.2 7.2M17.4 -5Q19.4 0 17.4 4.8M7 -9.4Q4.4 -10.6 2.8 -12M7.2 9.4Q4.8 10.8 3.2 12.2" +
          "M-7.2 -5.2Q-9.4 0 -7.2 5.4M-9.2 -3.9Q-11.2 0 -9.2 4M-11.4 -3Q-13 0 -11.4 2.6M-13.4 -2.3Q-14.8 -0.2 -13.4 1.9" +
          "M-15.4 -2Q-16.6 -0.4 -15.4 1.2M-17.4 -2Q-18.8 -1 -17.6 0.4M-19 -2.7Q-20.2 -2 -19.4 -0.6",
        stroke: "foam",
        pen: 0.8,
        alpha: 0.6,
      },
      ...laid(),
      ...hatch(9.6, 0.4, 2.8, 3.4),
      ...hatch(0.8, -0.2, 3.2, 4),
      // The wheel house is a shell, and the one before last to live in it isn't back yet.
      roof(blob([-4.4, 0.6], [-3, 2.6], [-1.6, 2.2], [-1.2, 0], [-1.8, -2.2], [-3.2, -2.2])),
      fine("M-4.2 0.5Q-2.6 0.6 -1.3 0M-3.9 1.4Q-2.6 1.4 -1.4 1M-3.9 -0.8Q-2.6 -0.6 -1.4 -1"),
      {
        d: both((s) =>
          [12.6, 9.4, 6.2, 2.6, -0.8, -4].map((x) => rib(x, s, x < 0 ? 2 : 3.6)).join(""),
        ),
        fill: "bone",
        stroke: "ink",
        pen: 0.7,
      },
      // More eyes than there is any need for.
      {
        d:
          disc(16.4, -5.6, 0.6) +
          disc(17.7, -4.2, 0.42) +
          disc(15, -6.6, 0.38) +
          disc(16.5, 5.4, 0.6) +
          disc(17.7, 4, 0.4) +
          disc(15.2, 6.5, 0.42),
        fill: "bone",
        stroke: "ink",
        pen: 0.6,
      },
      // What has settled on it.
      {
        d:
          disc(-8.4, -3.4, 0.6) +
          disc(-7.4, 3.6, 0.5) +
          disc(10.4, -8.7, 0.6) +
          disc(11.4, -8.4, 0.4) +
          disc(9, 9, 0.5),
        fill: "sack",
        stroke: "ink",
        pen: 0.6,
        fine: true,
      },
    ],
    masts: [
      mast(12, 0.7, 0.6, "fin"),
      mast(5.2, -0.6, 0.8, "fin"),
      mast(-2, 0.6, 0.7, "fin"),
      mast(-9.4, -0.2, 0.46, "fin"),
    ],
    staff: { x: -15, y: -0.4 },
    small: 0.45,
    guns: [-3, 12],
    chaser: [22.6, 1],
    cargo: [
      [3.6, 1.6],
      [6.8, 2.8],
      [3.4, -2.8],
      [7.2, -2.8],
      [-3.6, -3.4],
      [11.8, -2.2],
      [5, 4.2],
      [11.4, 3],
      [0.4, 3.8],
      [0, -4],
      [9.6, 0.4],
      [0.8, -0.2],
    ],
    wounds: [
      [10.6, -0.42],
      [6, 0.86],
      [2.6, -0.5],
      [-8.6, -0.5],
      [0.6, 0.88],
    ],
    engine: { x: 4.6, y: 0, r: 4.8 },
    panels: [
      [1.2, -2.6, 6.6, 4.6],
      [8.4, -2.6, 6.6, 4.6],
      [1.2, 2.6, 6.6, 4.6],
      [8.4, 2.6, 6.6, 4.6],
      [-4.6, -14.6, 6.6, 5],
      [2.8, -14.6, 6.6, 5],
      [10.2, -14.6, 6.6, 5],
      [-4.6, 14.6, 6.6, 5],
      [2.8, 14.6, 6.6, 5],
      [10.2, 14.6, 6.6, 5],
    ],
  },
};
