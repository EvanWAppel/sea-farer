import type { Region } from "../sim/world";
import { type Camera, toScreen } from "./camera";
import { look, SERIF } from "./ink";

/** The names of regions on the whole chart: how tall, how far apart the lines are, and the room between names. */
export const NAME = { size: 13, line: 14, gap: 8 } as const;
/** How much smaller to try each time one doesn't fit. */
const STEP = 0.125;

/** Break a long name near its middle. */
export function twoLines(name: string): string[] {
  if (name.length < 14) return [name];
  const words = name.split(" ");
  let best = [name];
  let bestLength = name.length;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(" "), words.slice(i).join(" ")];
    const longest = Math.max(...lines.map((l) => l.length));
    if (longest < bestLength) {
      best = lines;
      bestLength = longest;
    }
  }
  return best;
}

interface Name {
  id: number;
  x: number;
  y: number;
  wide: number;
  tall: number;
  /** How far under the middle it goes, by its size: the island in the middle has its name below it. */
  under: number;
}

const heightOf = (name: Name, size: number): number =>
  name.y + (name.under > 0 ? 20 + name.under * size : 0);

const meet = (a: Name, i: number, b: Name, j: number): boolean =>
  Math.abs(a.x - b.x) < (a.wide * i + b.wide * j) / 2 + NAME.gap &&
  Math.abs(heightOf(a, i) - heightOf(b, j)) < (a.tall * i + b.tall * j) / 2;

/**
 * How large to write each region's name on the whole chart: as large as the player's text if there is
 * room, and otherwise as large as goes between the others. None is ever smaller than usual, or left
 * out. The region the ship is in comes first.
 */
export function nameSizes(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  regions: readonly Region[],
  camera: Camera,
  here: number,
): ReadonlyMap<number, number> {
  const sizes = new Map(regions.map((r) => [r.id, 1]));
  if (look.text <= 1) return sizes;
  ctx.font = `italic ${NAME.size}px ${SERIF}`;
  const names = regions.map((region): Name => {
    const lines = twoLines(region.name);
    const wide = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const under = region.ring === "hub" ? NAME.line : 0;
    const tall = lines.length * NAME.line;
    return { id: region.id, ...toScreen(camera, region), wide, tall, under };
  });
  names.sort((a, b) => Number(b.id === here) - Number(a.id === here));
  for (const name of names) {
    const fits = (size: number) =>
      names.every((o) => o === name || !meet(name, size, o, sizes.get(o.id) ?? 1));
    let size = look.text;
    while (size > 1 && !fits(size)) size -= STEP;
    sizes.set(name.id, Math.max(1, size));
  }
  return sizes;
}

/** How far below the middle of a region the first line of its name is, in pixels. */
export const topOf = ({ ring }: Region, lines: readonly string[], size: number): number =>
  (4 - (lines.length - 1) * 7) * size + (ring === "hub" ? 20 + 14 * size : 0);

/** The middle of something on the screen, and its size. */
export interface Box {
  x: number;
  y: number;
  wide: number;
  tall: number;
}

/** The room that each region's name takes on the whole chart. */
export function nameBoxes(
  ctx: Pick<CanvasRenderingContext2D, "font" | "measureText">,
  regions: readonly Region[],
  camera: Camera,
  here: number,
): Box[] {
  const sizes = nameSizes(ctx, regions, camera, here);
  ctx.font = `italic ${NAME.size}px ${SERIF}`;
  return regions.map((region) => {
    const size = sizes.get(region.id) ?? 1;
    const lines = twoLines(region.name);
    const { x, y } = toScreen(camera, region);
    const wide = Math.max(...lines.map((line) => ctx.measureText(line).width)) * size;
    const tall = lines.length * NAME.line * size;
    // Letters stand on their line, and the next one is under it.
    return { x, y: y + topOf(region, lines, size) - NAME.line * size + tall / 2, wide, tall };
  });
}
