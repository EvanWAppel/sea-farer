import type { Camera } from "./camera";

interface Size {
  width: number;
  height: number;
  dpr: number;
}

/**
 * Part of the chart that is often the same from one frame to the next. Once it has been the same twice
 * running it is kept as a picture, which takes no time to draw. The whole chart stands still, so there
 * it nearly always is.
 */
export class Layer {
  #key = "";
  #picture: OffscreenCanvas | null = null;

  /** Draw it, by painting it or not. `key` has to say everything that `paint` depends on. */
  draw(
    ctx: CanvasRenderingContext2D,
    key: string,
    { width, height, dpr }: Size,
    paint: (to: CanvasRenderingContext2D) => void,
  ): void {
    if (key !== this.#key) {
      this.#key = key;
      this.#picture = null;
      paint(ctx);
      return;
    }
    if (!this.#picture) {
      this.#picture = new OffscreenCanvas(Math.round(width * dpr), Math.round(height * dpr));
      // The same to draw on, for everything that a chart does.
      paint(this.#picture.getContext("2d") as unknown as CanvasRenderingContext2D);
    }
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(this.#picture, 0, 0);
    ctx.restore();
  }
}

/** How far past each side of the screen a sliding picture goes, in CSS pixels. */
const MARGIN = 160;

/**
 * The camera, moved by less than a pixel so that the world only ever slides by whole ones. Then what
 * was painted earlier lines up with what is drawn now.
 */
export function snapped(camera: Camera, dpr: number): Camera {
  const k = camera.zoom * dpr;
  return { ...camera, x: Math.round(camera.x * k) / k, y: Math.round(camera.y * k) / k };
}

/**
 * The same for what stands still in the world while the camera goes by. The picture is larger than the
 * screen and slides along under it, and is painted again when the screen comes to its side. The camera
 * has to be a snapped one.
 */
export class Sliding {
  #key = "";
  #picture: OffscreenCanvas | null = null;
  /** Where the camera was when it was painted. */
  #from = { x: 0, y: 0 };

  /** `key` has to say everything that `paint` depends on, other than where the camera is. */
  draw(
    ctx: CanvasRenderingContext2D,
    key: string,
    camera: Camera,
    dpr: number,
    paint: (to: CanvasRenderingContext2D, camera: Camera) => void,
  ): void {
    const { width, height, zoom } = camera;
    const all = `${[key, width, height, zoom, dpr]}`;
    // While the zoom changes, each would be painted for one frame only.
    if (all !== this.#key) {
      this.#key = all;
      this.#picture = null;
      paint(ctx, camera);
      return;
    }
    const shift = (from: number, now: number) => (from - now) * zoom - MARGIN;
    const isPast = (at: number) => at > 0 || at < -2 * MARGIN;
    let [x, y] = [shift(this.#from.x, camera.x), shift(this.#from.y, camera.y)];
    if (!this.#picture || isPast(x) || isPast(y)) {
      const [wide, tall] = [width + 2 * MARGIN, height + 2 * MARGIN];
      this.#picture ??= new OffscreenCanvas(Math.round(wide * dpr), Math.round(tall * dpr));
      const to = this.#picture.getContext("2d") as unknown as CanvasRenderingContext2D;
      to.resetTransform();
      to.clearRect(0, 0, this.#picture.width, this.#picture.height);
      paint(to, { ...camera, width: wide, height: tall });
      this.#from = { x: camera.x, y: camera.y };
      [x, y] = [-MARGIN, -MARGIN];
    }
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(this.#picture, Math.round(x * dpr), Math.round(y * dpr));
    ctx.restore();
  }
}
