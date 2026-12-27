import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Session } from "../app/session";
import { viewFor } from "../render/camera";
import { type ChartArt, drawChart, prepareChart } from "../render/chart";

export const ZOOM = { start: 0.62, min: 0.2, max: 1.6 };
/** Seconds for the chart to open or close. */
const CHART_SECONDS = 0.45;

/** What the player has done to the view. The frame loop reads it, so it isn't component state. */
export interface View {
  zoom: number;
  chart: boolean;
  /** How far the whole chart has opened, from 0 to 1. */
  open: number;
  /** Islands being pointed out, and for how many more seconds. */
  point: { islands: readonly number[]; left: number } | null;
}

export function zoomBy(view: View, factor: number): void {
  if (view.chart) return;
  view.zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, view.zoom * factor));
}

interface Props {
  session: Session;
  view: RefObject<View>;
  /** Called on every frame with the milliseconds since the last. */
  onFrame: (ms: number) => void;
}

/** The sea, and the loop that sails and draws it. Nothing runs while this isn't on the page. */
export function Chart({ session, view, onFrame }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const each = useRef(onFrame);
  each.current = onFrame;

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) throw new Error("this browser has no 2D canvas");
    const art = artFor(session);
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      id = requestAnimationFrame(frame);
      const ms = now - last;
      last = now;
      session.frame(ms);

      const v = view.current as View;
      const change = ms / 1000 / CHART_SECONDS;
      v.open = Math.min(1, Math.max(0, v.open + (v.chart ? change : -change)));
      if (v.point) v.point.left -= ms / 1000;
      if (v.point && v.point.left <= 0) v.point = null;
      const dpr = window.devicePixelRatio || 1;
      const { clientWidth: width, clientHeight: height } = el;
      if (el.width !== Math.round(width * dpr) || el.height !== Math.round(height * dpr)) {
        el.width = Math.round(width * dpr);
        el.height = Math.round(height * dpr);
      }
      const ship = session.shipNow();
      const eased = v.open * v.open * (3 - 2 * v.open);
      drawChart(ctx, art, {
        camera: viewFor(ship, v.zoom, eased, width, height),
        ship,
        wake: session.wake,
        boats: session.boatsNow(),
        game: session.game,
        point: v.point,
        dpr,
      });
      each.current(ms);
    });
    return () => cancelAnimationFrame(id);
  }, [session]);

  return (
    <canvas
      ref={canvas}
      onWheel={(e) => zoomBy(view.current as View, Math.exp(-e.deltaY * 0.0015))}
    />
  );
}

/** The chart's fixed shapes, kept while a fight has the screen. */
const arts = new WeakMap<Session, ChartArt>();

function artFor(session: Session): ChartArt {
  const art = arts.get(session) ?? prepareChart(session.game.world);
  arts.set(session, art);
  return art;
}
