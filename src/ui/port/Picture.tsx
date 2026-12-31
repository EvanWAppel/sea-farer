import { useEffect, useRef } from "preact/hooks";
import { drawPlace, type Place, placeKey } from "../../render/place";

interface Props {
  place: Place;
  /** What it shows, for whoever can't see it. */
  label: string;
}

/**
 * The place itself, drawn across the top of its screen. It is drawn again when what stands there
 * changes, and when the screen it is on changes size.
 */
export function Picture({ place, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(place);
  latest.current = place;
  const key = `${place.island.id} ${placeKey(place)}`;
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) throw new Error("this browser has no 2D canvas");
    const draw = () => {
      const dpr = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = el;
      // Until the dialog is laid out, there is nothing to draw on.
      if (width === 0 || height === 0) return;
      const [across, down] = [Math.round(width * dpr), Math.round(height * dpr)];
      if (el.width !== across || el.height !== down)
        Object.assign(el, { width: across, height: down });
      drawPlace(ctx, latest.current, { width, height, dpr });
      el.dataset.drawn = key;
    };
    draw();
    const watch = new ResizeObserver(draw);
    watch.observe(el);
    // After a graphics reset the canvas is empty.
    el.addEventListener("contextrestored", draw);
    return () => {
      watch.disconnect();
      el.removeEventListener("contextrestored", draw);
    };
  }, [key]);
  return (
    <canvas ref={canvas} class="picture" role="img" aria-label={label} data-testid="picture" />
  );
}
