import { CURRENT, DAY_SECONDS, DISC, WIND } from "../content/tuning";
import type { Vec } from "./geometry";
import type { WindPattern } from "./world";

export interface Wind {
  /** The direction it blows toward. */
  to: number;
  /** Share of full strength. */
  strength: number;
}

/** Wind at a place and time in game seconds: slow swings laid over each other. */
export function windAt(pattern: WindPattern, at: Vec, time: number): Wind {
  const days = time / DAY_SECONDS;
  const [a, b, c, d] = pattern.phases;
  const swing =
    1.1 * Math.sin(days * 1.3 + at.x / 5200 + a) + 0.7 * Math.sin(days * 2.9 + at.y / 3900 + b);
  const gust =
    0.5 +
    0.3 * Math.sin(days * 2.1 + at.y / 4600 + c) +
    0.2 * Math.sin(days * 5.3 + at.x / 2700 + d);
  return { to: pattern.heading + swing, strength: WIND.min + (WIND.max - WIND.min) * gust };
}

/** The sea's own movement, in units a second: outward, turning slightly, fierce at the rim. */
export function currentAt(at: Vec): Vec {
  const r = Math.hypot(at.x, at.y);
  if (r === 0) return { x: 0, y: 0 };
  const out = r / DISC.radius;
  const speed = CURRENT.base * out + CURRENT.rim * out ** CURRENT.steepness;
  const ux = at.x / r;
  const uy = at.y / r;
  return {
    x: speed * (ux - uy * CURRENT.swirl),
    y: speed * (uy + ux * CURRENT.swirl),
  };
}
