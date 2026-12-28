import { DISC } from "../content/tuning";
import { VIEW } from "../content/view";
import type { Vec } from "../sim/geometry";

/** What part of the world is on screen. Width and height are in CSS pixels. */
export interface Camera extends Vec {
  /** Pixels per world unit. */
  zoom: number;
  width: number;
  height: number;
}

export function toScreen(cam: Camera, at: Vec): Vec {
  return {
    x: (at.x - cam.x) * cam.zoom + cam.width / 2,
    y: (at.y - cam.y) * cam.zoom + cam.height / 2,
  };
}

/** Whether a circle of this radius (in world units) touches the screen. */
export function inView(cam: Camera, at: Vec, radius: number): boolean {
  const s = toScreen(cam, at);
  const r = radius * cam.zoom;
  return s.x >= -r && s.y >= -r && s.x <= cam.width + r && s.y <= cam.height + r;
}

/** The zoom that shows the whole disc with a margin. */
export function discZoom(width: number, height: number): number {
  return Math.min(width, height) / (DISC.radius * (2 * VIEW.margin));
}

/**
 * The view part of the way from one to another: `t` runs from 0 to 1. The zoom changes evenly, and
 * the anchor crosses the screen in a straight line, so whatever is there is never lost on the way.
 */
export function between(from: Vec & { zoom: number }, to: Camera, anchor: Vec, t: number): Camera {
  if (t >= 1) return to;
  if (t <= 0) return { ...to, x: from.x, y: from.y, zoom: from.zoom };
  const zoom = Math.exp(Math.log(from.zoom) + (Math.log(to.zoom) - Math.log(from.zoom)) * t);
  const slide = (at: number, a: number, b: number) =>
    at - ((at - a) * from.zoom * (1 - t) + (at - b) * to.zoom * t) / zoom;
  return { ...to, x: slide(anchor.x, from.x, to.x), y: slide(anchor.y, from.y, to.y), zoom };
}

/** The view while the chart opens or closes: `open` runs from 0 (on the ship) to 1 (whole disc). */
export function viewFor(
  ship: Vec,
  zoom: number,
  open: number,
  width: number,
  height: number,
): Camera {
  const whole = { x: 0, y: 0, zoom: discZoom(width, height), width, height };
  return between({ x: ship.x, y: ship.y, zoom }, whole, ship, open);
}
