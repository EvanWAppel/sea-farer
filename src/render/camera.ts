import { DISC } from "../content/tuning";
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
  return Math.min(width, height) / (DISC.radius * 2.14);
}

/** The view while the chart opens or closes: `open` runs from 0 (on the ship) to 1 (whole disc). */
export function viewFor(
  ship: Vec,
  zoom: number,
  open: number,
  width: number,
  height: number,
): Camera {
  const wide = discZoom(width, height);
  const now = Math.exp(Math.log(zoom) + (Math.log(wide) - Math.log(zoom)) * open);
  // Slide the ship in a straight line from mid-screen to its place on the open chart.
  const away = (wide * open) / now;
  return { x: ship.x * (1 - away), y: ship.y * (1 - away), zoom: now, width, height };
}
