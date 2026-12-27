import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { Session, type Speed } from "../app/session";
import { claimSave, downloadSave, storeSave } from "../app/storage";
import { NOTICE, REFUSED } from "../content/text";
import { viewFor } from "../render/camera";
import { drawChart, prepareChart } from "../render/chart";
import { type Command, dayOf, type Game } from "../sim/game";
import { inPort } from "../sim/port";
import { Hud, type Screen } from "./Hud";

const ZOOM = { start: 0.62, min: 0.2, max: 1.6 };
const HUD_MS = 100;
const AUTOSAVE_MS = 10_000;
/** Seconds for the chart to open or close. */
const CHART_SECONDS = 0.45;

export function Sea({ game, onLeave }: { game: Game; onLeave: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const session = useMemo(() => new Session(game), [game]);
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  const [screen, setScreen] = useState<Screen>(null);
  const view = useRef({ zoom: ZOOM.start, chart: false, open: 0 });

  const owner = useRef<string | null>(null);
  /** Why the game isn't being saved, if it isn't. A ref too, as the frame loop outlives a render. */
  const [problem, setProblem] = useState<string | null>(null);
  const told = useRef<string | null>(null);

  const save = () => {
    let trouble: string | null = null;
    try {
      owner.current ??= claimSave();
      if (storeSave(session.game, owner.current) === "elsewhere") trouble = NOTICE.savedElsewhere;
    } catch (error) {
      console.warn("saving failed", error);
      trouble = NOTICE.saveFailed;
    }
    if (trouble && trouble !== told.current) session.notify(trouble);
    told.current = trouble;
    setProblem(trouble);
    return trouble === null;
  };
  const show = (next: Screen) => {
    session.held = next !== null;
    save();
    setScreen(next);
  };
  const order = (command: Command) => {
    session.order(command);
    refresh(undefined);
  };
  const toggleChart = () => {
    view.current.chart = !view.current.chart;
    refresh(undefined);
  };

  // Take over saving from any other tab as soon as this one starts playing.
  useEffect(() => {
    save();
  }, [session]);

  // The frame loop.
  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext("2d");
    if (!el || !ctx) throw new Error("this browser has no 2D canvas");
    const art = prepareChart(session.game.world);
    let last = performance.now();
    let sinceHud = 0;
    let sinceSave = 0;
    let id = requestAnimationFrame(function frame(now) {
      id = requestAnimationFrame(frame);
      const ms = now - last;
      last = now;
      session.frame(ms);

      const v = view.current;
      const change = ms / 1000 / CHART_SECONDS;
      v.open = Math.min(1, Math.max(0, v.open + (v.chart ? change : -change)));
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
        game: session.game,
        dpr,
      });

      sinceHud += ms;
      sinceSave += ms;
      if (sinceHud > HUD_MS) {
        sinceHud = 0;
        refresh(undefined);
      }
      if (sinceSave > AUTOSAVE_MS && !session.paused) {
        sinceSave = 0;
        save();
      }
    });
    return () => cancelAnimationFrame(id);
  }, [session]);

  // Keys, zoom, and saving when the page goes away. Ready before the first paint, so no key is missed.
  useLayoutEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const left = held.has("KeyA") || held.has("ArrowLeft");
      const right = held.has("KeyD") || held.has("ArrowRight");
      session.order({ type: "rudder", to: left === right ? 0 : left ? -1 : 1 });
    };
    const zoomBy = (factor: number) => {
      const v = view.current;
      if (v.chart) return;
      v.zoom = Math.min(ZOOM.max, Math.max(ZOOM.min, v.zoom * factor));
    };
    const press: Record<string, () => void> = {
      KeyW: () => session.trimSail(1),
      ArrowUp: () => session.trimSail(1),
      KeyS: () => session.trimSail(-1),
      ArrowDown: () => session.trimSail(-1),
      KeyE: () => session.toggleAnchor(),
      Space: () => session.togglePause(),
      Digit1: () => session.setSpeed(1),
      Digit2: () => session.setSpeed(2),
      Digit3: () => session.setSpeed(4),
      KeyG: () => session.toggleWork(),
      KeyP: () => session.order({ type: "patch" }),
      KeyF: () => {
        if (inPort(session.game)) show("port");
        else session.notify(REFUSED["not-in-port"]);
      },
      KeyM: toggleChart,
      Equal: () => zoomBy(1.2),
      Minus: () => zoomBy(1 / 1.2),
    };
    const steering = /^(KeyA|KeyD|ArrowLeft|ArrowRight)$/;

    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === "Escape") {
        e.preventDefault(); // or the browser closes the menu as well
        if (!e.repeat) show(screen === null ? "menu" : null);
        return;
      }
      if (screen === "port" && e.code === "KeyF" && !e.repeat) show(null);
      if (screen !== null) return;
      // Space belongs to whatever button has the keyboard's attention, and pauses otherwise.
      if (e.code === "Space" && document.activeElement?.matches("button, summary")) return;
      if (steering.test(e.code)) {
        if (!e.repeat) {
          held.add(e.code);
          steer();
        }
      } else if (press[e.code]) {
        if (!e.repeat) press[e.code]?.();
      } else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      if (held.delete(e.code)) steer();
    };
    const letGo = () => {
      held.clear();
      steer();
    };
    const wheel = (e: WheelEvent) => zoomBy(Math.exp(-e.deltaY * 0.0015));
    const hidden = () => {
      if (document.visibilityState === "hidden") save();
    };
    const el = canvas.current;
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", letGo);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", hidden);
    el?.addEventListener("wheel", wheel, { passive: true });
    return () => {
      letGo();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", letGo);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", hidden);
      el?.removeEventListener("wheel", wheel);
    };
  }, [session, screen]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only lets go of buttons clicked by mouse
    // biome-ignore lint/a11y/useKeyWithClickEvents: only lets go of buttons clicked by mouse
    <div
      class="sea"
      onClick={(e) => {
        // A mouse click leaves focus on the button, where the next Space would press it again.
        // Clicks made with the keyboard have no detail, and keep their focus.
        if (e.detail > 0 && screen === null && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      }}
    >
      <canvas ref={canvas} />
      <Hud
        session={session}
        chartOpen={view.current.chart}
        screen={screen}
        problem={problem}
        onChart={toggleChart}
        onScreen={show}
        onOrder={order}
        onSpeed={(s: Speed) => session.setSpeed(s)}
        onExport={() => downloadSave(session.game, dayOf(session.game))}
        onLeave={() => {
          if (problem || save()) onLeave();
        }}
      />
    </div>
  );
}
