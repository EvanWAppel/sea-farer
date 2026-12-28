import { type Camera, toScreen } from "../../src/render/camera";
import { newView, type View, zoomBy } from "../../src/render/view";
import type { Vec } from "../../src/sim/geometry";

export const SCREEN = { width: 1280, height: 800 };
export const MIDDLE = { x: SCREEN.width / 2, y: SCREEN.height / 2 };

/** A view as the game starts it, on a screen that has been laid out. */
export function viewOn(screen = SCREEN): View {
  return Object.assign(newView(), screen);
}

/** The same, wheeled out about the middle of the screen until it is at this zoom. */
export function viewAt(zoom: number, ship: Vec): View {
  const view = viewOn();
  zoomBy(view, ship, zoom / view.zoom, MIDDLE);
  return view;
}

/** Where on the world a place on the screen is. */
export function toWorld(cam: Camera, at: Vec): Vec {
  const origin = toScreen(cam, { x: 0, y: 0 });
  return { x: (at.x - origin.x) / cam.zoom, y: (at.y - origin.y) / cam.zoom };
}
