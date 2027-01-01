import type { RefObject } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { aroundShip } from "../app/around";
import { routeDetails } from "../app/captains";
import { chartClick } from "../app/course";
import { fleetOnly } from "../app/edition";
import { boatLog, legProgress } from "../app/flotilla";
import type { Session } from "../app/session";
import { placeName } from "../app/ships";
import { outOfReach } from "../app/words";
import { COURSE } from "../content/course";
import { FLOTILLA } from "../content/flotilla";
import { HARVEST_ORDER } from "../content/harvest";
import { NEON } from "../content/neon";
import { SHIPPING } from "../content/shipping-words";
import { VIEW } from "../content/view";
import { drawCourses } from "../render/captains";
import { type ChartArt, drawChart, forgetPictures, prepareChart } from "../render/chart";
import { look, setLook } from "../render/ink";
import { neonView } from "../render/neon";
import { cameraOf, canDrag, dragBy, isWhole, pass, type View, zoomBy } from "../render/view";
import { selectedVessel } from "../sim/convoy";
import type { Vec } from "../sim/geometry";
import { diver } from "../sim/seas/dive";
import { Bar } from "./Condition";
import { paper } from "./paper";
import "./reasonable.css";
import "./course.css";
import { HarvestOrder, HarvestWarnings } from "./HarvestOrder";
import { Hover } from "./Hover";

/** How tall the page's words are when nobody has changed anything, in pixels. */
const USUAL_TEXT = 16;
/**
 * How far the canvas goes past each side of the window, in pixels, as the styles have it. It is moved
 * by part of one in every frame, and would leave a gap. The view is of the window and not of this.
 */
const PAST = 1;

type Focus = { id: number | null; outside?: boolean; folded?: boolean } | null;
interface Props {
  coveredByOrders: boolean;
  focus: Focus;
  setFocus: (focus: Focus) => void;
  onPort: (island: number) => void;
  session: Session;
  view: RefObject<View>;
  /** Called on every frame with the milliseconds since the last. */
  onFrame: (ms: number) => void;
}

/** The sea, and the loop that sails and draws it. Nothing runs while this isn't on the page. */
export function Chart({ session, view, onFrame, coveredByOrders, focus, setFocus, onPort }: Props) {
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
  const shown = useRef<Vec | undefined>(undefined);
  const chosen = useRef<number | null | undefined>(undefined);
  const { game } = session;
  const captain = game.captains.find((c) => c.id === focus?.id);
  const shipUnderOrders = focus?.id === null ? game : captain;
  const course = shipUnderOrders?.course;
  const selectedShip = selectedVessel(game, captain);
  const warning =
    course && !course.arrived && !course.harvest && course.chase === undefined
      ? outOfReach({ world: game.world, ship: selectedShip }, course)
      : null;
  const route = captain ? routeDetails(game, captain) : null;
  const progress = captain ? legProgress(game, captain) : null;
  const busy = !!(session.held || session.page || session.card || session.levelled || game.meeting);
  chosen.current = busy || !shipUnderOrders ? undefined : focus?.id;
  useEffect(() => {
    if (focus && !shipUnderOrders) setFocus(null);
  }, [focus, shipUnderOrders]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const sign = useRef<HTMLSpanElement>(null);
  const each = useRef(onFrame);
  const covered = useRef(false);
  covered.current = coveredByOrders;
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
      // The captains page holds time still. Skip drawing behind it, but keep autosaves running.
      if (covered.current) {
        each.current(ms);
        return;
      }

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
        const camera = { ...cameraOf(v, diver(session.game) ?? ship), width: wide, height: tall };
        const boats = session.boatsNow();
        const off = drawChart(ctx, art, {
          camera,
          ship,
          plotting: chosen.current,
          wake: session.wake,
          boats,
          game: session.game,
          point: session.point,
          dpr,
          speed: session.speed,
        });
        session.watched = neonView(off.camera);
        const words = off.neon ? NEON.sign : "";
        if (sign.current && sign.current.textContent !== words) sign.current.textContent = words;
        if (off.neon) session.readNeon();
        shown.current = off.shown === ship ? undefined : off.shown;
        drawCourses(ctx, session.game, off.camera, ship, boats, chosen.current, off.shown);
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

  const point = (e: MouseEvent) => {
    if (!view.current || busy || e.button !== 0) return;
    const ship = session.shipNow();
    const pick = chartClick(
      game,
      cameraOf(view.current, ship),
      ship,
      session.boatsNow(),
      { x: e.clientX, y: e.clientY },
      chosen.current,
      e.detail,
      !fleetOnly,
      shown.current,
    );
    if (!pick) return;
    setPointer(null);
    if (pick.type === "port") return onPort(pick.island);
    if (pick.type === "outside") {
      if (focus) setFocus({ ...focus, outside: true });
      return;
    }
    if (pick.type === "course") session.order(pick);
    setFocus({ id: pick.id });
  };
  const hoverShip =
    pointer && view.current && !busy
      ? chartClick(
          game,
          cameraOf(view.current, session.shipNow()),
          session.shipNow(),
          session.boatsNow(),
          pointer,
          undefined,
          1,
          true,
          shown.current,
        )
      : null;
  const letGo = (e: PointerEvent) => {
    if (held.current?.id !== e.pointerId) return;
    if (held.current.dragged) swallowClick();
    held.current = null;
  };
  return (
    <>
      <canvas
        ref={canvas}
        role="img"
        data-plotting={chosen.current !== undefined || undefined}
        data-selectable={hoverShip?.type === "select" || hoverShip?.type === "port" || undefined}
        onClick={point}
        aria-label={aroundShip(session.game)}
        onPointerLeave={() => {
          setPointer(null);
        }}
        onPointerDown={(e) => {
          setPointer(null);
          if (!e.isPrimary || e.button !== 0) return;
          held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!held.current) setPointer({ x: e.clientX, y: e.clientY });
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
      <span class="unseen" ref={sign} aria-live="polite" />
      {!busy && <HarvestWarnings session={session} />}
      {focus && !focus.folded && shipUnderOrders && !busy && (
        <section
          class="card course"
          data-route={route ? "" : undefined}
          style={paper("course")}
          aria-label={COURSE.title}
          data-testid="course"
        >
          <h2>{shipUnderOrders.called}</h2>
          {captain && <em>{captain.name}</em>}
          {course?.harvest && !focus.outside ? (
            <HarvestOrder session={session} captain={captain} />
          ) : (
            <div role="status">
              {focus.outside
                ? COURSE.outside
                : !course
                  ? (route?.where ?? COURSE.hand)
                  : course.chase !== undefined
                    ? boatLog(game, captain).activity
                    : course.arrived
                      ? COURSE.arrived
                      : course.speed === 2
                        ? COURSE.full
                        : COURSE.half}
            </div>
          )}
          {warning && <p>{warning}</p>}
          {route && (
            <div class="course-route">
              <strong>{route.title}</strong>
              {progress !== null && captain?.leg && (
                <div class="passage">
                  <span>
                    {placeName(game, captain.leg.from)} → {placeName(game, captain.island)}
                  </span>
                  <b>{FLOTILLA.crossing(progress)}</b>
                  <Bar share={progress} />
                </div>
              )}
              <p>
                {SHIPPING.loading} {route.from}
              </p>
              <ol>
                {route.stops.map((stop) => (
                  <li key={stop.name} aria-current={stop.current ? "step" : undefined}>
                    <b>{stop.name}</b>
                    <div>{stop.instructions}</div>
                  </li>
                ))}
              </ol>
              <p>{route.finish}</p>
            </div>
          )}
          {!course?.harvest && (
            <p>
              {COURSE.tip} {!fleetOnly && HARVEST_ORDER.tip}
            </p>
          )}
          {captain?.order && <p>{course ? COURSE.paused : COURSE.interrupt}</p>}
          <div class="course-buttons">
            {course && (captain || !course.harvest) && (
              <button
                type="button"
                class="primary"
                onClick={() => {
                  session.order({ type: "resume", id: focus.id });
                  setFocus({ id: focus.id, folded: true });
                }}
              >
                {captain ? COURSE.resume : COURSE.helm}
              </button>
            )}
            <button type="button" onClick={() => setFocus(null)}>
              {COURSE.close}
            </button>
          </div>
        </section>
      )}
      {pointer && view.current && (
        <Hover
          game={session.game}
          vessel={selectedShip}
          camera={cameraOf(view.current, session.shipNow())}
          at={pointer}
        />
      )}
    </>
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
