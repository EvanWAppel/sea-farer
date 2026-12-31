import { TAU } from "../sim/geometry";
import { scatter } from "./scatter";
import { box, line, type Mark, type Point, shape } from "./strokes";

/** What shows of a hit, on a hull or on what drives it: either somebody has seen to it or nobody has. */

/** New boards over a hole. */
export function patched([x, y]: Point, size: number): Mark[] {
  const [w, h] = [size * 2, size * 0.5];
  const rows = [-1, 0, 1]
    .map((n) => box(x + (n === 0 ? 0.35 : -0.1) * size, y + n * h, w, h))
    .join("");
  return [{ d: rows, fill: "patch", stroke: "ink", pen: 0.7 }];
}

/** The hole itself, and cracks on both sides of it. No two have the same edge, by their `salt`. */
export function holed(at: Point, size: number, salt: number): Mark[] {
  const [x, y] = at;
  const cracks = [-1, 1]
    .map((n) => line([x + n * size, y], [x + n * size * 1.9, y + n * 0.4 * size]))
    .join("");
  return [
    { d: hole(at, size * 1.3, salt), fill: "patch", stroke: "ink", pen: 0.6 },
    { d: hole(at, size * 0.95, salt), fill: "ink" },
    { d: cracks, stroke: "ink", pen: 0.8 },
  ];
}

/** As ragged as whatever made it. */
const hole = ([x, y]: Point, r: number, salt: number): string =>
  shape(
    ...Array.from({ length: 11 }, (_, i): Point => {
      const angle = ((i + scatter(i, salt, 3) * 0.8) / 11) * TAU;
      const far = r * (0.55 + scatter(i, salt, 5) * 0.6);
      return [x + Math.cos(angle) * far * 1.35, y + Math.sin(angle) * far];
    }),
  );
