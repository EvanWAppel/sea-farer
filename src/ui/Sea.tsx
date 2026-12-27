import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { Session } from "../app/session";
import { claimSave, downloadSave, storeSave } from "../app/storage";
import { boatToHail } from "../app/talking";
import { NOTICE, REFUSED } from "../content/text";
import { type Command, dayOf, type Game } from "../sim/game";
import { inPort } from "../sim/port";
import { Battle } from "./battle/Battle";
import { Chart, type View, ZOOM, zoomBy } from "./Chart";
import "./dealing.css";
import { Hud } from "./Hud";
import { Meeting } from "./Meeting";
import { Menu } from "./Menu";
import { Port } from "./port/Port";

/** What has been opened over the sea, if anything. The world waits meanwhile. */
type Screen = "menu" | "port" | null;

const HUD_MS = 100;
const AUTOSAVE_MS = 10_000;

/** Whatever is open, given a key: true if it was for that. */
export type KeyTaker = (e: KeyboardEvent) => boolean;

export function Sea({ game, onLeave }: { game: Game; onLeave: () => void }) {
  const session = useMemo(() => new Session(game), [game]);
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  const [screen, setScreen] = useState<Screen>(null);
  const view = useRef<View>({ zoom: ZOOM.start, chart: false, open: 0 });
  /** The keys of the fight or meeting going on, if there is one. */
  const ownKeys = useRef<KeyTaker | null>(null);

  const owner = useRef<string | null>(null);
  /** Why the game isn't being saved, if it isn't. A ref too, as the key handlers outlive a render. */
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
    session.aside = null;
    save();
    setScreen(next);
  };
  const order = (command: Command) => {
    session.order(command);
    // No time passes in a meeting or a fight, so the autosave below won't come round.
    if (session.scene || command.type === "part" || command.type === "spoils") save();
    refresh(undefined);
  };
  const toggleChart = () => {
    view.current.chart = !view.current.chart;
    refresh(undefined);
  };

  // Take over saving from any other tab as soon as this one starts playing. A fight can start
  // without an order, so save then as well. After it, a problem is worth saying again: whatever was
  // said before has gone.
  const fighting = session.scene !== null;
  useEffect(() => {
    told.current = null;
    save();
  }, [session, fighting]);

  const since = useRef({ hud: 0, save: 0 });
  const onFrame = (ms: number) => {
    const s = since.current;
    s.hud += ms;
    s.save += ms;
    // A fight that begins by itself doesn't wait its turn.
    if (s.hud > HUD_MS || session.scene) {
      s.hud = 0;
      refresh(undefined);
    }
    if (s.save > AUTOSAVE_MS && !session.paused) {
      s.save = 0;
      save();
    }
  };

  // Keys, and saving when the page goes away. Ready before the first paint, so no key is missed.
  useLayoutEffect(() => {
    const held = new Set<string>();
    const steer = () => {
      const left = held.has("KeyA") || held.has("ArrowLeft");
      const right = held.has("KeyD") || held.has("ArrowRight");
      session.order({ type: "rudder", to: left === right ? 0 : left ? -1 : 1 });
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
      KeyH: () => {
        const boat = boatToHail(session.game);
        if (boat) order({ type: "hail", boat: boat.id });
        else session.notify(REFUSED["too-far"]);
      },
      KeyM: toggleChart,
      Equal: () => zoomBy(view.current, 1.2),
      Minus: () => zoomBy(view.current, 1 / 1.2),
    };
    const steering = /^(KeyA|KeyD|ArrowLeft|ArrowRight)$/;

    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (screen === null && ownKeys.current?.(e)) {
        e.preventDefault();
        return;
      }
      if (e.code === "Escape") {
        e.preventDefault(); // or the browser closes the dialog as well
        if (e.repeat) return;
        const { meeting } = session.game;
        if (meeting) {
          // Leaving is refusing when they want paying, and that shouldn't be done by reflex.
          if (meeting.toll === null) order({ type: "part" });
        } else if (screen !== null) show(null);
        else show("menu");
        return;
      }
      if (screen === "port" && e.code === "KeyF" && !e.repeat) show(null);
      if (screen !== null || session.game.meeting || session.scene) return;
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
      if (held.size === 0) return;
      held.clear();
      steer();
    };
    const hidden = () => {
      if (document.visibilityState === "hidden") save();
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", letGo);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      letGo();
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", letGo);
      window.removeEventListener("pagehide", save);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [session, screen]);

  const { meeting } = game;
  const open = screen !== null || meeting !== null || game.battle?.stage === "spoils";
  return (
    <div
      class="sea"
      onClickCapture={(e) => {
        // A mouse click leaves focus on the button, where the next Space would press it again.
        // Let go before the button acts, or a dialog it opens would hand the focus back on closing.
        // Clicks made with the keyboard have no detail, and keep their focus.
        if (e.detail > 0 && !open && document.activeElement instanceof HTMLElement)
          document.activeElement.blur();
      }}
    >
      {session.scene ? (
        <Battle
          session={session}
          scene={session.scene}
          keys={ownKeys}
          covered={screen !== null}
          problem={problem}
          order={order}
          refresh={() => refresh(undefined)}
          onMenu={() => show("menu")}
        />
      ) : (
        <>
          <Chart session={session} view={view} onFrame={onFrame} />
          <Hud
            session={session}
            chartOpen={view.current.chart}
            onChart={toggleChart}
            onMenu={() => show("menu")}
            onPort={() => show("port")}
            onOrder={order}
            onSpeed={(speed) => session.setSpeed(speed)}
          />
          {meeting && <Meeting session={session} meeting={meeting} keys={ownKeys} order={order} />}
          {screen === "port" && <Port session={session} order={order} onLeave={() => show(null)} />}
        </>
      )}
      {screen === "menu" && (
        <Menu
          name={game.seed}
          problem={problem}
          fighting={fighting}
          onClose={() => show(null)}
          onExport={() => downloadSave(game, dayOf(game))}
          onLeave={() => {
            if (problem || save()) onLeave();
          }}
        />
      )}
    </div>
  );
}
