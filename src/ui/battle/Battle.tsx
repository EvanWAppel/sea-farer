import type { RefObject } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { happened } from "../../app/log";
import {
  hintFor,
  nextFacing,
  nextPlace,
  type Order,
  oddsFrom,
  ordersFor,
  placesIn,
  reachNow,
  targetOf,
  wayBy,
} from "../../app/orders";
import type { Scene, Shown } from "../../app/replay";
import type { Session } from "../../app/session";
import { BATTLE } from "../../content/fight-words";
import type { Reach } from "../../sim/battle";
import type { BattleAct, Command } from "../../sim/state";
import type { KeyTaker } from "../Sea";
import "./battle.css";
import { Field, type Plan } from "./Field";
import { FighterCard } from "./FighterCard";
import { Log } from "./Log";
import { Orders, STEPS } from "./Orders";
import { Spoils } from "./Spoils";
import { Flow, Weather } from "./Weather";

/** How long each thing the other side does stays up before the next. */
const PACE_MS = 520;
/** A moment to see them give up before being asked what to do about it. */
const SURRENDER_MS = 900;

const ARROWS = {
  ArrowLeft: "left",
  ArrowRight: "right",
  ArrowUp: "up",
  ArrowDown: "down",
} as const;

interface Props {
  session: Session;
  scene: Scene;
  /** Where to leave this screen's keys for whoever listens to the keyboard. */
  keys: RefObject<KeyTaker | null>;
  /** Whether the menu is over it, which stops the playback. */
  covered: boolean;
  order: (command: Command) => void;
  refresh: () => void;
  onMenu: () => void;
}

export function Battle({ session, scene, keys, covered, order, refresh, onMenu }: Props) {
  const { game } = session;
  const playing = session.pending.length > 0;
  const live = !playing && session.ended === null && scene.stage === "fight";
  const map = useRef<HTMLDivElement>(null);
  const [plan, setPlan] = useState<Plan | null>(null);

  const reach = useMemo(() => (live ? reachNow(game) : []), [scene, live]);
  const places = useMemo(() => placesIn(reach), [reach]);
  // While it isn't the player's turn, the last orders stay up, greyed out.
  const last = useRef<Order[]>([]);
  const waiting = last.current.length === 0 && game.battle?.stage === "fight";
  if (live || waiting) last.current = ordersFor(game, scene);
  const orders = last.current;

  const act = (what: BattleAct) => {
    setPlan(null);
    order({ type: "battle", act: what });
  };
  const sail = (way: Reach) => {
    if (way.path.length === 0) setPlan(null);
    else act({ do: "sail", path: way.path });
  };
  const end = () => act({ do: "end" });
  const skip = () => {
    session.showRest();
    refresh();
  };

  useEffect(() => {
    if (!playing || covered) return;
    const id = setTimeout(() => {
      session.showNext();
      // A new round is a heading, not something to wait for.
      if (session.pending[0]?.what === "round") session.showNext();
      refresh();
    }, PACE_MS);
    return () => clearTimeout(id);
  }, [session.pending.length, covered]);

  const beaten = scene.stage === "spoils" && !playing;
  const [deciding, setDeciding] = useState(beaten);
  useEffect(() => {
    if (!beaten) return;
    const id = setTimeout(() => setDeciding(true), SURRENDER_MS);
    return () => clearTimeout(id);
  }, [beaten]);

  /** Think about the next hex over, starting from wherever the ship or the last thought is. */
  const look = (way: "left" | "right" | "up" | "down") => {
    const from = plan?.place.at ?? (scene.fighters[0] as Shown).at;
    const place = nextPlace(places, from, way);
    const best = place?.ways[0];
    map.current?.focus();
    if (place && best) setPlan({ place, way: best, pinned: false });
  };
  const settle = (chosen: Plan) => {
    if (chosen.pinned || chosen.place.ways.length === 1) sail(chosen.way);
    else setPlan({ ...chosen, pinned: true });
  };

  const take: KeyTaker = (e) => {
    if (playing) {
      if (!e.repeat) skip();
      return true;
    }
    if (session.ended !== null) {
      if (e.code !== "Escape") return false;
      session.leaveFight();
      refresh();
      return true;
    }
    if (!live) return false;
    const onButton = document.activeElement?.matches("button") ?? false;
    if ((e.code === "Space" || e.code === "Enter") && onButton) return false;
    if (e.code in ARROWS) {
      const way = ARROWS[e.code as keyof typeof ARROWS];
      if (plan?.pinned && (way === "left" || way === "right")) spin(plan, way === "left" ? -1 : 1);
      else look(way);
      return true;
    }
    if (e.repeat) return e.code === "Space" || e.code === "Enter";
    if (e.code === "Escape" && plan) {
      setPlan(null);
      return true;
    }
    if (e.code === "Enter" && plan) {
      settle(plan);
      return true;
    }
    if (e.code === "Space") {
      end();
      return true;
    }
    const step = STEPS.find((s) => s.code === e.code);
    if (step) {
      if (plan?.pinned && step.step !== "ahead") spin(plan, step.step === "port" ? -1 : 1);
      else {
        const way = wayBy(reach, step.step);
        if (way) sail(way);
      }
      return true;
    }
    const chosen = orders.find((o) => e.code === `Digit${o.key}`);
    if (chosen?.can) act(chosen.act);
    return chosen !== undefined;
  };
  const spin = (from: Plan, by: 1 | -1) =>
    setPlan({ ...from, way: nextFacing(from.place, from.way.facing, by) });
  // Before the first paint, so no key falls between two screens.
  useLayoutEffect(() => {
    keys.current = take;
    return () => {
      keys.current = null;
    };
  });

  // What was said on the way in, and after that whatever has just happened.
  const caption = session.aside === null ? happened(scene) : { side: null, text: session.aside };
  const you = scene.fighters[0] as Shown;
  const them = scene.fighters[targetOf(scene)] as Shown;
  const says = plan
    ? [
        plan.way.path.length === 0
          ? BATTLE.stay
          : BATTLE.sailHere(BATTLE.cost(plan.way.cost), BATTLE.facings[plan.way.facing]),
        plan.pinned ? BATTLE.chooseFacing : oddsFrom(game, scene, plan.way),
      ]
    : live
      ? [hintFor(you)]
      : [];

  return (
    <main
      class="battle"
      onClickCapture={(e) => {
        if (!playing) return;
        e.stopPropagation();
        skip();
      }}
    >
      <header>
        <h2>{BATTLE.title(them.name ?? "")}</h2>
        <p data-testid="turn">
          <span>
            {BATTLE.round} {scene.round}
          </span>
          <strong data-side={live ? "you" : "them"}>
            {session.ended !== null || beaten
              ? BATTLE.finished
              : playing
                ? BATTLE.theirs
                : BATTLE.yours}
          </strong>
          {live && (
            <>
              <span data-testid="moves">{BATTLE.moves(you.moves)}</span>
              <span>{you.acted ? BATTLE.acted : BATTLE.ready}</span>
            </>
          )}
          {playing && <em>{BATTLE.skip}</em>}
        </p>
        <button type="button" onClick={onMenu}>
          {BATTLE.menu}
        </button>
      </header>
      <div class="map">
        <Flow class="wind" to={scene.wind.to} />
        {scene.drift && <Flow class="current" to={scene.drift.to} />}
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: arrow keys move about the map */}
        <div class="water" ref={map} tabIndex={0} role="application" aria-label={BATTLE.map}>
          <Field
            scene={scene}
            live={live}
            places={places}
            plan={plan}
            onPlan={setPlan}
            onSail={sail}
          />
        </div>
        <Weather wind={scene.wind} drift={scene.drift} />
        <p class="plan" role="status" data-testid="plan">
          {says.map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
        {caption && (
          <p class="said" data-side={caption.side} role="status" data-testid="said">
            {caption.text}
          </p>
        )}
      </div>
      <aside>
        <div class="fighters">
          <FighterCard ship={them} />
          <FighterCard ship={you} />
        </div>
        {session.ended !== null && !playing ? (
          <section class="over">
            <p role="status">{BATTLE.over[session.ended]}</p>
            <button
              type="button"
              class="primary"
              ref={(el) => el?.focus()}
              onClick={() => {
                session.leaveFight();
                refresh();
              }}
            >
              {BATTLE.onward[session.ended]}
            </button>
          </section>
        ) : beaten ? (
          <p>{BATTLE.beaten}</p>
        ) : (
          <Orders
            orders={orders}
            reach={reach}
            live={live}
            unused={live ? you.moves : 0}
            onOrder={(o) => act(o.act)}
            onSail={sail}
            onEnd={end}
          />
        )}
        <Log scene={scene} />
      </aside>
      {beaten && deciding && <Spoils game={game} them={them} order={order} />}
    </main>
  );
}
