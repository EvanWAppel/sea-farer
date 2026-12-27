import type { Vec } from "../sim/geometry";
import { ahead, type Facing, type Hex, hexPoint } from "../sim/hex";

/** Everything here is in hexes: neighbouring middles are 1 apart. */

/** From the middle of a hex to a corner. */
const CORNER = 1 / Math.sqrt(3);
const SIXTH = Math.PI / 3;

export const angleOf = (facing: Facing): number => facing * SIXTH;

/** The corners of a hex, clockwise. The side from corner `i` to the next faces direction `i + 1`. */
export function cornersOf(hex: Hex, share = 1): Vec[] {
  const { x, y } = hexPoint(hex);
  return [0, 1, 2, 3, 4, 5].map((i) => ({
    x: x + Math.cos((i + 0.5) * SIXTH) * CORNER * share,
    y: y + Math.sin((i + 0.5) * SIXTH) * CORNER * share,
  }));
}

const write = ({ x, y }: Vec) => `${x.toFixed(3)} ${y.toFixed(3)}`;
const same = (a: Vec, b: Vec) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 0.01;

export const polygon = (points: readonly Vec[]): string => `M${points.map(write).join("L")}Z`;

/** The outer edges of a group of hexes, joined into closed loops. */
export function outlineOf(hexes: readonly Hex[]): Vec[][] {
  const has = new Set(hexes.map(({ q, r }) => `${q},${r}`));
  const sides = hexes.flatMap((hex) => {
    const corners = cornersOf(hex);
    return corners.flatMap((from, i) => {
      const { q, r } = ahead(hex, ((i + 1) % 6) as Facing);
      return has.has(`${q},${r}`) ? [] : [{ from, to: corners[(i + 1) % 6] as Vec }];
    });
  });
  const loops: Vec[][] = [];
  while (sides.length > 0) {
    const loop: Vec[] = [];
    let next = sides.pop();
    while (next) {
      loop.push(next.from);
      const { to } = next;
      const i = sides.findIndex((s) => same(s.from, to));
      next = i < 0 ? undefined : sides.splice(i, 1)[0];
    }
    loops.push(loop);
  }
  return loops;
}

/** The same loops with every corner worn off, the way a coast is. */
export function coastPath(hexes: readonly Hex[]): string {
  return outlineOf(hexes)
    .map((loop) => {
      const n = loop.length;
      const middle = (i: number): Vec => {
        const [a, b] = [loop[i % n] as Vec, loop[(i + 1) % n] as Vec];
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      };
      const bends = loop.map(
        (_, i) => `Q${write(loop[(i + 1) % n] as Vec)} ${write(middle(i + 1))}`,
      );
      return `M${write(middle(0))}${bends.join("")}Z`;
    })
    .join("");
}

export const outlinePath = (hexes: readonly Hex[]): string =>
  outlineOf(hexes).map(polygon).join("");

/**
 * The water a ship can fire over, bow to the right: both sides, where everyone can fire, both ends,
 * where only some can, and the bow by itself. A hex is in it if its middle is.
 */
export function arcs(range: number): { sides: string; ends: string; bow: string } {
  const reach = range + 0.5;
  // The edge of "within so many hexes" is itself a hexagon, with a corner in each facing.
  const at = (degrees: number): Vec => {
    const angle = (degrees * Math.PI) / 180;
    const r = degrees % 60 === 0 ? reach : reach * Math.cos(SIXTH / 2);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  };
  const wedge = (...degrees: number[]) => polygon([{ x: 0, y: 0 }, ...degrees.map(at)]);
  return {
    sides: wedge(30, 60, 120, 150) + wedge(210, 240, 300, 330),
    ends: wedge(-30, 0, 30) + wedge(150, 180, 210),
    bow: wedge(-30, 0, 30),
  };
}

/**
 * Where to write a word about something `far` hexes off, that many degrees clockwise from east: as
 * near to there as fits on a map of this radius. Null if that would be on top of the ship.
 */
export function wordSpot(at: Hex, degrees: number, far: number, radius: number): Vec | null {
  const from = hexPoint(at);
  const angle = (degrees * Math.PI) / 180;
  for (let d = far; d >= 1.5; d -= 0.25) {
    const spot = { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d };
    if (Math.hypot(spot.x, spot.y) <= radius * (Math.sqrt(3) / 2)) return spot;
  }
  return null;
}

/**
 * Which of several names to write over its ship and not under it: every other one in a row of ships
 * too close together for both to be read. The ship at `mark` has something over it already.
 */
export function namesOver(places: readonly (Hex | null)[], mark: number): Set<number> {
  const over = new Set<number>();
  const rows = new Map<number, { i: number; q: number }[]>();
  places.forEach((at, i) => {
    if (at) rows.set(at.r, [...(rows.get(at.r) ?? []), { i, q: at.q }]);
  });
  for (const row of rows.values()) {
    row.sort((a, b) => a.q - b.q);
    // Runs of ships no more than three hexes from each to the next.
    let run: number[] = [];
    row.forEach(({ i, q }, n) => {
      const last = row[n - 1];
      if (last && q - last.q > 3) run = [];
      run.push(i);
      const next = row[n + 1];
      if (next && next.q - q <= 3) return;
      const marked = run.indexOf(mark);
      const first = marked >= 0 ? 1 - (marked % 2) : 1;
      run.forEach((who, k) => {
        if (k % 2 === first) over.add(who);
      });
    });
  }
  return over;
}

/** A ring in so many pieces, each filling this share of its place, clockwise from the top. */
export function ringOf(radius: number, pieces: number, share: number): string[] {
  const each = (Math.PI * 2) / pieces;
  return Array.from({ length: pieces }, (_, i) => {
    const from = i * each - Math.PI / 2 + (each * (1 - share)) / 2;
    const on = (angle: number) =>
      write({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
    const far = each * share > Math.PI ? 1 : 0;
    return `M${on(from)}A${radius} ${radius} 0 ${far} 1 ${on(from + each * share)}`;
  });
}

/** An arrow from the middle of one hex to the middle of the next, short of the ship in either. */
export function arrowPath(from: Hex, to: Hex): string {
  const [a, b] = [hexPoint(from), hexPoint(to)];
  const [x, y] = [b.x - a.x, b.y - a.y];
  const on = (along: number, aside: number): Vec => ({
    x: a.x + x * along - y * aside,
    y: a.y + y * along + x * aside,
  });
  const [tail, tip, left, right] = [on(0.45, 0), on(1, 0), on(0.78, 0.16), on(0.78, -0.16)];
  return `M${write(tail)}L${write(tip)}M${write(left)}L${write(tip)}L${write(right)}`;
}

export interface ShotLine {
  from: Vec;
  to: Vec;
  hit: boolean;
}

/** Where each shot goes, side by side. Hits end at the target; misses go wide, and past. */
export function shotLines(gun: Vec, over: Vec, shots: number, hits: number): ShotLine[] {
  const [x, y] = [over.x - gun.x, over.y - gun.y];
  const length = Math.hypot(x, y);
  return Array.from({ length: shots }, (_, i) => {
    const aside = ((i - (shots - 1) / 2) * 0.13) / length;
    const hit = i < hits;
    const [far, wide] = hit ? [1, 1] : [1.18, 5];
    return {
      from: { x: gun.x - y * aside, y: gun.y + x * aside },
      to: { x: gun.x + x * far - y * aside * wide, y: gun.y + y * far + x * aside * wide },
      hit,
    };
  });
}
