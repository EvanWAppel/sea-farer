import type { Picture } from "../../src/render/illustrations";
import type { FakePath } from "./canvas";

const PARTS = ["ground", "wash", "ink", "solid"] as const;

/** Everything a picture is made of, as written down by the fake paths it was built with. */
export function opsOf(picture: Picture): string[] {
  return picture.flatMap((coat) =>
    PARTS.map((part) => (coat[part] as unknown as FakePath).ops.join(";")),
  );
}

/** Every point a picture's paths go to or bend round. */
export function pointsOf(picture: Picture): [number, number][] {
  const points: [number, number][] = [];
  for (const ops of opsOf(picture))
    for (const [, numbers] of ops.matchAll(/\(([^)]+)\)/g)) {
      const all = (numbers ?? "").split(",").map(Number);
      for (let i = 0; i + 1 < all.length; i += 2)
        points.push([all[i] as number, all[i + 1] as number]);
    }
  return points;
}

/** The strongest anything was filled or stroked, going by a fake canvas's log. */
export function strongest(log: readonly string[]): number {
  let [alpha, most] = [1, 0];
  for (const line of log) {
    if (line.startsWith("globalAlpha=")) alpha = Number(line.slice("globalAlpha=".length));
    if (line.startsWith("fill(") || line.startsWith("stroke(")) most = Math.max(most, alpha);
  }
  return most;
}

/** How many shapes a fake canvas was asked to fill or stroke. */
export const painted = (log: readonly string[]): number =>
  log.filter((l) => l.startsWith("fill(") || l.startsWith("stroke(")).length;
