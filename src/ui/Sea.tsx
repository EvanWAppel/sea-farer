import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { knowsCaptains } from "../app/captains";
import { isCompany } from "../app/company";
import { canLand, offersHere, raided } from "../app/empire";
import { shutOut } from "../app/powers";
import { Session } from "../app/session";
import { claimSave, downloadSave, storeSave } from "../app/storage";
import { boatToHail } from "../app/talking";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { ISLAND_CARD, ISLAND_NEWS } from "../content/empire-words";
import { NOTICE, REFUSED } from "../content/text";
import { VIEW } from "../content/view";
import {
  isClose,
  isWhole,
  namesRegions,
  newView,
  openWhole,
  toggleWhole,
  toShip,
  type View,
  zoomBy,
  zoomOf,
} from "../render/view";
import { type Command, dayOf, type Game } from "../sim/game";
import { Battle } from "./battle/Battle";
import { Captains } from "./captains/Captains";
import { useSettle } from "./settle";
import "./captains/captains.css";
import { Chart } from "./Chart";
import "./dealing.css";
import { Claim } from "./empire/Claim";
import { Empire } from "./empire/Empire";
import "./empire/empire.css";
import { Hud } from "./Hud";
import { Meeting } from "./Meeting";
import { Menu } from "./Menu";
import { Port } from "./port/Port";
import { Powers } from "./powers/Powers";
import "./powers/powers.css";

/** What has been opened over the sea, if anything. The world waits meanwhile. */
type Screen = "menu" | "port" | "claim" | "empire" | "powers" | "captains" | null;

/** The key that opens each of them closes it again. */
const CLOSES = {
  menu: null,
  port: "KeyF",
  claim: "KeyC",
  empire: "KeyT",
  powers: "KeyO",
  captains: "KeyK",
} as const;

const HUD_MS = 100;
const AUTOSAVE_MS = 10_000;

/** Whatever is open, given a key: true if it was for that. */
export type KeyTaker = (e: KeyboardEvent) => boolean;

export function Sea({ game, onLeave }: { game: Game; onLeave: () => void }) {
  const session = useMemo(() => new Session(game), [game]);
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  const [screen, setScreen] = useState<Screen>(null);
  /** Whom the captains' screen was opened for, if anybody. */
  const [asked, ask] = useState<number | null>(null);
  const view = useRef<View>(newView());
  /** The keys of the fight or meeting going on, if there is one. */
  const ownKeys = useRef<KeyTaker | null>(null);

  const owner = useRef<string | null>(null);
  /** Why the game isn't being saved, if it isn't. A ref too, as the key handlers outlive a render. */
  const [problem, setProblem] = useState<string | null>(null);
  const told = useRef<string | null>(null);
  /**
   * Who was waiting for an answer when the page was last drawn. The next one takes the last one's
   * place, answered or not, and nobody has read what they want yet.
   */
  const { waiting } = session;
  const seen = useRef(waiting);
  const settling = useSettle();
  useLayoutEffect(() => {
    if (seen.current !== waiting && seen.current !== null) settling.settle();
    seen.current = waiting;
  }, [waiting]);

  const save = () => {
    let trouble: string | null = null;
    try {
      owner.current ??= claimSave();
      if (storeSave(session.game, owner.current) === "elsewhere") trouble = NOTICE.savedElsewhere;
    } catch (error) {
      console.warn("saving failed", error);
      trouble = NOTICE.saveFailed;
    }
    if (trouble && trouble !== told.current) session.notify(trouble, undefined, { urgent: true });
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
  const showCaptain = (id: number | null) => {
    ask(id);
    show("captains");
  };
  const toggleChart = () => {
    toggleWhole(view.current, session.shipNow());
    session.point = null;
    refresh(undefined);
  };
  const zoom = (factor: number) => {
    zoomBy(view.current, session.shipNow(), factor);
    refresh(undefined);
  };
  const backToShip = () => {
    toShip(view.current, session.shipNow());
    refresh(undefined);
  };

  /** Open the whole chart and point these islands out on it. */
  const pointOut = (islands: number[]) => {
    if (screen !== null) show(null);
    session.pointOut(islands);
    openWhole(view.current, session.shipNow());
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
    const answer = (yes: boolean) => {
      if (!settling.isSettling() && session.waiting === seen.current) session.answer(yes);
      refresh(undefined);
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
        if (canLand(session.game)) show("port");
        else session.reply(shutOut(session.game) ?? REFUSED["not-in-port"]);
      },
      KeyH: () => {
        const boat = boatToHail(session.game);
        if (boat) order({ type: "hail", boat: boat.id });
        else session.reply(REFUSED["too-far"]);
      },
      KeyC: () => {
        if (offersHere(session.game).length > 0) show("claim");
        else session.reply(ISLAND_CARD.nothing);
      },
      KeyT: () => show("empire"),
      KeyO: () => show("powers"),
      KeyK: () => {
        if (knowsCaptains(session.game)) showCaptain(null);
        else session.reply(CAPTAIN_WORDS.notYet);
      },
      KeyY: () => answer(true),
      KeyN: () => answer(false),
      KeyV: () => {
        const islands = raided(session.game);
        if (islands.length > 0) pointOut(islands);
        else session.reply(ISLAND_NEWS.noRaids);
      },
      KeyM: toggleChart,
      KeyB: backToShip,
    };
    const [closer, farther] = [() => zoom(VIEW.step), () => zoom(1 / VIEW.step)];
    /** These go on for as long as the key is held: beside the numbers, and on the number pad. */
    const hold: Record<string, () => void> = {
      Equal: closer,
      Minus: farther,
      NumpadAdd: closer,
      NumpadSubtract: farther,
    };
    /**
     * The same by what a key types, for a keyboard that has them somewhere else. A key with a job
     * of its own keeps it, whatever it types.
     */
    const typed: Record<string, () => void> = {
      "+": closer,
      "=": closer,
      "-": farther,
      _: farther,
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
      if (screen && CLOSES[screen] === e.code && !e.repeat) show(null);
      // Whoever has just been hired there wants telling what for.
      if (screen === "port" && e.code === "KeyK" && !e.repeat && knowsCaptains(session.game))
        showCaptain(null);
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
      } else {
        const zooms = hold[e.code] ?? typed[e.key];
        if (!zooms) return;
        zooms();
      }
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
            settling={settling}
            chartOpen={isWhole(view.current)}
            legend={namesRegions(view.current)}
            zoomed={{
              in: zoomOf(view.current) >= VIEW.zoom.max,
              out: isWhole(view.current),
              close: isClose(view.current),
            }}
            onChart={toggleChart}
            onZoom={zoom}
            onShip={backToShip}
            onMenu={() => show("menu")}
            onPort={() => show("port")}
            onClaim={() => show("claim")}
            onEmpire={() => show("empire")}
            onPowers={() => show("powers")}
            onCaptains={() => showCaptain(null)}
            onShow={pointOut}
            onOrder={order}
            onSpeed={(speed) => session.setSpeed(speed)}
            refresh={() => refresh(undefined)}
          />
          {meeting && (
            <Meeting
              session={session}
              meeting={meeting}
              keys={ownKeys}
              order={order}
              onCaptain={(id) => {
                order({ type: "part" });
                showCaptain(id);
              }}
            />
          )}
          {screen === "port" && <Port session={session} order={order} onLeave={() => show(null)} />}
          {screen === "claim" && (
            <Claim session={session} order={order} onClose={() => show(null)} />
          )}
          {screen === "empire" && (
            <Empire game={game} onShow={pointOut} onClose={() => show(null)} />
          )}
          {screen === "powers" && (
            <Powers session={session} order={order} onClose={() => show(null)} />
          )}
          {screen === "captains" && (
            <Captains session={session} at={asked} order={order} onClose={() => show(null)} />
          )}
        </>
      )}
      {screen === "menu" && (
        <Menu
          name={game.seed}
          problem={problem}
          fighting={fighting}
          company={session.scene !== null && isCompany(session.scene)}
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
