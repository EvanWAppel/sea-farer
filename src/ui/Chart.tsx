import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { aroundShip } from "../app/around";
import type { Session } from "../app/session";
import { VIEW } from "../content/view";
import { type ChartArt, drawChart, forgetPictures, prepareChart } from "../render/chart";
import { look, setLook } from "../render/ink";
import { cameraOf, canDrag, dragBy, isWhole, pass, type View, zoomBy } from "../render/view";

/** How tall the page's words are when nobody has changed anything, in pixels. */
const USUAL_TEXT = 16;
/**
 * How far the canvas goes past each side of the window, in pixels, as the styles have it. It is moved
 * by part of one in every frame, and would leave a gap. The view is of the window and not of this.
 */
const PAST = 1;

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
  /** The press that may turn into a drag: whose it is, where it was last, and whether it has yet. */
  const held = useRef<{ id: number; x: number; y: number; dragged: boolean } | null>(null);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) throw new Error("this browser has no 2D canvas");
    const art = artFor(session);
    // After a graphics reset the canvas comes back empty, and so do the pictures kept for it. One during
    // a fight has nobody here to hear of it, so what was kept from before that isn't trusted either.
    const forget = () => forgetPictures(ctx, art);
    forget();
    el.addEventListener("contextrestored", forget);
    let last = performance.now();
    let id = requestAnimationFrame(function frame(now) {
      id = requestAnimationFrame(frame);
      const ms = now - last;
      last = now;
      session.frame(ms);

      const v = view.current as View;
      const dpr = window.devicePixelRatio || 1;
      const { clientWidth: wide, clientHeight: tall } = el;
      if (el.width !== Math.round(wide * dpr) || el.height !== Math.round(tall * dpr)) {
        el.width = Math.round(wide * dpr);
        el.height = Math.round(tall * dpr);
      }
      const [width, height] = [wide - 2 * PAST, tall - 2 * PAST];
      Object.assign(v, { width, height });
      // With motion turned off, the view is where it is going at once.
      pass(v, look.still ? VIEW.glide : ms / 1000);
      // Islands are pointed out on the whole chart, and for no longer than it is open.
      if (session.point && !isWhole(v)) session.point = null;
      el.classList.toggle("loose", canDrag(v));
      const ship = session.shipNow();
      // Until the page is laid out, there is nothing to draw on.
      if (width > 0 && height > 0) {
        // As large as the page's own words are, by the player's wish here or in the browser.
        const { fontSize } = getComputedStyle(document.documentElement);
        setLook({ text: Number.parseFloat(fontSize) / USUAL_TEXT });
        const off = drawChart(ctx, art, {
          camera: { ...cameraOf(v, ship), width: wide, height: tall },
          ship,
          wake: session.wake,
          boats: session.boatsNow(),
          game: session.game,
          point: session.point,
          dpr,
          speed: session.speed,
        });
        el.style.transform = `translate(${off.x}px, ${off.y}px)`;
      }
      each.current(ms);
    });
    // Not passive, so that the wheel is the chart's alone. Left to itself the page would scroll with
    // it, and zoom as well when a pinch on a trackpad comes through as a wheel with Ctrl held.
    const turn = (e: WheelEvent) => {
      e.preventDefault();
      const turned = Math.exp(-e.deltaY * VIEW.wheel);
      zoomBy(view.current as View, session.shipNow(), turned, {
        x: e.offsetX - PAST,
        y: e.offsetY - PAST,
      });
    };
    el.addEventListener("wheel", turn, { passive: false });
    return () => {
      cancelAnimationFrame(id);
      el.removeEventListener("wheel", turn);
      el.removeEventListener("contextrestored", forget);
    };
  }, [session]);

  const letGo = (e: PointerEvent) => {
    if (held.current?.id !== e.pointerId) return;
    if (held.current.dragged) swallowClick();
    held.current = null;
  };
  return (
    <canvas
      ref={canvas}
      role="img"
      aria-label={aroundShip(session.game)}
      onPointerDown={(e) => {
        if (!e.isPrimary || e.button !== 0) return;
        held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const h = held.current;
        if (h?.id !== e.pointerId) return;
        const [dx, dy] = [e.clientX - h.x, e.clientY - h.y];
        if (!h.dragged && Math.hypot(dx, dy) < VIEW.drag) return;
        dragBy(view.current as View, session.shipNow(), dx, dy);
        Object.assign(h, { x: e.clientX, y: e.clientY, dragged: true });
      }}
      onPointerUp={letGo}
      onPointerCancel={letGo}
    />
  );
}

/** A drag ends in a click on wherever it began. That one is nobody's: stop it before it is heard. */
function swallowClick(): void {
  const stop = (e: Event) => e.stopPropagation();
  window.addEventListener("click", stop, { capture: true, once: true });
  // If no click comes of it, the next one is somebody's.
  setTimeout(() => window.removeEventListener("click", stop, { capture: true }));
}

/** The chart's fixed shapes, kept while a fight has the screen. */
const arts = new WeakMap<Session, ChartArt>();

function artFor(session: Session): ChartArt {
  const art = arts.get(session) ?? prepareChart(session.game.world);
  arts.set(session, art);
  return art;
}
