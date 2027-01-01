import { CURRENT, DAY_SECONDS, DISC, RADIUS, WIND } from "../content/tuning";
import type { Vec } from "./geometry";
import type { WindPattern, World } from "./world";

export const nearEdge = (at: Vec): boolean => Math.hypot(at.x, at.y) >= DISC.radius - DISC.edge;

export interface Wind {
  /** The direction it blows toward. */
  to: number;
  /** Share of full strength. */
  strength: number;
}

/** Wind at a place and time in game seconds: slow swings laid over each other. */
export function windAt(pattern: WindPattern, at: Vec, time: number): Wind {
  const days = time / DAY_SECONDS;
  const { phases } = pattern;
  // Every boat asks on every tick, so no unpacking of lists, which is slow.
  const wave = (w: readonly [number, number, number], along: number, phase: number) =>
    w[0] * Math.sin(days * w[1] + along / w[2] + phase);
  const swing = wave(WIND.swing.wide, at.x, phases[0]) + wave(WIND.swing.quick, at.y, phases[1]);
  const gust = 0.5 + wave(WIND.gust.wide, at.y, phases[2]) + wave(WIND.gust.quick, at.x, phases[3]);
  return { to: pattern.heading + swing, strength: WIND.min + (WIND.max - WIND.min) * gust };
}

/**
 * The sea's own movement, in units a second: downhill from the spring, fierce at the rim. `slack` is
 * the share of it that is left, once somebody has asked the machine for less.
 */
export function currentAt({ slack }: Pick<World, "slack">, at: Vec): Vec {
  const r = Math.hypot(at.x, at.y);
  const slope = CURRENT.base / (2 * RADIUS.rim);
  // Preserve the old profile in world units. Beyond the edge the pilot still needs a finite forecast.
  const high = r === 0 ? 0 : (1 - at.y / r) / 2;
  const fall = CURRENT.rim + (CURRENT.high - CURRENT.rim) * high;
  const left = Math.max(0, DISC.radius - r);
  const [full, still] = CURRENT.fade;
  const t = Math.min(1, Math.max(0, (still - left) / (still - full)));
  const pull =
    r === 0
      ? 0
      : (fall * t * t * (3 - 2 * t) * Math.max(0, 1 - left / CURRENT.width) ** CURRENT.steepness) /
        r;
  return {
    x: slack * (at.x * slope + at.x * pull),
    y: slack * ((at.y + RADIUS.rim) * slope + at.y * pull),
  };
}
