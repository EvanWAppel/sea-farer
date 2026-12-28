import { DISC } from "../content/tuning";
import { VIEW } from "../content/view";
import type { Vec } from "../sim/geometry";
import { between, type Camera, discZoom } from "./camera";

/** A zoom, and whether the view is tied to the ship. */
export interface Pose {
  /** Pixels per world unit. */
  zoom: number;
  /** The middle of the view while it is loose from the ship. Null while it follows her. */
  at: Vec | null;
}

/** What the player has done to the view. The frame loop reads it, so it isn't component state. */
export interface View extends Pose {
  /** The screen as last laid out, in CSS pixels. Nothing until it has been. */
  width: number;
  height: number;
  /** While its own key has the whole chart open: where the key goes back to. */
  back: Pose | null;
  /** A glide under way: the view it set off from, and how much of it is done, from 0 to 1. */
  glide: { from: Vec & { zoom: number }; done: number } | null;
}

export function newView(): View {
  return { zoom: VIEW.zoom.start, at: null, width: 0, height: 0, back: null, glide: null };
}

/** The zoom that fits the whole disc on this screen, which is as far out as it goes. */
const least = (view: View): number => discZoom(view.width, view.height);

/** The zoom the view is at, or is on its way to. */
export function zoomOf(view: View): number {
  const far = least(view);
  return view.back ? far : Math.min(VIEW.zoom.max, Math.max(far, view.zoom));
}

/** Whether the whole disc is what is being shown, however the view got there. */
export function isWhole(view: View): boolean {
  return view.back !== null || view.zoom <= least(view);
}

/** Whether the chart is far enough out to be of regions and who holds them, which the legend explains. */
export function namesRegions(view: View): boolean {
  return zoomOf(view) < VIEW.zoom.regions;
}

/** Whether the view is close enough in to be the ship's, and not the player's to move. */
export function isClose(view: View): boolean {
  return zoomOf(view) >= VIEW.zoom.free;
}

/**
 * How far the middle of the view may be from the middle of the disc. Nothing at the whole disc, which
 * sits in the middle of the screen. All of the radius by the time the view follows the ship, so she is
 * in reach wherever she is, and the disc is always under the middle of the screen.
 */
export function reach(zoom: number, whole: number): number {
  const { free } = VIEW.zoom;
  if (zoom >= free) return DISC.radius;
  if (zoom <= whole) return 0;
  return (DISC.radius * (1 - whole / zoom)) / (1 - whole / free);
}

/** The nearest place to this that is no further than `limit` from the middle of the disc. */
function keep(at: Vec, limit: number): Vec {
  if (limit <= 0) return { x: 0, y: 0 };
  const far = Math.hypot(at.x, at.y);
  return far <= limit ? { x: at.x, y: at.y } : { x: (at.x * limit) / far, y: (at.y * limit) / far };
}

/** The view the player has asked for: where a glide ends, and where the view is when there is none. */
export function aim(view: View, ship: Vec): Camera {
  const zoom = zoomOf(view);
  const { x, y } = isClose(view) ? ship : keep(view.at ?? ship, reach(zoom, least(view)));
  return { x, y, zoom, width: view.width, height: view.height };
}

/** The view to draw now. */
export function cameraOf(view: View, ship: Vec): Camera {
  const to = aim(view, ship);
  if (!view.glide) return to;
  const t = view.glide.done;
  return between(view.glide.from, to, ship, t * t * (3 - 2 * t));
}

/** Let this much time go by. */
export function pass(view: View, seconds: number): void {
  if (!view.glide) return;
  view.glide.done += seconds / VIEW.glide;
  if (view.glide.done >= 1) view.glide = null;
}

/**
 * Zoom by this factor. `toward` is where on the screen the wheel was turned: zoomed out, that place
 * stays under the pointer, and the view is loose from then on. The keys and buttons give none, and
 * leave the view following if it was.
 */
export function zoomBy(view: View, ship: Vec, factor: number, toward?: Vec): void {
  const was = aim(view, ship);
  const whole = least(view);
  const zoom = Math.min(VIEW.zoom.max, Math.max(whole, was.zoom * factor));
  if (zoom === was.zoom) return;
  // A glide under way keeps pace, or the zoom would wait for it.
  if (view.glide) view.glide.from.zoom *= zoom / was.zoom;
  if (zoom >= VIEW.zoom.free) {
    // The ship's again. If the view was somewhere else, it goes back to her and doesn't jump.
    if (!view.glide && (was.x !== ship.x || was.y !== ship.y))
      view.glide = { from: { x: was.x, y: was.y, zoom }, done: 0 };
    view.at = null;
  } else if (zoom <= whole) {
    // The whole disc is nobody's: from here the keys head for the ship, and the wheel for the pointer.
    view.at = null;
  } else if (toward) {
    const off = { x: toward.x - view.width / 2, y: toward.y - view.height / 2 };
    const under = { x: was.x + off.x / was.zoom, y: was.y + off.y / was.zoom };
    view.at = keep({ x: under.x - off.x / zoom, y: under.y - off.y / zoom }, reach(zoom, whole));
  } else if (view.at) view.at = keep(view.at, reach(zoom, whole));
  view.zoom = zoom;
  view.back = null;
}

/** Whether a drag would move the view: not close in, where it is the ship's, nor at the whole disc. */
export function canDrag(view: View): boolean {
  return !isClose(view) && !isWhole(view);
}

/** Move the chart this many pixels across the screen, if it can be moved. True if it could. */
export function dragBy(view: View, ship: Vec, dx: number, dy: number): boolean {
  if (!canDrag(view)) return false;
  const now = aim(view, ship);
  const to = { x: now.x - dx / now.zoom, y: now.y - dy / now.zoom };
  view.at = keep(to, reach(now.zoom, least(view)));
  return true;
}

/** Bring the view back to the ship, at the zoom the game starts with. */
export function toShip(view: View, ship: Vec): void {
  if (isClose(view)) return;
  const from = cameraOf(view, ship);
  Object.assign(view, { zoom: VIEW.zoom.start, at: null, back: null, glide: { from, done: 0 } });
}

/** Open the whole chart, or go back from it to the view there was before. */
export function toggleWhole(view: View, ship: Vec): void {
  const from = cameraOf(view, ship);
  if (isWhole(view)) {
    // Zoomed all the way out by hand, there is nowhere to go back to but the ship.
    const { zoom, at } = view.back ?? { zoom: VIEW.zoom.start, at: null };
    Object.assign(view, { zoom, at, back: null });
  } else {
    view.back = { zoom: view.zoom, at: view.at };
    view.at = null;
  }
  view.glide = { from, done: 0 };
}

/** Open the whole chart if it isn't open, and leave it alone if it is. */
export function openWhole(view: View, ship: Vec): void {
  if (!isWhole(view)) toggleWhole(view, ship);
}
