import { GUNS } from "../content/battle";
import { BOAT_ART, BOAT_WASH } from "../content/boat-art";
import type { DriveId } from "../content/drives";
import type { Gear } from "../content/goods";
import type { HullId } from "../content/hulls";
import { RIG } from "../content/tuning";
import { TAU } from "../sim/geometry";
import type { Sail, Ship } from "../sim/sailing";
import { engineMarks, smokeMarks } from "./engines";
import { HULL_ART, type HullArt } from "./hulls";
import { CLOTH, DECK, FOAM, GLOW, INK, RED, RED_CLOTH } from "./ink";
import { sailMarks, type Trim } from "./rigging";
import { scatter } from "./scatter";
import {
  both,
  box,
  disc,
  halfAt,
  line,
  type Mark,
  type Point,
  shape,
  spot,
  type Tone,
} from "./strokes";

/**
 * Boats from above, with whatever has happened to them (T-L02). A boat is a list of marks, which the
 * chart draws on its canvas and the battle map as SVG, so that there is one drawing of each.
 */

/** Whose it is. Red is the player's, and a pirate's under red cloth and a long black flag. */
export type Livery = "player" | "honest" | "pirate";

/** Everything about a boat that shows. */
export interface Vessel {
  kind: HullId;
  livery: Livery;
  hull: number;
  rig: number;
  sail: Sail;
  gear: readonly Gear[];
  /** How full the hold is, from 0 to 1. */
  laden: number;
  /** Whether it has given up, and has no flag to fly. */
  struck?: boolean;
  drive?: DriveId;
  /** Whether it has nothing to go on, and so no smoke. */
  spent?: boolean;
}

/** Asked for each time, as the colours can change. */
export function toneOf(tone: Tone, livery: Livery): string {
  switch (tone) {
    case "hull":
      return livery === "honest" ? INK : RED;
    case "cloth":
      return livery === "pirate" ? RED_CLOTH : CLOTH;
    case "deck":
      return DECK;
    case "ink":
      return INK;
    case "glow":
      return GLOW;
    case "foam":
      return FOAM;
    default:
      return BOAT_WASH[tone];
  }
}

/** How thick the pen is, in units, where a unit is so many pixels. */
export const penAt = (perUnit: number): number => {
  const { least, perUnit: more, most } = BOAT_ART.pen;
  return Math.min(most, least + more * perUnit) / perUnit;
};

/** A hole, as ragged as whatever made it. */
const hole = ([x, y]: Point, r: number, salt: number): string =>
  shape(
    ...Array.from({ length: 11 }, (_, i): Point => {
      const angle = ((i + scatter(i, salt, 3) * 0.8) / 11) * TAU;
      const far = r * (0.55 + scatter(i, salt, 5) * 0.6);
      return [x + Math.cos(angle) * far * 1.35, y + Math.sin(angle) * far];
    }),
  );

/** How many things are wrong with a hull. */
export const hurtOf = (hull: number): number =>
  BOAT_ART.hurt.filter((below) => hull < below).length;

/** What is wrong with it: new boards over some of the holes, and nothing over the rest. */
function damage({ wounds, sides, small }: HullArt, hurt: number): Mark[] {
  const size = 0.9 + small * 1.5;
  return wounds.slice(0, hurt).flatMap(([x, out], i): Mark[] => {
    const at: Point = [x, out * 0.9 * halfAt(sides, x)];
    if (i % 2 === 0 && i < 4) {
      const [w, h] = [size * 2, size * 0.5];
      const rows = [-1, 0, 1]
        .map((n) => box(at[0] + (n === 0 ? 0.35 : -0.1) * size, at[1] + n * h, w, h))
        .join("");
      return [{ d: rows, fill: "patch", stroke: "ink", pen: 0.7 }];
    }
    const cracks = [-1, 1]
      .map((n) => line([x + n * size, at[1]], [x + n * size * 1.9, at[1] + n * 0.4 * size]))
      .join("");
    return [
      { d: hole(at, size * 1.3, i), fill: "patch", stroke: "ink", pen: 0.6 },
      { d: hole(at, size * 0.95, i), fill: "ink" },
      { d: cracks, stroke: "ink", pen: 0.8 },
    ];
  });
}

/** Which size of pile is on deck. */
export const loadOf = (laden: number): number =>
  Math.min(BOAT_ART.loads, Math.ceil(laden * BOAT_ART.loads));

/** Crates, barrels and sacks, wherever there is room for them. */
function stowed({ cargo, small, engine, masts }: HullArt, load: number, drive: DriveId): Mark[] {
  const r = 1.05 + small * 0.85;
  const free = cargo.filter(([x, y]) =>
    drive === "sail"
      ? masts.every((m) => Math.hypot(m.x - x, m.y - y) > r)
      : Math.hypot(engine.x - x, engine.y - y) > engine.r + r * 0.6,
  );
  const piled = free.slice(0, Math.ceil((free.length * load) / BOAT_ART.loads));
  return piled.flatMap(([x, y], i): Mark[] => {
    if (i % 3 === 1)
      return [
        { d: disc(x, y, r * 0.95), fill: "wood", stroke: "ink", pen: 0.8 },
        { d: disc(x, y, r * 0.5), stroke: "ink", pen: 0.6, fine: true },
      ];
    if (i % 3 === 2)
      return [
        {
          d:
            disc(x - r * 0.55, y, r * 0.8, r * 0.6) +
            disc(x + r * 0.6, y + r * 0.2, r * 0.75, r * 0.6),
          fill: "sack",
          stroke: "ink",
          pen: 0.8,
        },
      ];
    const [w, h] = [r * 2, r * 1.75];
    return [
      { d: box(x, y, w, h), fill: "pale", stroke: "ink", pen: 0.8 },
      {
        d:
          line([x - w / 2, y - h / 2], [x + w / 2, y + h / 2]) +
          line([x - w / 2, y], [x + w / 2, y]),
        stroke: "ink",
        pen: 0.5,
        fine: true,
      },
    ];
  });
}

const countOf = (gear: readonly Gear[], id: Gear) => gear.filter((g) => g === id).length;

/** Whatever it could hurt somebody with, at the rail. */
function arms({ sides, guns: [from, to], small, chaser }: HullArt, gear: readonly Gear[]): Mark[] {
  const marks: Mark[] = [];
  const each = countOf(gear, "guns") * GUNS.side;
  const [long, bore] = [2.1 + small * 2.6, 0.5 + small * 0.6];
  const places = Array.from({ length: each }, (_, i) => from + ((i + 0.5) * (to - from)) / each);
  const rail = (x: number, side: number, out: number): Point => [
    x,
    side * (halfAt(sides, x) + out),
  ];
  if (each > 0) {
    const inboard = -long * 0.62;
    marks.push(
      {
        d: both((s) =>
          places.map((x) => box(...rail(x, s, inboard), bore * 1.7, bore * 1.7)).join(""),
        ),
        fill: "wood",
        stroke: "ink",
        pen: 0.6,
      },
      {
        d: both((s) =>
          places.map((x) => line(rail(x, s, inboard), rail(x, s, long * 0.42))).join(""),
        ),
        stroke: "ink",
        wide: bore,
      },
    );
  }
  if (gear.includes("muskets")) {
    const between = Array.from({ length: 5 }, (_, i) => from + ((i + 0.25) * (to - from)) / 5);
    marks.push({
      d: both((s) =>
        between
          .map((x) => line(rail(x, s, -1.6 * small), rail(x + 0.5 * small, s, 1.9 * small)))
          .join(""),
      ),
      stroke: "ink",
      pen: 0.8,
    });
  }
  if (gear.includes("grapnels")) {
    // A coil at each quarter with its hook over the side.
    const [x, r] = [from - 1.4 * small, 1.5 * small];
    const hook = (s: number) => {
      const [hx, hy] = rail(x, s, 1.9 * small);
      const prong = (dx: number) =>
        `M${spot([hx, hy])}Q${spot([hx + dx, hy + s * 0.2])} ${spot([hx + dx, hy - s * 1.1 * small])}`;
      return line(rail(x, s, -r * 1.6), [hx, hy]) + prong(1.3 * small) + prong(-1.3 * small);
    };
    marks.push(
      { d: both((s) => disc(...rail(x, s, -r * 1.7), r)), fill: "sack", stroke: "ink", pen: 0.7 },
      {
        d: both((s) => disc(...rail(x, s, -r * 1.7), r * 0.45)),
        stroke: "ink",
        pen: 0.6,
        fine: true,
      },
      { d: both(hook), stroke: "ink", pen: 0.9 },
    );
  }
  if (gear.includes("chaser")) {
    const [x, y] = chaser;
    const back = 7 + small * 4;
    marks.push(
      { d: box(x - back, y, bore * 3, bore * 2.4), fill: "wood", stroke: "ink", pen: 0.6 },
      { d: line([x - back - bore, y], [x, y]), stroke: "ink", wide: bore * 1.15 },
      { d: line([x - back, y], [x - 1, y]), stroke: "metal", pen: 0.6, fine: true },
    );
  }
  return marks;
}

/** A very long flag at the stern, which is how you know. */
function pennant({ staff: { x, y }, small }: HullArt, toWind: number, time: number): Mark {
  const size = 0.5 + small / 2;
  const angle = toWind + Math.sin(time * 5) * 0.14;
  const [cos, sin] = [Math.cos(angle) * size, Math.sin(angle) * size];
  const at = (px: number, py: number) => spot([x + px * cos - py * sin, y + px * sin + py * cos]);
  const wave = Math.sin(time * 7) * 3;
  const end = at(20, Math.sin(time * 7 + 1) * 2);
  return {
    d: `M${at(0, -2.2)}Q${at(8, wave)} ${end}Q${at(8, 2 + wave)} ${at(0, 2.2)}Z`,
    fill: "ink",
  };
}

/** Parts that only change when something happens to the boat, kept by what they depend on. */
const kept = new Map<string, readonly Mark[]>();
function keep(key: string, make: () => Mark[]): readonly Mark[] {
  let marks = kept.get(key);
  if (!marks) {
    marks = make();
    kept.set(key, marks);
  }
  return marks;
}

const ARMS: readonly Gear[] = ["guns", "muskets", "grapnels", "chaser"];

export interface Drawn {
  /** What only changes when something happens to the boat, from the bottom up, and what it all depends on. */
  still: readonly (readonly Mark[])[];
  key: string;
  /** What is over that, and changes with the wind and the time. */
  moving: readonly Mark[];
  /** Whether there is room for the smallest things. */
  fine: boolean;
}

/** The boat as lists of marks. */
export function marksOf(
  {
    kind,
    livery,
    hull,
    rig,
    sail,
    gear,
    laden,
    struck = false,
    drive = "sail",
    spent = false,
  }: Vessel,
  trim: Trim,
  time: number,
  perUnit: number,
): Drawn {
  const art = HULL_ART[kind];
  const { from } = BOAT_ART;
  const plain = perUnit * art.small < from.deck;
  const share = rig / RIG.max;
  const outline: Mark = { d: art.path, fill: "hull", stroke: "ink" };
  const cracked = Math.round(share * 8) / 8;
  const still: (readonly Mark[])[] = [];
  let all = "";
  const add = (key: string, make: () => Mark[]) => {
    still.push(keep(key, make));
    all += `${key};`;
  };
  const drives = (part: "under" | "over") =>
    add(
      `${part} ${kind} ${drive} ${drive === "solar" ? cracked : ""}`,
      () => engineMarks(kind, drive, cracked)[part],
    );
  drives("under");
  add(`hull ${kind} ${plain}`, () =>
    plain
      ? [
          ...art.under.filter((m) => m.wide),
          outline,
          ...art.deck.filter((m) => m.fill === "deck" || m.fill === "bone"),
        ]
      : [...art.under, outline, ...art.deck],
  );
  const [hurt, load] = [hurtOf(hull), loadOf(laden)];
  if (!plain && load > 0)
    add(`load ${kind} ${load} ${drive === "sail"}`, () => stowed(art, load, drive));
  if (perUnit >= from.hurt) {
    if (hurt > 0) add(`hurt ${kind} ${hurt}`, () => damage(art, hurt));
    const armed = ARMS.map((id) => countOf(gear, id));
    if (armed.some((n) => n > 0)) add(`arms ${kind} ${armed}`, () => arms(art, gear));
  }
  drives("over");

  const moving: Mark[] = drive === "sail" ? sailMarks(kind, trim, sail, share, time, plain) : [];
  if (livery === "pirate" && !struck) moving.push(pennant(art, trim.toWind, time));
  if (drive === "sail" && !plain)
    moving.push({
      d: art.masts
        .flatMap((m) => (m.cut === "jib" ? [] : disc(m.x, m.y, 0.65 + art.small * 0.6)))
        .join(""),
      fill: "ink",
    });
  if (!spent) moving.push(...smokeMarks(kind, drive, trim.toWind, time, sail > 0));
  return { still, key: all, moving, fine: perUnit * art.small >= from.fine };
}

/** Which marks to leave out this far off. */
export const shows = (mark: Mark, { fine }: Drawn): boolean => fine || !mark.fine;

/** What shows of a real ship. `laden` is asked for apart, as a fight doesn't say. */
export const vesselOf = (
  { kind, hull, rig, sail, gear }: Pick<Ship, "kind" | "hull" | "rig" | "sail" | "gear">,
  livery: Livery,
  laden: number,
  drive: DriveId = "sail",
  spent = false,
): Vessel => ({ kind, livery, hull, rig, sail, gear, laden, drive, spent });
