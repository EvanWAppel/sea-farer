import { BOAT_ART } from "../content/boat-art";
import type { DriveId } from "../content/drives";
import type { HullId } from "../content/hulls";
import { TAU, type Vec } from "../sim/geometry";
import { HULL_ART, type HullArt } from "./hulls";
import { both, box, disc, halfAt, line, type Mark, spot } from "./strokes";
import { holed, patched } from "./wounds";

/** What drives a boat, from above: wheels and funnels, panels, or a lid with a light under it. */

/** Where the smoke comes out, for the ones that have any. */
const funnelsOf = (kind: HullId, drive: DriveId): Vec[] => {
  const { engine, small } = HULL_ART[kind];
  const { x, y, r } = engine;
  if (drive === "steam") {
    const lean = 1.6 + small;
    if (kind === "leviathan") return [r * 0.8, 0, -r * 0.8].map((dx) => ({ x: x + dx - lean, y }));
    if (kind === "frigate") return [r * 0.62, -r * 0.62].map((dx) => ({ x: x + dx - lean, y }));
    return [{ x: x - lean, y }];
  }
  return drive === "diesel" ? [{ x: x - r * 0.55, y }] : [];
};

const STEEL = { fill: "metal", stroke: "ink", pen: 0.8 } as const;

/** How many things are wrong with an engine, for a rig from 0 to 1. */
export const wearOf = (rig: number): number => BOAT_ART.worn.filter((below) => rig < below).length;

/** A patch, a hole and another hole, each by how far it is from the middle of the engine and how large. */
type Worn = readonly [first: Hit, second: Hit, third: Hit];
type Hit = readonly [x: number, y: number, size: number];

function wearMarks({ x, y }: Vec, hits: Worn, wear: number): Mark[] {
  return hits.slice(0, wear).flatMap(([dx, dy, size], i) => {
    const at = [x + dx, y + dy] as const;
    return i === 0 ? patched(at, size) : holed(at, size, i);
  });
}

/**
 * What pushes it, if that isn't sails. What goes under the hull comes first. `worn` is the state it is
 * in: the rig's share of a sound one for panels, and for an engine how many things are wrong with it.
 */
export function engineMarks(
  kind: HullId,
  drive: DriveId,
  worn: number,
): { under: Mark[]; over: Mark[] } {
  const { engine: at, sides, small, panels } = HULL_ART[kind];
  const { x, y, r } = at;
  const beam = halfAt(sides, x);
  switch (drive) {
    case "sail":
      return { under: [], over: [] };
    case "horse":
    case "steam": {
      // A wheel on each side in its box, a boiler between them, and funnels that lean aft.
      const [long, wide] = [r * 1.9, 2.6 + small * 2];
      const out = beam + wide / 2 - 0.5;
      const slats = Array.from({ length: 5 }, (_, i) => x - long / 2 + ((i + 0.5) * long) / 5);
      const width = 1.35 + small * 0.9;
      return {
        under: [
          {
            d: both((s) => box(x, s * (out + 0.7), long * 0.8, wide)),
            fill: "wood",
            stroke: "ink",
          },
        ],
        over: [
          { d: both((s) => box(x, s * out, long, wide)), fill: "hull", stroke: "ink" },
          {
            d: both((s) =>
              slats
                .map((sx) => line([sx, s * (out - wide * 0.34)], [sx, s * (out + wide * 0.34)]))
                .join(""),
            ),
            stroke: "foam",
            pen: 0.8,
            alpha: 0.7,
          },
          {
            d: box(x, y, r * 2.1, r * 1.25),
            ...(drive === "horse" ? { fill: "wood" as const, stroke: "ink" as const } : STEEL),
          },
          {
            d:
              line([x - r * 0.75, -r * 0.62], [x - r * 0.75, r * 0.62]) +
              line([x + r * 0.75, -r * 0.62], [x + r * 0.75, r * 0.62]),
            stroke: "ink",
            pen: 0.6,
          },
          ...funnelsOf(kind, drive).flatMap((top): Mark[] => {
            const foot = top.x + 1.6 + small;
            return [
              {
                d: `M${spot([foot, -width])}L${spot([top.x, -width])}L${spot([top.x, width])}L${spot([foot, width])}A${spot([width, width])} 0 0 0 ${spot([foot, -width])}Z`,
                fill: "ink",
                stroke: "ink",
              },
              { d: disc(top.x, top.y, width), fill: "hull", stroke: "ink" },
              { d: disc(top.x, top.y, width * 0.62), fill: "ink" },
            ];
          }),
          // On one wheel's box, on the boiler ahead of its funnels, and on the other box.
          ...wearMarks(
            at,
            [
              [-r * 0.2, -out, wide * 0.5],
              [r * 0.7, r * 0.15, r * 0.34],
              [r * 0.25, out, wide * 0.5],
            ],
            worn,
          ),
        ],
      };
    }
    case "diesel": {
      // A long low house with louvres, and one squat funnel at the back of it.
      const [w, h] = [r * 2.3, r * 1.35];
      const vents = Array.from({ length: 5 }, (_, i) => x + r * (0.1 + i * 0.2));
      const [top] = funnelsOf(kind, drive) as [Vec];
      const wide = r * 0.52;
      return {
        under: [],
        over: [
          { d: box(x, y, w, h), ...STEEL },
          {
            d: vents.map((vx) => line([vx, y - h * 0.32], [vx, y + h * 0.32])).join(""),
            stroke: "ink",
            pen: 0.9,
          },
          { d: box(top.x, top.y, wide * 2.2, wide * 1.8), fill: "hull", stroke: "ink" },
          { d: box(top.x, top.y, wide * 1.4, wide * 1.05), fill: "ink" },
          {
            d: line([top.x, top.y - wide * 0.52], [top.x, top.y + wide * 0.52]),
            stroke: "metal",
            pen: 0.8,
          },
          // All on the roof, clear of the funnel.
          ...wearMarks(
            at,
            [
              [r * 0.8, -r * 0.34, r * 0.26],
              [r * 0.28, r * 0.26, r * 0.32],
              [r * 0.95, r * 0.3, r * 0.26],
            ],
            worn,
          ),
        ],
      };
    }
    case "solar": {
      const wings = panels.filter(([, py]) => Math.abs(py) > beam);
      const cells = panels.map(([px, py, w, h]) => {
        const across = Math.max(2, Math.round(w / 2.6));
        const bars = Array.from(
          { length: across - 1 },
          (_, i) => px - w / 2 + ((i + 1) * w) / across,
        );
        return (
          bars.map((bx) => line([bx, py - h / 2], [bx, py + h / 2])).join("") +
          line([px - w / 2, py], [px + w / 2, py])
        );
      });
      // Cloth tears; these crack, a panel at a time from the outside in.
      const dead = panels.slice(panels.length - Math.round((1 - worn) * (panels.length - 1)));
      return {
        under: [
          {
            d: wings.map(([px, py]) => line([px, 0], [px, py])).join(""),
            stroke: "ink",
            wide: 0.8 + small * 0.4,
          },
          ...panelMarks(wings),
        ],
        over: [
          ...panelMarks(panels.filter((p) => !wings.includes(p))),
          { d: cells.join(""), stroke: "steam", pen: 0.6, alpha: 0.75 },
          {
            d: dead
              .map(
                ([px, py, w, h]) =>
                  line(
                    [px - w / 2, py - h * 0.3],
                    [px - w * 0.1, py + h * 0.1],
                    [px + w * 0.1, py - h / 2],
                  ) +
                  line([px - w * 0.1, py + h * 0.1], [px + w * 0.2, py + h / 2]) +
                  line([px - w * 0.1, py + h * 0.1], [px + w / 2, py + h * 0.2]),
              )
              .join(""),
            stroke: "ink",
            pen: 1.3,
          },
        ],
      };
    }
    case "nuclear": {
      // A lid with bolts round it, rods under glass, and the light they give off.
      const rod = r * 0.17;
      const ring = (n: number, far: number, size: number, turn = 0) =>
        Array.from({ length: n }, (_, i) => {
          const angle = ((i + turn) / n) * TAU;
          return disc(x + Math.cos(angle) * far, y + Math.sin(angle) * far, size);
        }).join("");
      const pipes = both((s) =>
        [-0.45, 0.45]
          .map((k) => line([x + r * k, s * r * 0.7], [x + r * k * 1.5, s * (beam - 0.6)]))
          .join(""),
      );
      return {
        under: [1.2, 2.6, 4].map((out) => ({
          d: disc(x, y, beam + out * (0.5 + small)),
          fill: "glow",
          alpha: 0.14,
        })),
        over: [
          { d: pipes, stroke: "ink", wide: 0.75 + small * 0.5 },
          { d: pipes, stroke: "metal", wide: 0.3 + small * 0.4 },
          { d: disc(x, y, r), fill: "metal", stroke: "ink" },
          { d: ring(12, r * 0.85, r * 0.07), fill: "ink", fine: true },
          { d: disc(x, y, r * 0.68), fill: "ink" },
          { d: disc(x, y, rod) + ring(6, r * 0.4, rod), fill: "glow", stroke: "steam", pen: 0.7 },
          // On the rim of the lid, and then through the glass.
          ...wearMarks(
            at,
            [
              [-r * 0.5, -r * 0.62, r * 0.27],
              [r * 0.6, r * 0.5, r * 0.32],
              [-r * 0.55, r * 0.45, r * 0.32],
            ],
            worn,
          ),
        ],
      };
    }
  }
}

const panelMarks = (panels: HullArt["panels"]): Mark[] =>
  panels.length > 0
    ? [{ d: panels.map((p) => box(...p)).join(""), fill: "panel", stroke: "ink", pen: 0.9 }]
    : [];

/** Smoke that has left a funnel, on its way with the wind. */
export function smokeMarks(
  kind: HullId,
  drive: DriveId,
  toWind: number,
  time: number,
  going: boolean,
): Mark[] {
  if (drive !== "steam" && drive !== "diesel") return [];
  const { puffs, lasts, far, wide, thick } = BOAT_ART.smoke[drive];
  const [cos, sin] = [Math.cos(toWind), Math.sin(toWind)];
  const tops = funnelsOf(kind, drive);
  const size = 0.5 + HULL_ART[kind].small / 2;
  const d = Array.from({ length: puffs }, (_, i) => {
    const age = (time / lasts + i / puffs) % 1;
    const out = far * age * (going ? 1 : 0.6) * size;
    const sway = Math.sin(age * 7 + i * 2.1) * 1.4 * age;
    // It swells, and then there is less and less of it.
    const r = (wide[0] + (wide[1] - wide[0]) * age) * Math.min(1, (1 - age) * 3) * size;
    return tops
      .map((top) =>
        disc(top.x + cos * out - sin * sway, top.y + sin * out + cos * sway, r, r * 0.9),
      )
      .join("");
  }).join("");
  // Every line first and then every middle, so that the puffs run together.
  return [
    { d, stroke: "ink", pen: 1.6, alpha: 0.7 },
    { d, fill: drive === "steam" ? "steam" : "soot", alpha: thick },
  ];
}
