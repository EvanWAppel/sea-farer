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
