import type { Vec } from "../sim/geometry";
import type { Camera } from "./camera";

interface Size {
  width: number;
  height: number;
  dpr: number;
}

/**
 * Something is kept as a picture once it has been the same for this many frames after the first. A slow
 * wheel zooms by a step every few frames, and with fewer each step would have pictures made for it that
 * the next has no use for. They are larger than the screen, and take longer than painting it does.
 */
const SETTLED = 4;

/**
 * Part of the chart that is often the same from one frame to the next. Once it has been the same for
 * a few running it is kept as a picture, which takes no time to draw. The whole chart stands still, so there
 * it nearly always is.
 */
export class Layer {
  #key = "";
  /** For how many frames it has been the same. */
  #same = 0;
  #picture: OffscreenCanvas | null = null;

  /** Its picture has been lost, so paint it again. */
  forget(): void {
    this.#key = "";
  }

  /** Draw it, by painting it or not. `key` has to say everything that `paint` depends on. */
  draw(
    ctx: CanvasRenderingContext2D,
    key: string,
    { width, height, dpr }: Size,
    paint: (to: CanvasRenderingContext2D) => void,
  ): void {
    this.#same = key === this.#key ? this.#same + 1 : 0;
    this.#key = key;
    if (this.#same < SETTLED) {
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
 * A camera that hasn't moved for this many frames has stopped. Fewer would do, but each stop has the
 * pictures below painted again, and one frame that comes twice isn't a stop.
 */
const STOPPED = 4;

/** What to draw a frame by, and how far to move all of it afterwards, in CSS pixels. */
interface Aimed {
  camera: Camera;
  off: Vec;
}

/**
 * Has the world slide by whole pixels while it is being drawn, so that what was painted earlier lines
 * up with what is drawn now. By that alone a slow ship would have the sea stand still for some frames
 * and then jump, and herself with it. So the part of a pixel that is left is `off`, and whoever shows
 * the canvas moves it by that much, with everything on it.
 *
 * Moved by part of a pixel, thin lines and letters are a little soft. Once the camera has stopped, the
 * frame is drawn right where it is and not moved.
 */
export class Steady {
  #last: Vec | null = null;
  /** For how many frames it has been where it is. */
  #still = 0;

  aim(camera: Camera, dpr: number): Aimed {
    const { x, y } = camera;
    this.#still = this.#last?.x === x && this.#last.y === y ? this.#still + 1 : 0;
    this.#last = { x, y };
    if (this.#still >= STOPPED) return { camera, off: { x: 0, y: 0 } };
    const k = camera.zoom * dpr;
    const whole = { x: Math.round(x * k) / k, y: Math.round(y * k) / k };
    const off = { x: (whole.x - x) * camera.zoom, y: (whole.y - y) * camera.zoom };
    return { camera: { ...camera, ...whole }, off };
  }
}

/**
 * The same for what stands still in the world while the camera goes by. The picture is larger than the
 * screen and slides along under it, and is painted again when the screen comes to its side. It only
 * ever slides by whole pixels, which is quick and leaves it sharp. A camera that is part of a pixel from
 * where it was painted, as one is that has just stopped, has it painted again as well.
 */
export class Sliding {
  #key = "";
  #same = 0;
  #picture: OffscreenCanvas | null = null;
  /** Where the camera was when it was painted. */
  #from = { x: 0, y: 0 };

  forget(): void {
    this.#key = "";
  }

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
    // While the zoom changes, each would be painted for a frame or two only.
    this.#same = all === this.#key ? this.#same + 1 : 0;
    this.#key = all;
    if (this.#same < SETTLED) {
      this.#picture = null;
      paint(ctx, camera);
      return;
    }
    // In device pixels, and a whole number of them.
    const margin = Math.round(MARGIN * dpr);
    const slide = (from: number, now: number) => (from - now) * zoom * dpr;
    let [x, y] = [slide(this.#from.x, camera.x), slide(this.#from.y, camera.y)];
    const fits = (by: number) => Math.abs(by) <= margin && Math.abs(by - Math.round(by)) < 0.01;
    if (!this.#picture || !fits(x) || !fits(y)) {
      const [wide, tall] = [width + (2 * margin) / dpr, height + (2 * margin) / dpr];
      this.#picture ??= new OffscreenCanvas(Math.round(wide * dpr), Math.round(tall * dpr));
      const to = this.#picture.getContext("2d") as unknown as CanvasRenderingContext2D;
      to.resetTransform();
      to.clearRect(0, 0, this.#picture.width, this.#picture.height);
      paint(to, { ...camera, width: wide, height: tall });
      this.#from = { x: camera.x, y: camera.y };
      [x, y] = [0, 0];
    }
    ctx.save();
    ctx.resetTransform();
    ctx.drawImage(this.#picture, Math.round(x) - margin, Math.round(y) - margin);
    ctx.restore();
  }
}
