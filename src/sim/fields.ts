import { CURRENT, DAY_SECONDS, DISC, WIND } from "../content/tuning";
import type { Vec } from "./geometry";
import type { WindPattern, World } from "./world";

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
 * The sea's own movement, in units a second: outward, turning slightly, fierce at the rim. `slack` is
 * the share of it that is left, once somebody has asked the machine for less.
 */
export function currentAt({ slack }: Pick<World, "slack">, at: Vec): Vec {
  const r = Math.hypot(at.x, at.y);
  if (r === 0) return { x: 0, y: 0 };
  const out = r / DISC.radius;
  const speed = slack * (CURRENT.base * out + CURRENT.rim * out ** CURRENT.steepness);
  const ux = at.x / r;
  const uy = at.y / r;
  return {
    x: speed * (ux - uy * CURRENT.swirl),
    y: speed * (uy + ux * CURRENT.swirl),
  };
}
