import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState } from "preact/hooks";
import { knowsCaptains } from "../app/captains";
import { isCompany } from "../app/company";
import { askAshore, welcomeBeforeClaim } from "../app/contact";
import { edgeHere } from "../app/edge";
import { canLand, offersHere, raided } from "../app/empire";
import { seeAbout } from "../app/hub";
import { answerIndex, standsFor, zoomKey } from "../app/keys";
import { choicesWaiting } from "../app/levels";
import { shutOut } from "../app/powers";
import { Session } from "../app/session";
import { settings } from "../app/settings";
import { downloadSave, isFull, type Keeper, onMoved } from "../app/storage";
import { boatToHail } from "../app/talking";
import { levelUp } from "../app/testing";
import { CAPTAIN_WORDS } from "../content/captain-words";
import { EDGE_CARD } from "../content/edge-words";
import { ISLAND_CARD, ISLAND_NEWS } from "../content/empire-words";
import { planetNamed } from "../content/planet";
import type { SeaKey } from "../content/settings-words";
import { NOTICE, REFUSED } from "../content/text";
import { VIEW } from "../content/view";
import {
  isWhole,
  namesRegions,
  newView,
  openWhole,
  toggleWhole,
  toShip,
  type View,
  zoomBy,
} from "../render/view";
import { claimCards, firstLanding } from "../sim/claiming";
import type { Command, Game } from "../sim/game";
import type { Rudder } from "../sim/sailing";
import { diver } from "../sim/seas/dive";
import { atLanding, atSea, conversation, isAboard } from "../sim/ur-people";
import { Battle } from "./battle/Battle";
import { Conversation } from "./Conversation";
import { Captains } from "./captains/Captains";
import { Keys } from "./keys";
import { isScrolling } from "./scrolls";
import { usePageClicks, useSettle } from "./settle";
import { Tale } from "./Tale";
import { TestVoyage } from "./TestVoyage";
import "./captains/captains.css";
import { Chart } from "./Chart";
import { ChartPort } from "./ChartPort";
import "./dealing.css";
import { Claim } from "./empire/Claim";
import { Empire } from "./empire/Empire";
import "./empire/empire.css";
import { Hud } from "./Hud";
import { Below } from "./hub/Below";
import { Epilogue } from "./hub/Epilogue";
import { Opening } from "./hub/Opening";
import { Question } from "./hub/Question";
import { LevelCard } from "./LevelCard";
import { Help } from "./lessons/Help";
import { useLessons } from "./lessons/useLessons";
import "./hub/hub.css";
import { Meeting } from "./Meeting";
import { Menu } from "./Menu";
import { Port } from "./port/Port";
import { Powers } from "./powers/Powers";
import { SeaControls } from "./SeaControls";
import "./powers/powers.css";
import { PlayerRecord } from "./record/Record";
import "./record/record.css";
import { Settings } from "./settings/Settings";
import { useSound } from "./useSound";

/** What has been opened over the sea, if anything. The world waits meanwhile. */
type Screen =
  | "menu"
  | "settings"
  | "help"
  | "chart-port"
  | "port"
  | "claim"
  | "empire"
  | "powers"
  | "captains"
  | "record"
  | "below"
  | "epilogue"
  | null;

/** The key that opens each of them closes it again. */
const CLOSES = {
  menu: null,
  settings: null,
  help: null,
  "chart-port": null,
  port: "KeyF",
  claim: "KeyC",
  empire: "KeyT",
  powers: "KeyO",
  captains: "KeyK",
  record: "KeyI",
  below: "KeyU",
  epilogue: "KeyU",
} as const;

const HUD_MS = 100;
const AUTOSAVE_MS = 10_000;

/**
 * Steering is held rather than pressed, and so is zooming. The fourth choice is only ever on a card,
 * and lessons and the sound see to their own.
 */
type NotPressed = "KeyA" | "KeyD" | "Equal" | "Minus" | "Digit4" | "KeyL" | "KeyJ";
type AtSea = Exclude<SeaKey, NotPressed> | "ArrowUp" | "ArrowDown" | "Space";

/** A key, by where it is to begin with, wherever the player has put it. */
export type Pressed = Pick<KeyboardEvent, "code" | "repeat">;
/** Whatever is open, given a key: true if it was for that. */
export type KeyTaker = (e: Pressed) => boolean;

/** What to say when another tab has done something with the place this game is kept in. */
const MOVED = {
  elsewhere: NOTICE.savedElsewhere,
  deleted: NOTICE.savedDeleted,
  replaced: NOTICE.savedReplaced,
};

interface Props {
  game: Game;
  keeper: Keeper;
  onRestart: () => void;
  onLeave: () => void;
}

export function Sea({ game, keeper, onRestart, onLeave }: Props) {
  const session = useMemo(() => new Session(game), [game]);
  const sound = useSound(session);
  const [, refresh] = useReducer((n: number, _: undefined) => n + 1, 0);
  const [inspected, inspect] = useState(game.home);
  const [selection, select] = useState<{
    id: number | null;
    outside?: boolean;
    folded?: boolean;
  } | null>(null);
  const selected = selection?.id;
  const onSelect = (id: number | null) => select({ id });
  const [screen, setScreen] = useState<Screen>(
    game.claims.reply || game.claims.altar !== null || game.memory.read
      ? "claim"
      : game.memory.active && !isAboard(game.memory.active.scene)
        ? "port"
        : null,
  );
  useLayoutEffect(() => {
    if (screen === "claim" || screen === "port") session.held = true;
  }, [screen, session]);
  const invited = useRef(game.claims.conflicts.length);
  /** Whom the captains' screen was opened for, if anybody. */
  const [asked, ask] = useState<number | null>(null);
  const view = useRef<View>(newView());
  /** The keys of the fight or meeting going on, if there is one. */
  const ownKeys = useRef<KeyTaker | null>(null);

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
  const checkPage = usePageClicks();
  useLayoutEffect(() => {
    if (seen.current !== waiting && seen.current !== null) settling.settle();
    seen.current = waiting;
  }, [waiting]);

  const save = () => {
    let trouble: string | null = null;
    try {
      const kept = keeper.keep(session.game);
      if (kept !== "saved") trouble = MOVED[kept];
    } catch (error) {
      console.warn("saving failed", error);
      trouble = isFull(error) ? NOTICE.saveFull : NOTICE.saveFailed;
    }
    if (trouble && trouble !== told.current) session.notify(trouble, undefined, { urgent: true });
    told.current = trouble;
    setProblem(trouble);
    return trouble === null;
  };
  const show = (next: Screen) => {
    if (diver(game) && (next === "port" || next === "claim")) return session.reply(REFUSED.engaged);
    session.held = next !== null;
    session.aside = null;
    if (game.memory.read) session.order({ type: "conversation", scene: "close" });
    const scene =
      (next === "port" || next === "claim") && !firstLanding(game) ? atLanding(game) : null;
    const landing =
      next === "port" || (scene && welcomeBeforeClaim(game, scene === "ashore")) ? scene : null;
    if (landing) session.order({ type: "conversation", scene: landing });
    const target = landing ? "port" : next === "port" && askAshore(game) ? "claim" : next;
    if (target === "claim" && claimCards(game)[0]?.card.turns)
      session.order({ type: "conversation", scene: "read" });
    save();
    setScreen(target);
  };
  // The last island may have come by battle or while sailing. Wait for any open page.
  useLayoutEffect(() => {
    if (
      game.memory.active ||
      invited.current === game.claims.conflicts.length ||
      session.scene ||
      game.meeting ||
      session.card ||
      session.page
    )
      return;
    if (screen !== null) return;
    invited.current = game.claims.conflicts.length;
    if (!screen && claimCards(game).some((c) => c.step === "conflict")) show("claim");
  });
  const order = (command: Command) => {
    const was = game.memory.active?.scene;
    const backAboard = was === "ashore" && conversation(game)?.backAboard;
    session.order(command);
    if (backAboard && !game.memory.active) show(null);
    else if (was === "ashore" && !game.memory.active && welcomeBeforeClaim(game))
      session.order({ type: "conversation", scene: "ashore" });
    // Somebody we bought out may have two things to say on the same landing.
    if (was === "bought" && !game.memory.active && atLanding(game) === "second")
      session.order({ type: "conversation", scene: "second" });
    // No time passes in a meeting or a fight, so the autosave below won't come round.
    if (
      session.scene ||
      ["link", "part", "spoils", "choose", "answer-machine", "respond", "conversation"].includes(
        command.type,
      )
    )
      save();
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

  /** Put away the page that came up by itself. */
  const turnPage = () => {
    // The second half of a double click would land on whatever is behind it.
    settling.settle();
    session.turnPage();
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
  // Another tab may delete this game, or play it. Trying to save finds out which, and says so.
  useEffect(
    () => (keeper.place === null ? undefined : onMoved(save, keeper.place)),
    [session, keeper],
  );

  const { meeting } = game;
  const { card, page, levelled } = session;
  const open =
    !!game.memory.active ||
    screen !== null ||
    meeting !== null ||
    card !== null ||
    page !== null ||
    levelled !== null ||
    game.battle?.stage === "spoils";
  useLayoutEffect(() => {
    if (open || session.held || session.scene || game.memory.active) return;
    const scene = atSea(game);
    if (scene) order({ type: "conversation", scene });
  });
  const lessons = useLessons(session, isWhole(view.current), open);
  const teaching = useRef(lessons);
  teaching.current = lessons;

  const helm = useRef<Rudder>(0);
  const since = useRef({ hud: 0, save: 0 });
  const onFrame = (ms: number) => {
    // Being put back at a crossing centres the rudder even if the key is still down.
    if (helm.current && game.ship.rudder === 0 && !game.course && !open && !session.scene)
      session.order({ type: "rudder", to: helm.current });
    const s = since.current;
    s.hud += ms;
    s.save += ms;
    // A fight that begins by itself doesn't wait its turn.
    // The clock stands still on these pages. Orders and closing the page refresh them directly.
    const still =
      screen === "captains" || screen === "port" || screen === "claim" || levelled !== null;
    if ((!still && s.hud > HUD_MS) || session.scene) {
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
    /** Keys being held down to steer, each with the one it stands for. */
    const held = new Map<string, string>();
    const steer = () => {
      const ways = new Set(held.values());
      const left = ways.has("KeyA") || ways.has("ArrowLeft");
      const right = ways.has("KeyD") || ways.has("ArrowRight");
      helm.current = left === right ? 0 : left ? -1 : 1;
      session.order({ type: "rudder", to: helm.current });
    };
    const answer = (yes: boolean) => {
      if (!settling.isSettling() && session.waiting === seen.current) session.answer(yes);
      refresh(undefined);
    };
    const press: Record<AtSea, () => void> = {
      KeyW: () => session.trimSail(1),
      ArrowUp: () => session.trimSail(1),
      KeyS: () => session.trimSail(-1),
      ArrowDown: () => session.trimSail(-1),
      KeyE: () => session.toggleAnchor(),
      Space: () => session.togglePause(),
      Digit1: () => session.setSpeed(1),
      Digit2: () => session.setSpeed(2),
      Digit3: () => session.setSpeed(4),
      KeyG: () => (firstLanding(game) ? show("claim") : session.toggleWork()),
      KeyP: () => session.order({ type: "patch" }),
      KeyX: () => {
        session.waitOut();
        // The reply changes the stack of notices even when the clock is paused.
        refresh(undefined);
      },
      KeyF: () => {
        if (canLand(session.game) || askAshore(session.game)) show("port");
        else session.reply(shutOut(session.game) ?? REFUSED["not-in-port"]);
      },
      KeyQ: () => order({ type: "stow" }),
      KeyH: () => {
        const boat = boatToHail(session.game);
        if (boat) order({ type: "hail", boat: boat.id });
        else session.reply(REFUSED["too-far"]);
      },
      KeyB: () => {
        const give = edgeHere(session.game)?.give;
        if (!give) session.reply(EDGE_CARD.nothing);
        else if (give.bar) session.reply(give.bar);
        else order(give.order);
      },
      KeyU: () => {
        const { opens, says } = seeAbout(session.game);
        if (opens) show(opens);
        else session.reply(says);
      },
      KeyC: () => {
        if (offersHere(session.game).length > 0 || claimCards(session.game).length) show("claim");
        else session.reply(ISLAND_CARD.nothing);
      },
      KeyT: () => show("empire"),
      KeyO: () => show("powers"),
      KeyK: () => {
        if (knowsCaptains(session.game)) showCaptain(null);
        else session.reply(CAPTAIN_WORDS.notYet);
      },
      KeyI: () => show("record"),
      KeyY: () => answer(true),
      KeyN: () => answer(false),
      KeyV: () => {
        const islands = raided(session.game);
        if (islands.length > 0) pointOut(islands);
        else session.reply(ISLAND_NEWS.noRaids);
      },
      KeyM: toggleChart,
      KeyR: backToShip,
    };
    const steering = /^(KeyA|KeyD|ArrowLeft|ArrowRight)$/;

    /** The one place where a key that was pressed becomes the one it stands for. */
    const meant = ({ code, repeat }: KeyboardEvent): Pressed => {
      const { keys } = settings();
      return { code: standsFor(keys[session.scene ? "fight" : "sea"], code), repeat };
    };

    const down = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement &&
          e.target.closest(".trade-boat") &&
          (e.code === "Space" || e.code === "Enter"))
      )
        return;
      if (
        e.target instanceof HTMLElement &&
        (game.memory.active || screen === "claim" || session.card)
      ) {
        if (e.target.matches("input, textarea") || e.target.isContentEditable) return;
        if (!e.ctrlKey && !e.altKey && !e.metaKey) {
          const answers = e.target
            .closest("dialog")
            ?.querySelectorAll<HTMLButtonElement>("button[data-answer]");
          const answer = answers?.[answerIndex(meant(e).code, answers.length)];
          if (answer) {
            e.preventDefault();
            if (!e.repeat) answer.click();
            return;
          }
        }
      }
      if (game.memory.active) {
        if (e.code === "Escape") e.preventDefault();
        return;
      }
      // The browser closes a dialog on a third Esc, whatever is held with it.
      const locked =
        screen === "claim" &&
        (game.claims.reply ||
          firstLanding(game) ||
          (game.memory.read && claimCards(game).some((c) => c.card.locked)));
      if (e.code === "Escape" && locked) e.preventDefault();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { code } = meant(e);
      if (code !== "KeyX") session.stopWaiting();
      if (teaching.current.take(meant(e)) || (screen === null && ownKeys.current?.(meant(e)))) {
        e.preventDefault();
        return;
      }
      if (locked && (code === "Escape" || code === CLOSES.claim)) {
        e.preventDefault();
        return;
      }
      if (code === "Escape") {
        e.preventDefault(); // or the browser closes the dialog as well
        if (e.repeat) return;
        const { meeting } = session.game;
        if (meeting) {
          // Leaving is refusing when they want paying, and that shouldn't be done by reflex.
          if (meeting.toll === null) order({ type: "part" });
        } else if (screen === "settings" || screen === "help") show("menu");
        else if (screen !== null) show(null);
        else show("menu");
        return;
      }
      if (screen && CLOSES[screen] === code && !e.repeat) show(null);
      // Whoever has just been hired there wants telling what for.
      if (screen === "port" && code === "KeyK" && !e.repeat && knowsCaptains(session.game))
        showCaptain(null);
      const { card, page, scene, levelled } = session;
      if (screen !== null || session.game.meeting || card || page || scene || levelled) return;
      // Space belongs to whatever button has the keyboard's attention, and pauses otherwise.
      // The arrows belong to whatever is too tall for its place, if the keyboard is on that.
      if (/^Arrow(Up|Down)$/.test(code) && isScrolling()) return;
      if (code === "Space" && document.activeElement?.matches("button, summary")) return;
      if (steering.test(code)) {
        if (!e.repeat) {
          held.set(e.code, code);
          steer();
        }
      } else if (code in press) {
        if (!e.repeat) press[code as keyof typeof press]();
      } else {
        // Held, these go on for as long as they are. A key with a job of its own has done it by now.
        const way = zoomKey(settings().keys.sea, e.code, e.key);
        if (way === 0) return;
        zoom(VIEW.step ** way);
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
    // Done again when a card comes up, so that whatever is held down is let go of.
  }, [session, screen, session.card !== null, session.levelled !== null, !!game.memory.active]);

  return (
    <div
      class="sea"
      onPointerDownCapture={(e) => {
        // Anything at all ends the wait. Its own button does by itself, and this would start it again.
        if (!(e.target as Element).closest("[data-wait]")) session.stopWaiting();
      }}
      onClickCapture={(e) => {
        checkPage(e);
        // A mouse click leaves focus on the button, where the next Space would press it again.
        // Let go before the button acts, or a dialog it opens would hand the focus back on closing.
        // Clicks made with the keyboard have no detail, and keep their focus.
        if (
          e.detail > 0 &&
          !open &&
          !(e.target instanceof HTMLSelectElement) &&
          document.activeElement instanceof HTMLElement
        )
          document.activeElement.blur();
      }}
    >
      {session.scene ? (
        <Keys.Provider value="fight">
          <Battle
            session={session}
            scene={session.scene}
            keys={ownKeys}
            covered={screen !== null || !!game.memory.active}
            problem={problem}
            order={order}
            refresh={() => refresh(undefined)}
            onMenu={() => show("menu")}
            lesson={lessons.card}
          />
          {game.memory.active && <Conversation game={game} order={order} />}
        </Keys.Provider>
      ) : (
        <>
          <Chart
            coveredByOrders={screen === "captains"}
            session={session}
            view={view}
            onFrame={onFrame}
            focus={selection}
            setFocus={select}
            onPort={(id) => {
              inspect(id);
              show("chart-port");
            }}
          />
          <Hud
            selected={selected}
            onSelect={onSelect}
            session={session}
            settling={settling}
            chartOpen={isWhole(view.current)}
            legend={namesRegions(view.current)}
            onChart={toggleChart}
            onMenu={() => show("menu")}
            onPort={() => show("port")}
            onClaim={() => show("claim")}
            onRecord={() => show("record")}
            onEmpire={() => show("empire")}
            onPowers={() => show("powers")}
            onCaptains={() => showCaptain(null)}
            onHub={show}
            onShow={pointOut}
            onOrder={order}
            lesson={lessons.card}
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
          {card && screen === null && (
            <Tale
              session={session}
              id={card}
              keys={ownKeys}
              order={order}
              onClose={() => {
                // The second half of a double click would land on whatever is behind it.
                settling.settle();
                session.closeCard();
                refresh(undefined);
              }}
            />
          )}
          {levelled && screen === null && (
            <LevelCard
              levelled={levelled}
              waiting={choicesWaiting(game)}
              keys={ownKeys}
              onRecord={() => {
                session.closeLevel();
                show("record");
              }}
              onClose={() => {
                // The second half of a double click would land on whatever is behind it.
                settling.settle();
                session.closeLevel();
                refresh(undefined);
              }}
            />
          )}
          {page === "opening" && screen === null && (
            <Opening
              game={game}
              keys={ownKeys}
              onShow={() => {
                openWhole(view.current, session.shipNow());
                turnPage();
              }}
              onClose={turnPage}
            />
          )}
          {page === "question" && screen === null && (
            <Question keys={ownKeys} order={order} onMenu={() => show("menu")} />
          )}
          {((page === "epilogue" && screen === null) || screen === "epilogue") && (
            <Epilogue
              game={game}
              keys={ownKeys}
              onClose={screen === "epilogue" ? () => show(null) : turnPage}
            />
          )}
          {screen === "below" && <Below game={game} order={order} onClose={() => show(null)} />}
          {screen === "chart-port" && (
            <ChartPort
              game={game}
              island={inspected}
              selected={selected}
              onSelect={onSelect}
              order={order}
              show={show}
            />
          )}
          {game.memory.active && <Conversation game={game} order={order} />}
          {!game.memory.active && screen === "port" && (
            <Port session={session} order={order} onLeave={() => show(null)} />
          )}
          {screen === "claim" && (
            <Claim
              session={session}
              order={order}
              onClose={() => show(null)}
              onLand={() => {
                if (game.memory.read) order({ type: "conversation", scene: "close" });
                setScreen("port");
              }}
            />
          )}
          {screen === "empire" && (
            <Empire game={game} order={order} onShow={pointOut} onClose={() => show(null)} />
          )}
          {screen === "powers" && (
            <Powers session={session} order={order} onClose={() => show(null)} />
          )}
          {screen === "record" && (
            <PlayerRecord session={session} order={order} onClose={() => show(null)} />
          )}
          {screen === "captains" && (
            <Captains session={session} at={asked} order={order} onClose={() => show(null)} />
          )}
        </>
      )}
      {sound}
      {screen === "settings" && (
        <Keys.Provider value={fighting ? "fight" : "sea"}>
          <Settings
            onClose={() => show("menu")}
            character={{
              game,
              onPick: (gender) => {
                game.gender = gender;
                save();
                refresh(undefined);
              },
            }}
          />
        </Keys.Provider>
      )}
      {screen === "help" && <Help taught={game.taught} onClose={() => show("menu")} />}
      {screen === "menu" && (
        <Menu
          name={planetNamed(game.seed)}
          place={keeper.place}
          levelUp={levelUp(game)}
          onLevelUp={() => order({ type: "test-level" })}
          problem={problem}
          fighting={fighting}
          company={session.scene !== null && isCompany(session.scene)}
          machine={session.scene?.works !== undefined}
          onClose={() => show(null)}
          onSettings={() => show("settings")}
          onHelp={() => show("help")}
          onExport={() => downloadSave(game)}
          onLeave={() => {
            if (problem || save()) onLeave();
          }}
        >
          <TestVoyage
            game={game}
            onVisit={(island) => {
              order({ type: "test-island", island });
              select(null);
              backToShip();
              show(null);
            }}
            onRestart={onRestart}
          />
          {!fighting && !meeting && !card && !page && !levelled && (
            <SeaControls
              session={session}
              view={view.current}
              onChart={() => {
                toggleChart();
                show(null);
              }}
              onZoom={zoom}
              onShip={backToShip}
              onClock={(speed) => {
                if (speed === null) session.togglePause();
                else session.setSpeed(speed);
                show(null);
              }}
              onEmpire={() => show("empire")}
              onPowers={() => show("powers")}
              onCaptains={() => showCaptain(null)}
            />
          )}
        </Menu>
      )}
    </div>
  );
}
