import { BOAT_ART } from "../content/boat-art";
import type { Trim } from "./rigging";
import { boundsOf, type Mark } from "./strokes";
import { type Drawn, type Livery, marksOf, penAt, shows, toneOf, type Vessel } from "./vessels";

/** A boat without its sails, kept as a picture. */
interface Sprite {
  picture: OffscreenCanvas;
  /** Where on the boat it goes, in units: its corner, and its size. */
  at: readonly [x: number, y: number, w: number, h: number];
  /** Device pixels a unit on the canvas it was made for. */
  scale: number;
}

/**
 * The pictures made for each canvas, the last used at the end. A hull has a hundred lines on it and is
 * the same from one frame to the next. As with a layer of the chart, it is only kept once it has been
 * the same twice, or every step of a zoom would make one.
 */
const kept = new WeakMap<CanvasRenderingContext2D, Map<string, Sprite | null>>();

/** Their pictures have been lost, so make them again. */
export function forgetVessels(ctx: CanvasRenderingContext2D): void {
  kept.delete(ctx);
}

const paths = new WeakMap<Mark, Path2D>();
function pathOf(mark: Mark): Path2D {
  let path = paths.get(mark);
  if (!path) {
    path = new Path2D(mark.d);
    paths.set(mark, path);
  }
  return path;
}

function put(
  ctx: CanvasRenderingContext2D,
  mark: Mark,
  path: Path2D,
  livery: Livery,
  pen: number,
): void {
  ctx.globalAlpha = mark.alpha ?? 1;
  if (mark.fill) {
    ctx.fillStyle = toneOf(mark.fill, livery);
    ctx.fill(path);
  }
  if (mark.stroke) {
    ctx.strokeStyle = toneOf(mark.stroke, livery);
    ctx.lineWidth = mark.wide ?? pen * (mark.pen ?? 1);
    ctx.stroke(path);
  }
}

function drawStill(
  ctx: CanvasRenderingContext2D,
  drawn: Drawn,
  livery: Livery,
  perUnit: number,
): void {
  const pen = penAt(perUnit);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const part of drawn.still)
    for (const mark of part) if (shows(mark, drawn)) put(ctx, mark, pathOf(mark), livery, pen);
  ctx.globalAlpha = 1;
}

/** Draw it with its middle at the origin and its bow to the right. */
export function drawVessel(
  ctx: CanvasRenderingContext2D,
  vessel: Vessel,
  trim: Trim,
  time: number,
  perUnit: number,
): void {
  const { livery } = vessel;
  const drawn = marksOf(vessel, trim, time, perUnit);
  let sprites = kept.get(ctx);
  if (!sprites) {
    sprites = new Map();
    kept.set(ctx, sprites);
  }
  const key = `${toneOf("hull", livery)} ${toneOf("glow", livery)} ${perUnit.toFixed(3)} ${drawn.key}`;
  const seen = sprites.has(key);
  let sprite = sprites.get(key) ?? null;
  if (seen) {
    const { a, b } = ctx.getTransform();
    const scale = Math.hypot(a, b);
    if (!sprite || Math.abs(sprite.scale - scale) > 0.01 * scale)
      sprite = pictureOf(drawn, livery, perUnit, scale);
    ctx.drawImage(sprite.picture, ...sprite.at);
  } else drawStill(ctx, drawn, livery, perUnit);
  sprites.delete(key);
  sprites.set(key, sprite);
  if (sprites.size > BOAT_ART.sprites.most) sprites.delete(sprites.keys().next().value as string);

  const pen = penAt(perUnit);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const mark of drawn.moving)
    if (shows(mark, drawn)) put(ctx, mark, new Path2D(mark.d), livery, pen);
  ctx.globalAlpha = 1;
}

function pictureOf(drawn: Drawn, livery: Livery, perUnit: number, scale: number): Sprite {
  // No more of it than there is boat, as clear pixels take as long as any. The pen may stray a little.
  const [left, top, right, bottom] = boundsOf(drawn.still.flat());
  const [x, y] = [left - 1, top - 1];
  const [w, h] = [right + 1 - x, bottom + 1 - y];
  // It will be turned, which blurs it, so a small one is made larger than it is wanted.
  const { sharp, plenty } = BOAT_ART.sprites;
  const k = scale * Math.max(1, Math.min(sharp, plenty / scale));
  const picture = new OffscreenCanvas(Math.ceil(w * k), Math.ceil(h * k));
  // The same to draw on, for everything that a boat does.
  const to = picture.getContext("2d") as unknown as CanvasRenderingContext2D;
  to.scale(picture.width / w, picture.height / h);
  to.translate(-x, -y);
  drawStill(to, drawn, livery, perUnit);
  return { picture, at: [x, y, w, h], scale };
}
